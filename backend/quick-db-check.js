const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('d:/Inventory Management/backend/dev.sqlite');

console.log('=== Database Check ===\n');

// Check PRs
db.all('SELECT pr_number, status, department FROM purchase_requests ORDER BY id DESC LIMIT 5', (err, rows) => {
  if (err) {
    console.error('Error fetching PRs:', err);
  } else {
    console.log('Recent Purchase Requests:');
    rows.forEach(r => console.log(`  ${r.pr_number}: ${r.status} (${r.department})`));
  }
  
  // Check CEO user
  db.get("SELECT username, email, role, department FROM users WHERE role = 'admin' AND department LIKE '%Chief%'", (err, ceo) => {
    console.log('\nCEO User:');
    if (err || !ceo) {
      console.log('  Not found');
    } else {
      console.log(`  Username: ${ceo.username}`);
      console.log(`  Email: ${ceo.email}`);
      console.log(`  Role: ${ceo.role}`);
      console.log(`  Department: ${ceo.department}`);
    }
    db.close();
  });
});
