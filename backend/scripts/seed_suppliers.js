const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { sequelize } = require('../src/config/database');
const Supplier = require('../src/models/Supplier');

const SEED_SUPPLIER = {
  name: 'Alpha Supplies',
  category: 'IT Equipment',
  department: 'Procurement',
  contactPerson: 'Priya Singh',
  email: 'alpha.supplies@example.com',
  phone: '+919876543210',
  location: 'Bengaluru Tech Park',
  address: '123 MG Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
  country: 'India',
  gstNumber: '29ABCDE1234F1Z5',
  panNumber: 'ABCDE1234F',
  paymentTerms: '30 days',
  creditLimit: 300000,
  rating: 0,
  isActive: true
};

async function seedSupplier() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();

    const existing = await Supplier.findOne({
      where: { gstNumber: SEED_SUPPLIER.gstNumber }
    });

    if (existing) {
      await existing.update(SEED_SUPPLIER);
      console.log('✅ Supplier seed updated.');
    } else {
      await Supplier.create(SEED_SUPPLIER);
      console.log('✅ Supplier seed inserted.');
    }
  } catch (error) {
    console.error('❌ Failed to seed supplier:', error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedSupplier();
