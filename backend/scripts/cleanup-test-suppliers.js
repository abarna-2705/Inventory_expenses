const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { sequelize } = require('../src/config/database');

async function cleanup() {
  await sequelize.authenticate();
  const [result] = await sequelize.query(
    `DELETE FROM suppliers WHERE name IN ('Mtranz','MtranzTest','MtranzTest2','MtranzFinal','TestSupplierXYZ','TestCo999','TestCo2','TestCo') OR email IN ('ranjith@ninjacorp.in','ranjith2@ninjacorp.in','ranjithfinal@ninjacorp.in','rtest2@ninjacorp.in','testxyz@example.com','test997@example.com','test998@example.com','test999@example.com')`
  );
  console.log('Cleanup done.');
  const [rows] = await sequelize.query('SELECT id, name, email FROM suppliers');
  console.log('Remaining suppliers:', JSON.stringify(rows, null, 2));
  await sequelize.close();
}
cleanup().catch(e => console.error(e.message));
