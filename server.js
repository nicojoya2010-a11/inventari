const express = require('express');
const cors    = require('cors');
const db      = require('./database');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ─── PRODUCTOS ────────────────────────────────────────────────

app.get('/api/productos', (req, res) => {
  res.json(db.all('SELECT * FROM productos ORDER BY nombre'));
});

app.get('/api/productos/:id', (req, res) => {
  const p = db.get('SELECT * FROM productos WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Producto no encontrado' });
  res.json(p);
});

app.post('/api/productos', (req, res) => {
  const { nombre, descripcion, precio, stock, stock_minimo, categoria } = req.body;
  if (!nombre || precio == null || stock == null)
    return res.status(400).json({ error: 'nombre, precio y stock son requeridos' });
  const r = db.run(
    `INSERT INTO productos (nombre, descripcion, precio, stock, stock_minimo, categoria) VALUES (?,?,?,?,?,?)`,
    [nombre, descripcion || '', precio, stock, stock_minimo || 5, categoria || 'General']
  );
  res.status(201).json({ id: r.lastInsertRowid, mensaje: 'Producto creado' });
});

app.put('/api/productos/:id', (req, res) => {
  const { nombre, descripcion, precio, stock, stock_minimo, categoria } = req.body;
  db.run(
    `UPDATE productos SET nombre=?, descripcion=?, precio=?, stock=?, stock_minimo=?, categoria=? WHERE id=?`,
    [nombre, descripcion, precio, stock, stock_minimo, categoria, req.params.id]
  );
  res.json({ mensaje: 'Producto actualizado' });
});

app.delete('/api/productos/:id', (req, res) => {
  db.run('DELETE FROM productos WHERE id = ?', [req.params.id]);
  res.json({ mensaje: 'Producto eliminado' });
});

// ─── VENTAS ───────────────────────────────────────────────────

app.post('/api/ventas', (req, res) => {
  const { producto_id, cantidad } = req.body;
  if (!producto_id || !cantidad || cantidad <= 0)
    return res.status(400).json({ error: 'producto_id y cantidad válida son requeridos' });

  const producto = db.get('SELECT * FROM productos WHERE id = ?', [producto_id]);
  if (!producto) return res.status(404).json({ error: 'Producto no encontrado' });
  if (producto.stock < cantidad)
    return res.status(400).json({ error: `Stock insuficiente. Disponible: ${producto.stock}` });

  const total = producto.precio * cantidad;
  db.run(
    `INSERT INTO ventas (producto_id, cantidad, precio_unitario, total) VALUES (?,?,?,?)`,
    [producto_id, cantidad, producto.precio, total]
  );
  db.run('UPDATE productos SET stock = stock - ? WHERE id = ?', [cantidad, producto_id]);

  const stockActual = db.get('SELECT stock FROM productos WHERE id = ?', [producto_id]).stock;
  res.status(201).json({
    mensaje: 'Venta registrada',
    total,
    stock_restante: stockActual,
    alerta_stock: stockActual <= producto.stock_minimo
  });
});

app.get('/api/ventas', (req, res) => {
  res.json(db.all(`
    SELECT v.*, p.nombre as producto_nombre, p.categoria
    FROM ventas v JOIN productos p ON v.producto_id = p.id
    ORDER BY v.fecha DESC LIMIT 100
  `));
});

// ─── ALERTAS ──────────────────────────────────────────────────

app.get('/api/alertas', (req, res) => {
  const alertas = db.all(`SELECT * FROM productos WHERE stock <= stock_minimo ORDER BY stock ASC`);
  const result = alertas.map(p => ({
    ...p,
    estado: p.stock === 0 ? 'agotado' : 'bajo'
  }));
  res.json(result);
});

// ─── STATS ────────────────────────────────────────────────────

app.get('/api/stats', (req, res) => {
  const totalProductos = db.get('SELECT COUNT(*) as n FROM productos').n;
  const totalVentas    = db.get('SELECT COUNT(*) as n FROM ventas').n;
  const ingresos       = db.get('SELECT COALESCE(SUM(total),0) as n FROM ventas').n;
  const alertas        = db.get('SELECT COUNT(*) as n FROM productos WHERE stock <= stock_minimo').n;
  res.json({ totalProductos, totalVentas, ingresos, alertas });
});

// ─── INICIAR ──────────────────────────────────────────────────

const PORT = 3000;
db.initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`\n✅  Servidor corriendo en http://localhost:${PORT}`);
    console.log(`   Ctrl+C para detener\n`);
  });
}).catch(err => {
  console.error('Error iniciando base de datos:', err);
});