const fs = require('fs');
const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('newdb.sqlite');
db.all("SELECT sql FROM sqlite_master WHERE name='notifications'", (err, rows) => {
  if (err) throw err;
  fs.writeFileSync('output.txt', JSON.stringify(rows, null, 2));
});
