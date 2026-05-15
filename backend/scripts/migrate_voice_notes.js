const path = require('path');
const fs = require('fs');
const { sequelize } = require('../src/config/database');

async function migrateVoiceNotes() {
  console.log('=== Voice Notes Migration ===\n');

  try {
    // Read the SQL migration file
    const sqlPath = path.join(__dirname, '../../database/migrations/add_voice_notes_table.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    // Split by semicolon and execute each statement
    const statements = sql
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--') && !stmt.startsWith('USE'));

    console.log('Executing migration statements...\n');

    for (const statement of statements) {
      if (statement.includes('CREATE TABLE')) {
        console.log('Creating purchase_request_voice_notes table...');
      } else if (statement.includes('CREATE INDEX')) {
        console.log('Adding indexes...');
      }

      await sequelize.query(statement);
    }

    console.log('\n✅ Migration completed successfully!');
    console.log('Voice notes table is ready to use.\n');

    // Verify the table exists
    const [tables] = await sequelize.query(`
      SHOW TABLES LIKE 'purchase_request_voice_notes'
    `);

    if (tables.length > 0) {
      console.log('✓ Table verified: purchase_request_voice_notes exists');

      // Get table structure
      const [columns] = await sequelize.query(`
        DESCRIBE purchase_request_voice_notes
      `);

      console.log('\nTable structure:');
      columns.forEach(col => {
        console.log(`  - ${col.Field} (${col.Type})`);
      });
    } else {
      console.warn('⚠ Warning: Could not verify table creation');
    }

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('\nError details:', error);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

// Run migration
migrateVoiceNotes().catch(error => {
  console.error('Unexpected error:', error);
  process.exit(1);
});
