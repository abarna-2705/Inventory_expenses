const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'dev.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  // First, count existing assets
  db.get("SELECT COUNT(*) as count FROM assets", (err, row) => {
    if (err) {
      console.error('❌ Error counting assets:', err.message);
      return;
    }
    console.log(`Found ${row.count} assets in database`);
  });

  // Delete all assets
  db.run("DELETE FROM assets", function(err) {
    if (err) {
      console.error('❌ Error deleting assets:', err.message);
      process.exit(1);
    }
    console.log(`✅ Successfully deleted ${this.changes} assets`);
    
    // Reset the autoincrement counter
    db.run("DELETE FROM sqlite_sequence WHERE name='assets'", (err) => {
      if (err) {
        console.log('Note: Could not reset auto-increment (table may not use autoincrement)');
      } else {
        console.log('✅ Reset auto-increment counter');
      }
      db.close(() => {
        console.log('✅ Database cleaned and closed');
        process.exit(0);
      });
    });
  });
});
