const { sequelize } = require('../src/config/database');

sequelize.authenticate().then(() => {
  return sequelize.query(`
    CREATE TABLE IF NOT EXISTS purchase_request_suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pr_id INTEGER NOT NULL,
      supplier_id INTEGER NOT NULL,
      invited_at TEXT DEFAULT (datetime('now')),
      UNIQUE(pr_id, supplier_id),
      FOREIGN KEY (pr_id) REFERENCES purchase_requests(id),
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    )
  `);
}).then(() => {
  console.log('Table purchase_request_suppliers created successfully');
  process.exit(0);
}).catch(err => { console.error(err.message); process.exit(1); });
