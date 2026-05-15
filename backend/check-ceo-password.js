const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const db = new sqlite3.Database('d:/Inventory Management/backend/dev.sqlite');

async function checkCEOPassword() {
  db.get("SELECT username, password_hash FROM users WHERE username = 'ceo'", async (err, user) => {
    if (err || !user) {
      console.log('CEO user not found');
      db.close();
      return;
    }

    const passwords = ['Ceo@12345', 'ceo', 'admin', 'Ceo@123'];
    
    console.log('Testing passwords for CEO...\n');
    
    for (const pwd of passwords) {
      const match = await bcrypt.compare(pwd, user.password_hash);
      console.log(`${pwd}: ${match ? '✓ MATCH' : '✗ No match'}`);
    }
    
    db.close();
  });
}

checkCEOPassword();
