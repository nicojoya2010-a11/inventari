const API = '/api';
let productosCache = [];

/* ═══════════════════════════════════════════════════════════════
   UTILIDADES
═══════════════════════════════════════════════════════════════ */
const fmt = n => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
const fmtFecha = iso => new Date(iso).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });

function mostrarMsg(id, texto, tipo = 'ok') {
  const el = document.getElementById(id);
  el.textContent = texto;
  el.className = `msg ${tipo}`;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 4000);
}

/* ═══════════════════════════════════════════════════════════════
   NAVEGACIÓN
═══════════════════════════════════════════════════════════════ */
function showTab(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`tab-${tab}`).classList.add('active');
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');

  if (tab === 'dashboard') cargarDashboard();
  if (tab === 'inventario') cargarInventario();
  if (tab === 'vender')    cargarSelectorProductos();
  if (tab === 'historial') cargarHistorial();
  if (tab === 'alertas')   cargarAlertas();
}

/* ═══════════════════════════════════════════════════════════════
   DASHBOARD
═══════════════════════════════════════════════════════════════ */
async function cargarDashboard() {
  const [stats, ventas] = await Promise.all([
    fetch(`${API}/stats`).then(r => r.json()),
    fetch(`${API}/ventas`).then(r => r.json()),
  ]);

  document.getElementById('stat-productos').textContent = stats.totalProductos;
  document.getElementById('stat-ventas').textContent    = stats.totalVentas;
  document.getElementById('stat-ingresos').textContent  = fmt(stats.ingresos);
  document.getElementById('stat-alertas').textContent   = stats.alertas;

  // Badge sidebar
  const badge = document.getElementById('badge-alertas');
  badge.textContent = stats.alertas;
  badge.style.display = stats.alertas > 0 ? 'inline-block' : 'none';

  // Tabla recientes
  const tbody = document.querySelector('#tabla-recientes tbody');
  tbody.innerHTML = '';
  if (ventas.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty">Sin ventas aún</td></tr>';
    return;
  }
  ventas.slice(0, 8).forEach(v => {
    tbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td><strong>${v.producto_nombre}</strong><br><small style="color:var(--muted)">${v.categoria}</small></td>
        <td>${v.cantidad}</td>
        <td style="color:var(--teal);font-weight:700">${fmt(v.total)}</td>
        <td style="color:var(--muted)">${fmtFecha(v.fecha)}</td>
      </tr>`);
  });
}

/* ═══════════════════════════════════════════════════════════════
   INVENTARIO
═══════════════════════════════════════════════════════════════ */
async function cargarInventario() {
  productosCache = await fetch(`${API}/productos`).then(r => r.json());
  renderTablaInventario(productosCache);
}

function renderTablaInventario(productos) {
  const tbody = document.querySelector('#tabla-inventario tbody');
  tbody.innerHTML = '';
  if (productos.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty">No hay productos. ¡Agrega el primero!</td></tr>';
    return;
  }
  productos.forEach(p => {
    let estado, clase;
    if (p.stock === 0) { estado = 'Agotado'; clase = 'badge-agotado'; }
    else if (p.stock <= p.stock_minimo) { estado = 'Stock bajo'; clase = 'badge-bajo'; }
    else { estado = 'Disponible'; clase = 'badge-ok'; }

    tbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td>
          <strong>${p.nombre}</strong>
          ${p.descripcion ? `<br><small style="color:var(--muted)">${p.descripcion}</small>` : ''}
        </td>
        <td><span style="color:var(--muted)">${p.categoria}</span></td>
        <td style="color:var(--teal);font-weight:600">${fmt(p.precio)}</td>
        <td><strong>${p.stock}</strong> <small style="color:var(--muted)">/ mín. ${p.stock_minimo}</small></td>
        <td><span class="badge ${clase}">${estado}</span></td>
        <td>
          <button class="btn-icon" onclick="editarProducto(${p.id})">✎ Editar</button>
          <button class="btn-icon del" onclick="eliminarProducto(${p.id}, '${p.nombre.replace(/'/g,"\\'")}')">✕</button>
        </td>
      </tr>`);
  });
}

function filtrarProductos() {
  const q = document.getElementById('buscador').value.toLowerCase();
  const filtrados = productosCache.filter(p =>
    p.nombre.toLowerCase().includes(q) || (p.categoria || '').toLowerCase().includes(q)
  );
  renderTablaInventario(filtrados);
}

/* ═══════════════════════════════════════════════════════════════
   MODAL PRODUCTO
═══════════════════════════════════════════════════════════════ */
function abrirModal(datos = null) {
  document.getElementById('modal-titulo').textContent = datos ? 'Editar producto' : 'Agregar producto';
  document.getElementById('prod-id').value            = datos?.id || '';
  document.getElementById('prod-nombre').value        = datos?.nombre || '';
  document.getElementById('prod-descripcion').value   = datos?.descripcion || '';
  document.getElementById('prod-categoria').value     = datos?.categoria || '';
  document.getElementById('prod-precio').value        = datos?.precio || '';
  document.getElementById('prod-stock').value         = datos?.stock ?? '';
  document.getElementById('prod-stock-min').value     = datos?.stock_minimo ?? 5;
  document.getElementById('msg-prod').style.display   = 'none';
  document.getElementById('modal-overlay').classList.add('open');
}

function cerrarModal(e) {
  if (!e || e.target.id === 'modal-overlay' || e.currentTarget?.classList.contains('modal-close')) {
    document.getElementById('modal-overlay').classList.remove('open');
  }
}

async function editarProducto(id) {
  const p = await fetch(`${API}/productos/${id}`).then(r => r.json());
  abrirModal(p);
}

async function guardarProducto(e) {
  e.preventDefault();
  const id = document.getElementById('prod-id').value;
  const body = {
    nombre:       document.getElementById('prod-nombre').value,
    descripcion:  document.getElementById('prod-descripcion').value,
    categoria:    document.getElementById('prod-categoria').value || 'General',
    precio:       parseFloat(document.getElementById('prod-precio').value),
    stock:        parseInt(document.getElementById('prod-stock').value),
    stock_minimo: parseInt(document.getElementById('prod-stock-min').value) || 5,
  };

  const url    = id ? `${API}/productos/${id}` : `${API}/productos`;
  const method = id ? 'PUT' : 'POST';

  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();

  if (res.ok) {
    mostrarMsg('msg-prod', '✓ ' + data.mensaje, 'ok');
    setTimeout(() => { cerrarModal(); cargarInventario(); }, 900);
  } else {
    mostrarMsg('msg-prod', data.error || 'Error al guardar', 'error');
  }
}

async function eliminarProducto(id, nombre) {
  if (!confirm(`¿Eliminar "${nombre}"? Esta acción no se puede deshacer.`)) return;
  await fetch(`${API}/productos/${id}`, { method: 'DELETE' });
  cargarInventario();
}

/* ═══════════════════════════════════════════════════════════════
   VENTAS
═══════════════════════════════════════════════════════════════ */
async function cargarSelectorProductos() {
  productosCache = await fetch(`${API}/productos`).then(r => r.json());
  const sel = document.getElementById('sel-producto');
  sel.innerHTML = '<option value="">— Seleccionar producto —</option>';
  productosCache.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.nombre} (stock: ${p.stock})`;
    opt.disabled = p.stock === 0;
    if (p.stock === 0) opt.textContent += ' — AGOTADO';
    sel.appendChild(opt);
  });
  // Limpiar campos
  document.getElementById('precio-auto').value  = '';
  document.getElementById('stock-auto').value   = '';
  document.getElementById('total-auto').value   = '';
  document.getElementById('cantidad-venta').value = '';
}

function autocompletarVenta() {
  const id = parseInt(document.getElementById('sel-producto').value);
  const p  = productosCache.find(x => x.id === id);
  if (!p) return;
  document.getElementById('precio-auto').value     = fmt(p.precio);
  document.getElementById('stock-auto').value      = `${p.stock} unidades`;
  document.getElementById('cantidad-venta').max    = p.stock;
  document.getElementById('total-auto').value      = '';
  document.getElementById('cantidad-venta').value  = '';
}

function calcularTotal() {
  const id  = parseInt(document.getElementById('sel-producto').value);
  const p   = productosCache.find(x => x.id === id);
  const qty = parseInt(document.getElementById('cantidad-venta').value);
  if (p && qty > 0) {
    document.getElementById('total-auto').value = fmt(p.precio * qty);
  }
}

async function registrarVenta(e) {
  e.preventDefault();
  const producto_id = parseInt(document.getElementById('sel-producto').value);
  const cantidad    = parseInt(document.getElementById('cantidad-venta').value);

  const res  = await fetch(`${API}/ventas`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ producto_id, cantidad }),
  });
  const data = await res.json();

  if (res.ok) {
    const alertaMsg = data.alerta_stock
      ? ` ⚠️  Stock restante (${data.stock_restante}) está por debajo del mínimo.`
      : ` Stock restante: ${data.stock_restante}.`;
    mostrarMsg('msg-venta', `✓ Venta registrada — Total: ${fmt(data.total)}.${alertaMsg}`, data.alerta_stock ? 'warn' : 'ok');
    document.getElementById('form-venta').reset();
    await cargarSelectorProductos();
  } else {
    mostrarMsg('msg-venta', data.error || 'Error al registrar venta', 'error');
  }
}

/* ═══════════════════════════════════════════════════════════════
   HISTORIAL
═══════════════════════════════════════════════════════════════ */
async function cargarHistorial() {
  const ventas = await fetch(`${API}/ventas`).then(r => r.json());
  const tbody  = document.querySelector('#tabla-historial tbody');
  tbody.innerHTML = '';
  if (ventas.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty">Sin ventas registradas aún</td></tr>';
    return;
  }
  ventas.forEach((v, i) => {
    tbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td style="color:var(--muted)">#${v.id}</td>
        <td><strong>${v.producto_nombre}</strong><br><small style="color:var(--muted)">${v.categoria}</small></td>
        <td>${v.cantidad}</td>
        <td>${fmt(v.precio_unitario)}</td>
        <td style="color:var(--teal);font-weight:700">${fmt(v.total)}</td>
        <td style="color:var(--muted)">${fmtFecha(v.fecha)}</td>
      </tr>`);
  });
}

/* ═══════════════════════════════════════════════════════════════
   ALERTAS
═══════════════════════════════════════════════════════════════ */
async function cargarAlertas() {
  const alertas   = await fetch(`${API}/alertas`).then(r => r.json());
  const container = document.getElementById('alertas-container');

  if (alertas.length === 0) {
    container.innerHTML = `
      <div class="alerta-card" style="border-color:var(--green)">
        <div class="alerta-dot" style="background:var(--green)"></div>
        <div class="alerta-info">
          <div class="alerta-nombre">¡Todo en orden!</div>
          <div class="alerta-det">Todos los productos tienen stock suficiente.</div>
        </div>
      </div>`;
    return;
  }

  container.innerHTML = alertas.map(p => `
    <div class="alerta-card ${p.estado}">
      <div class="alerta-dot"></div>
      <div class="alerta-info">
        <div class="alerta-nombre">${p.nombre}</div>
        <div class="alerta-det">${p.categoria} — Mínimo requerido: ${p.stock_minimo} unid.</div>
      </div>
      <div class="alerta-stock">${p.stock}</div>
      <span class="badge ${p.estado === 'agotado' ? 'badge-agotado' : 'badge-bajo'}">
        ${p.estado === 'agotado' ? 'Agotado' : 'Stock bajo'}
      </span>
    </div>`).join('');
}

/* ═══════════════════════════════════════════════════════════════
   INICIALIZAR
═══════════════════════════════════════════════════════════════ */
cargarDashboard();