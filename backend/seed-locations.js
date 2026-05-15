const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'dev.sqlite');
const db = new sqlite3.Database(dbPath);

// Sample locations data for Indian states
const locations = [
  // Kerala
  { state: 'Kerala', division: 'Thiruvananthapuram', station_name: 'Trivandrum Central', station_code: 'TVM001' },
  { state: 'Kerala', division: 'Thiruvananthapuram', station_name: 'Neyyattinkara', station_code: 'TVM002' },
  { state: 'Kerala', division: 'Kollam', station_name: 'Kollam Junction', station_code: 'KLM001' },
  { state: 'Kerala', division: 'Kollam', station_name: 'Karunagappally', station_code: 'KLM002' },
  { state: 'Kerala', division: 'Ernakulam', station_name: 'Kochi', station_code: 'EKM001' },
  { state: 'Kerala', division: 'Ernakulam', station_name: 'Aluva', station_code: 'EKM002' },
  { state: 'Kerala', division: 'Thrissur', station_name: 'Thrissur', station_code: 'TCR001' },
  { state: 'Kerala', division: 'Kozhikode', station_name: 'Calicut', station_code: 'CLT001' },
  { state: 'Kerala', division: 'Kannur', station_name: 'Kannur', station_code: 'KNR001' },
  
  // Karnataka
  { state: 'Karnataka', division: 'Bangalore Urban', station_name: 'Bangalore City', station_code: 'BLR001' },
  { state: 'Karnataka', division: 'Bangalore Urban', station_name: 'Whitefield', station_code: 'BLR002' },
  { state: 'Karnataka', division: 'Mysore', station_name: 'Mysore Junction', station_code: 'MYS001' },
  { state: 'Karnataka', division: 'Mangalore', station_name: 'Mangalore Central', station_code: 'MNG001' },
  { state: 'Karnataka', division: 'Hubli', station_name: 'Hubli Junction', station_code: 'HBL001' },
  
  // Tamil Nadu
  { state: 'Tamil Nadu', division: 'Chennai', station_name: 'Chennai Central', station_code: 'MAS001' },
  { state: 'Tamil Nadu', division: 'Chennai', station_name: 'Tambaram', station_code: 'MAS002' },
  { state: 'Tamil Nadu', division: 'Coimbatore', station_name: 'Coimbatore Junction', station_code: 'CBE001' },
  { state: 'Tamil Nadu', division: 'Madurai', station_name: 'Madurai Junction', station_code: 'MDU001' },
  { state: 'Tamil Nadu', division: 'Trichy', station_name: 'Trichy Junction', station_code: 'TPJ001' },
  
  // Maharashtra
  { state: 'Maharashtra', division: 'Mumbai', station_name: 'Mumbai Central', station_code: 'MUM001' },
  { state: 'Maharashtra', division: 'Mumbai', station_name: 'Andheri', station_code: 'MUM002' },
  { state: 'Maharashtra', division: 'Pune', station_name: 'Pune Junction', station_code: 'PUN001' },
  { state: 'Maharashtra', division: 'Nashik', station_name: 'Nashik Road', station_code: 'NK001' },
  { state: 'Maharashtra', division: 'Nagpur', station_name: 'Nagpur Junction', station_code: 'NGP001' },
  
  // Delhi
  { state: 'Delhi', division: 'New Delhi', station_name: 'New Delhi', station_code: 'NDLS001' },
  { state: 'Delhi', division: 'New Delhi', station_name: 'Delhi Cantt', station_code: 'NDLS002' },
  { state: 'Delhi', division: 'Delhi', station_name: 'Old Delhi', station_code: 'DLI001' },
  
  // Gujarat
  { state: 'Gujarat', division: 'Ahmedabad', station_name: 'Ahmedabad Junction', station_code: 'ADI001' },
  { state: 'Gujarat', division: 'Surat', station_name: 'Surat', station_code: 'ST001' },
  { state: 'Gujarat', division: 'Vadodara', station_name: 'Vadodara Junction', station_code: 'BRC001' },
  { state: 'Gujarat', division: 'Rajkot', station_name: 'Rajkot Junction', station_code: 'RJT001' },
  
  // West Bengal
  { state: 'West Bengal', division: 'Kolkata', station_name: 'Howrah Junction', station_code: 'HWH001' },
  { state: 'West Bengal', division: 'Kolkata', station_name: 'Sealdah', station_code: 'SDAH001' },
  { state: 'West Bengal', division: 'Siliguri', station_name: 'New Jalpaiguri', station_code: 'NJP001' },
  
  // Telangana
  { state: 'Telangana', division: 'Hyderabad', station_name: 'Hyderabad Deccan', station_code: 'HYB001' },
  { state: 'Telangana', division: 'Hyderabad', station_name: 'Secunderabad', station_code: 'SC001' },
  { state: 'Telangana', division: 'Warangal', station_name: 'Warangal', station_code: 'WL001' },
];

async function seedLocations() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // First check if table exists
      db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='locations'", (err, row) => {
        if (err) {
          console.error('Error checking table:', err);
          reject(err);
          return;
        }

        if (!row) {
          console.log('Locations table does not exist. Creating it...');
          
          const createTableSQL = `
            CREATE TABLE locations (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              state VARCHAR(100) NOT NULL,
              division VARCHAR(200) NOT NULL,
              station_name VARCHAR(200) NOT NULL,
              station_code VARCHAR(50),
              is_active BOOLEAN DEFAULT 1,
              created_by INTEGER,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
          `;
          
          db.run(createTableSQL, (err) => {
            if (err) {
              console.error('Error creating table:', err);
              reject(err);
              return;
            }
            console.log('✅ Locations table created successfully');
            insertData();
          });
        } else {
          console.log('Locations table already exists');
          insertData();
        }
      });

      function insertData() {
        // Clear existing data
        db.run('DELETE FROM locations', (err) => {
          if (err) {
            console.error('Error clearing data:', err);
            reject(err);
            return;
          }

          console.log('Cleared existing location data');

          // Prepare insert statement
          const insertStmt = db.prepare(`
            INSERT INTO locations (state, division, station_name, station_code, is_active, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, 1, 1, datetime('now'), datetime('now'))
          `);

          let inserted = 0;
          locations.forEach((loc) => {
            insertStmt.run([loc.state, loc.division, loc.station_name, loc.station_code], (err) => {
              if (err) {
                console.error('Error inserting location:', err);
              } else {
                inserted++;
                if (inserted === locations.length) {
                  console.log(`✅ Successfully inserted ${inserted} locations`);
                  
                  // Verify the data
                  db.all('SELECT state, COUNT(*) as count FROM locations GROUP BY state', [], (err, rows) => {
                    if (!err) {
                      console.log('\n📊 Locations by state:');
                      rows.forEach(row => {
                        console.log(`   ${row.state}: ${row.count} locations`);
                      });
                    }
                    
                    insertStmt.finalize();
                    db.close((err) => {
                      if (err) console.error('Error closing database:', err);
                      else console.log('\n✅ Database seeding completed!');
                      resolve();
                    });
                  });
                }
              }
            });
          });
        });
      }
    });
  });
}

// Run the seeder
console.log('Starting location data seeding...\n');
seedLocations().catch(err => {
  console.error('Seeding failed:', err);
  db.close();
  process.exit(1);
});
