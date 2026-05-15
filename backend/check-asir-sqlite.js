const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const dbPath = 'd:/Inventory Management/backend/dev.sqlite';

console.log('=== Checking Asir Login in SQLite ===\n');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
});

// Check if Asir exists
db.get("SELECT * FROM users WHERE username = 'Asir' OR email = 'accounts@ninjamedia.in'", async (err, user) => {
  if (err) {
    console.error('Error:', err.message);
    db.close();
    return;
  }

  if (!user) {
    console.log('❌ Asir user not found in database!');
    console.log('\nListing all users:');
    
    db.all("SELECT id, username, email, role, department, is_active, approval_status FROM users", (err, users) => {
      if (err) {
        console.error('Error listing users:', err.message);
      } else {
        users.forEach(u => {
          console.log(`  ${u.id}. ${u.username} - ${u.email} (${u.role}, ${u.department}) Active: ${u.is_active ? '✓' : '✗'}, Status: ${u.approval_status}`);
        });
      }
      db.close();
    });
    return;
  }

  console.log('✓ Found Asir user:');
  console.log(`  ID: ${user.id}`);
  console.log(`  Username: ${user.username}`);
  console.log(`  Email: ${user.email}`);
  console.log(`  Role: ${user.role}`);
  console.log(`  Department: ${user.department}`);
  console.log(`  Active: ${user.is_active ? '✓' : '✗'}`);
  console.log(`  Approval Status: ${user.approval_status}`);

  // Test password
  const testPassword = 'Ninja@123';
  const isValid = await bcrypt.compare(testPassword, user.password_hash);
  
  console.log(`\nPassword Test (${testPassword}): ${isValid ? '✓ VALID' : '✗ INVALID'}`);

  if (!isValid) {
    console.log('\n⚠️ Updating password to Ninja@123...');
    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(testPassword, salt);
    
    db.run("UPDATE users SET password_hash = ?, is_active = 1, approval_status = 'approved' WHERE id = ?", 
      [newHash, user.id], 
      (err) => {
        if (err) {
          console.error('Error updating:', err.message);
        } else {
          console.log('✓ Password updated successfully!');
        }
        db.close();
      }
    );
  } else if (!user.is_active || user.approval_status !== 'approved') {
    console.log('\n⚠️ Updating user status...');
    db.run("UPDATE users SET is_active = 1, approval_status = 'approved' WHERE id = ?", 
      [user.id], 
      (err) => {
        if (err) {
          console.error('Error updating:', err.message);
        } else {
          console.log('✓ User status updated!');
        }
        db.close();
      }
    );
  } else {
    console.log('\n✅ User is ready for login!');
    console.log('  Username: Asir (or accounts@ninjamedia.in)');
    console.log('  Password: Ninja@123');
    db.close();
  }
});
