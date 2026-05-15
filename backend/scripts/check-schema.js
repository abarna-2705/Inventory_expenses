const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { sequelize } = require('../src/config/database');

async function run() {
  await sequelize.authenticate();
  const [tableInfo] = await sequelize.query("SELECT sql FROM sqlite_master WHERE type='table' AND name='suppliers'");
  console.log('TABLE:', tableInfo[0]?.sql);
  const [indexes] = await sequelize.query("SELECT sql FROM sqlite_master WHERE type='index' AND tbl_name='suppliers'");
  console.log('Indexes:', JSON.stringify(indexes, null, 2));
  await sequelize.close();
}
run().catch(e => console.error(e.message));
