const { sequelize } = require('./src/config/database');

async function fixEnum() {
  try {
    await sequelize.authenticate();
    const dialect = sequelize.getDialect();
    
    if (dialect === 'mysql') {
        console.log('Running ALTER TABLE for MySQL...');
        await sequelize.query(`
            ALTER TABLE new_users 
            MODIFY COLUMN role ENUM('CEO','ADMIN','MANAGER','STAFF','FINANCE','FINANCE_HEAD') NOT NULL;
        `);
        console.log('Enum updated successfully.');
    } else {
        console.log('Dialect is', dialect, '- SQLite does not strictly enforce ENUMs, so no alter needed.');
    }
  } catch(err) {
      console.error(err);
  } finally {
      process.exit();
  }
}

fixEnum();
