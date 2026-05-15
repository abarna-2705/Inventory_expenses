const { sequelize } = require('./src/config/database');

async function cleanupAllIndexes() {
  try {
    const [tables] = await sequelize.query('SHOW TABLES');
    const tableNames = tables.map(t => Object.values(t)[0]);

    for (const tableName of tableNames) {
      const [indexes] = await sequelize.query(`SHOW INDEX FROM ${tableName}`);
      const redundantIndexes = indexes
        .map(idx => idx.Key_name)
        .filter(name => /_\d+$/.test(name));

      if (redundantIndexes.length > 0) {
        console.log(`Table ${tableName}: Dropping ${redundantIndexes.length} redundant indexes.`);
        for (const idxName of redundantIndexes) {
          try {
            await sequelize.query(`ALTER TABLE \`${tableName}\` DROP INDEX \`${idxName}\``);
          } catch (e) {
            console.error(`- Error dropping ${idxName} on ${tableName}: ${e.message}`);
          }
        }
      }
    }

    console.log('\nGlobal cleanup complete.');

  } catch (error) {
    console.error('Error during global cleanup:', error.message);
  } finally {
    await sequelize.close();
  }
}

cleanupAllIndexes();
