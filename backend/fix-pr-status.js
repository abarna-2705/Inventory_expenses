const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('d:/Inventory Management/backend/dev.sqlite');

console.log('=== Checking PR2026010013 Status ===\n');

db.get('SELECT id, pr_number, status, quote_price, quote_uploaded_at FROM purchase_requests WHERE pr_number = ?', 
  ['PR2026010013'], 
  (err, pr) => {
    if (err || !pr) {
      console.log('PR not found');
      db.close();
      return;
    }

    console.log('Purchase Request:');
    console.log(`  PR Number: ${pr.pr_number}`);
    console.log(`  Status: ${pr.status}`);
    console.log(`  Quote Price: ${pr.quote_price || 'Not uploaded'}`);
    console.log(`  Quote Uploaded: ${pr.quote_uploaded_at || 'No'}`);
    console.log('');

    if (pr.quote_price && pr.status !== 'QUOTE_SUBMITTED') {
      console.log('⚠️ Quote was uploaded but status is not QUOTE_SUBMITTED');
      console.log('Fixing status...');
      
      db.run('UPDATE purchase_requests SET status = ? WHERE id = ?', 
        ['QUOTE_SUBMITTED', pr.id],
        (err) => {
          if (err) {
            console.error('Error updating status:', err);
          } else {
            console.log('✓ Status updated to QUOTE_SUBMITTED');
          }
          db.close();
        }
      );
    } else {
      console.log('✓ Status is correct');
      db.close();
    }
  }
);
