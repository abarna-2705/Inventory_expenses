const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./dev.sqlite');

db.all("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name", (err, tables) => {
  if (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
  
  console.log('\n📋 Tables in database:');
  tables.forEach(t => console.log('  -', t.name));
  
  // Look for Assets table (case insensitive)
  const assetTable = tables.find(t => t.name.toLowerCase() === 'assets');
  
  if (assetTable) {
    console.log(`\n🔍 Found assets table: ${assetTable.name}`);
    
    // Count and delete
    db.get(`SELECT COUNT(*) as count FROM ${assetTable.name}`, (err, row) => {
      if (err) {
        console.error('❌ Error counting:', err.message);
        db.close();
        return;
      }
      
      console.log(`📊 Current assets count: ${row.count}`);
      
      if (row.count > 0) {
        db.run(`DELETE FROM ${assetTable.name}`, function(err) {
          if (err) {
            console.error('❌ Error deleting:', err.message);
          } else {
            console.log(`✅ Deleted ${this.changes} assets`);
          }
          db.close();
        });
      } else {
        console.log('✅ No assets to delete');
        db.close();
      }
    });
  } else {
    console.log('\n⚠️  No assets table found');
    db.close();
  }
});
