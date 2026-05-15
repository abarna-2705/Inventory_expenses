const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, '..', 'dev.sqlite');

const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
  if (err) {
    console.error('Failed to open DB:', err.message);
    process.exit(1);
  }
});

db.all("SELECT name, type FROM sqlite_master WHERE type IN ('table','view') ORDER BY name;", (err, rows) => {
  if (err) {
    console.error('Error querying sqlite_master:', err.message);
    process.exit(1);
  }
  console.log('Tables and views:');
  rows.forEach(r => console.log(r.type, r.name));
  process.exit(0);
});
