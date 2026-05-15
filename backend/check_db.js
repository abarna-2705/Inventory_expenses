const { Supplier } = require('./src/models');
const { sequelize } = require('./src/config/database');

async function checkSuppliers() {
  await sequelize.authenticate();
  const suppliers = await Supplier.findAll({ limit: 5 });
  console.log('Suppliers Category Data:');
  suppliers.forEach(s => {
    console.log(`ID: ${s.id}, Name: ${s.name}, Raw Category: ${s.getDataValue('category')}`);
  });
  process.exit();
}

checkSuppliers().catch(err => {
  console.error(err);
  process.exit(1);
});
