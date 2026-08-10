// Use a privileged connection from config to run migration
const { Sequelize } = require('sequelize');
require('dotenv').config();

// Read DB config
const db = require('./src/config/database');

(async () => {
  try {
    // Try using the existing sequelize connection — just call sync with alter
    const AssetRepairHistory = require('./src/models/AssetRepairHistory');
    await AssetRepairHistory.sync({ alter: true });
    console.log('AssetRepairHistory table synced/altered successfully!');
    process.exit(0);
  } catch (e) {
    console.error('Migration error:', e.message);
    process.exit(1);
  }
})();
