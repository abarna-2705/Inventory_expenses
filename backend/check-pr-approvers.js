const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('d:/Inventory Management/backend/dev.sqlite');

console.log('=== Checking Approvers for PR2026010013 ===\n');

// Get the purchase request
db.get('SELECT id, pr_number, status FROM purchase_requests WHERE pr_number = ?', ['PR2026010013'], (err, pr) => {
  if (err || !pr) {
    console.log('PR not found');
    db.close();
    return;
  }

  console.log(`PR: ${pr.pr_number}`);
  console.log(`Status: ${pr.status}\n`);

  // Get current approvals
  db.all(`
    SELECT pa.*, u.username, u.first_name, u.last_name, u.department, u.role 
    FROM purchase_request_approvals pa
    JOIN users u ON pa.approver_id = u.id
    WHERE pa.pr_id = ?
    ORDER BY pa.approval_level
  `, [pr.id], (err, approvals) => {
    if (err) {
      console.error('Error:', err);
      db.close();
      return;
    }

    console.log(`Current Approvers (${approvals.length}):`);
    approvals.forEach(a => {
      console.log(`  Level ${a.approval_level}: ${a.first_name} ${a.last_name} (${a.username}) - ${a.department}`);
      console.log(`    Status: ${a.status}`);
    });
    
    console.log('\n✓ These are the approvers who will need to approve the quote.');
    console.log('  They should be the SAME people selected when creating the PR.');
    
    db.close();
  });
});
