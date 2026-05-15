const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./dev.sqlite');

const createAssetsTable = `
CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  assets_type VARCHAR(100) NOT NULL,
  category VARCHAR(200) NOT NULL,
  assets_code VARCHAR(200) NOT NULL,
  model VARCHAR(200),
  brand VARCHAR(200),
  status VARCHAR(200) NOT NULL,
  assigned_by VARCHAR(200),
  assigned_to VARCHAR(200),
  state VARCHAR(200) NOT NULL,
  division VARCHAR(200) NOT NULL,
  station_name VARCHAR(200) NOT NULL,
  station_code VARCHAR(200) NOT NULL,
  purchase_date DATETIME NOT NULL,
  purchase_cost VARCHAR(200) NOT NULL,
  vendor_supplier VARCHAR(200),
  warranty_end_date DATETIME,
  warranty_start_date DATETIME,
  created_by INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

db.run(createAssetsTable, (err) => {
  if (err) {
    console.error('❌ Error creating assets table:', err.message);
    process.exit(1);
  }
  
  console.log('✅ Assets table created successfully');
  
  // Clear any existing data
  db.run('DELETE FROM assets', function(err) {
    if (err) {
      console.error('❌ Error clearing assets:', err.message);
    } else {
      console.log(`✅ Cleared ${this.changes} existing assets`);
    }
    
    db.close(() => {
      console.log('✅ Database setup complete');
      process.exit(0);
    });
  });
});
