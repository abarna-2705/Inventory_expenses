const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbPath = path.join(__dirname, '../newdb.sqlite');
console.log('Opening DB at:', dbPath);

const db = new sqlite3.Database(dbPath);

db.run(`
  CREATE TABLE IF NOT EXISTS purchase_request_suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pr_id INTEGER NOT NULL,
    supplier_id INTEGER NOT NULL,
    invited_at TEXT DEFAULT (datetime('now')),
    UNIQUE(pr_id, supplier_id),
    FOREIGN KEY (pr_id) REFERENCES purchase_requests(id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
  )
`, (err) => {
  if (err) { console.error('Error:', err.message); db.close(); return; }
  console.log('Table purchase_request_suppliers created (or already exists)');
  db.close();
});
