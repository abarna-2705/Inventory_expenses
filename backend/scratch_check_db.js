const { sequelize } = require('./src/config/database');

async function checkAllTableIndexes() {
  try {
    const [tables] = await sequelize.query('SHOW TABLES');
    const tableNames = tables.map(t => Object.values(t)[0]);

    console.log(`Checking ${tableNames.length} tables...`);
    for (const tableName of tableNames) {
      const [indexes] = await sequelize.query(`SHOW INDEX FROM \`${tableName}\``);
      console.log(`Table: ${tableName} | Total Indexes: ${indexes.length}`);
    }

  } catch (error) {
    console.error('Error checking indexes:', error.message);
  } finally {
    await sequelize.close();
  }
}

checkAllTableIndexes();
