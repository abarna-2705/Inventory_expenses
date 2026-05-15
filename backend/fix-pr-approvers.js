const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('d:/Inventory Management/backend/dev.sqlite');

console.log('=== Fixing Approvers for PR2026010013 ===\n');

// Get Domnic's user ID
db.get("SELECT id FROM users WHERE username = 'Domza'", (err, domnic) => {
  if (err || !domnic) {
    console.log('Domnic user not found');
    db.close();
    return;
  }

  console.log(`Domnic user ID: ${domnic.id}`);

  // Get PR ID
  db.get('SELECT id FROM purchase_requests WHERE pr_number = ?', ['PR2026010013'], (err, pr) => {
    if (err || !pr) {
      console.log('PR not found');
      db.close();
      return;
    }

    console.log(`PR ID: ${pr.id}\n`);

    // Remove Domnic from approvals
    db.run('DELETE FROM purchase_request_approvals WHERE pr_id = ? AND approver_id = ?', 
      [pr.id, domnic.id], 
      function(err) {
        if (err) {
          console.error('Error removing approval:', err);
          db.close();
          return;
        }

        console.log(`✓ Removed Domnic from PR approvals (${this.changes} row(s) deleted)\n`);

        // Show remaining approvers
        db.all(`
          SELECT pa.*, u.username, u.first_name, u.last_name, u.department 
          FROM purchase_request_approvals pa
          JOIN users u ON pa.approver_id = u.id
          WHERE pa.pr_id = ?
          ORDER BY pa.approval_level
        `, [pr.id], (err, approvals) => {
          if (err) {
            console.error('Error:', err);
          } else {
            console.log('Remaining Approvers:');
            approvals.forEach(a => {
              console.log(`  Level ${a.approval_level}: ${a.first_name} ${a.last_name} (${a.username}) - ${a.department}`);
            });
          }
          db.close();
        });
      }
    );
  });
});
