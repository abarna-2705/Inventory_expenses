const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, '..', 'dev.sqlite');

const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
  if (err) {
    console.error('Failed to open DB:', err.message);
    process.exit(1);
  }
});

db.serialize(() => {
  db.all("PRAGMA table_info('purchase_order_items');", (err, rows) => {
    if (err) {
      console.error('Error querying PRAGMA:', err.message);
      process.exit(1);
    }
    console.log('Columns in purchase_order_items:');
    rows.forEach(r => console.log(r.name, r.type, r.notnull, r.dflt_value));
    process.exit(0);
  });
});
