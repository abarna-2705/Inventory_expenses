require('dotenv').config();
const { sequelize } = require('./src/config/database');

(async () => {
  try {
    const [tables] = await sequelize.query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
    console.log('Tables with FK referencing users:');
    for (const { name } of tables) {
      const result = await sequelize.query(`PRAGMA foreign_key_list("${name}")`);
      const fks = result[0];
      const bad = Array.isArray(fks) ? fks.filter(fk => fk.table === 'users') : [];
      if (bad.length) console.log(' -', name, bad.map(f => f.from).join(', '));
    }
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await sequelize.close();
  }
})();
