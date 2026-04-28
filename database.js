const path = require('path');
const fs   = require('fs');
const DB_PATH = path.join(__dirname, 'inventario.db');

let db;

async function initDb() {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const data = fs.readFileSync(DB_PATH);
    db = new SQL.Database(data);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      descripcion TEXT DEFAULT '',
      precio REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      stock_minimo INTEGER NOT NULL DEFAULT 5,
      categoria TEXT DEFAULT 'General',
      creado_en TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      producto_id INTEGER NOT NULL,
      cantidad INTEGER NOT NULL,
      precio_unitario REAL NOT NULL,
      total REAL NOT NULL,
      fecha TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (producto_id) REFERENCES productos(id)
    );
  `);

  const count = db.exec("SELECT COUNT(*) FROM productos")[0]?.values[0][0] || 0;
  if (count === 0) {
    const ejemplos = [
      ['Café molido 250g',   'Café de origen colombiano', 12500, 30, 8,  'Alimentos'],
      ['Azúcar 1kg',         'Azúcar blanca refinada',    3800,  4,  10, 'Alimentos'],
      ['Cuaderno 100 hojas', 'Cuaderno universitario',    6200,  15, 5,  'Papelería'],
      ['Bolígrafo azul',     'Bolígrafo punta fina',      1500,  3,  10, 'Papelería'],
      ['Leche entera 1L',    'Leche pasteurizada',        3200,  20, 12, 'Lácteos'  ],
    ];
    ejemplos.forEach(([nombre, descripcion, precio, stock, stock_minimo, categoria]) => {
      db.run(
        `INSERT INTO productos (nombre, descripcion, precio, stock, stock_minimo, categoria) VALUES (?,?,?,?,?,?)`,
        [nombre, descripcion, precio, stock, stock_minimo, categoria]
      );
    });
    save();
  }
}

function save() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function all(sql, params = []) {
  try {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  } catch(e) { return []; }
}

function get(sql, params = []) {
  return all(sql, params)[0] || null;
}

function run(sql, params = []) {
  db.run(sql, params);
  save();
  const last = db.exec("SELECT last_insert_rowid()");
  return { lastInsertRowid: last[0]?.values[0][0] };
}

module.exports = { initDb, all, get, run };