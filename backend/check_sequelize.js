const { sequelize } = require('./src/config/database');
console.log('Dialect:', sequelize.options.dialect);
console.log('Storage:', sequelize.options.storage);
console.log('Environment SQLITE_STORAGE:', process.env.SQLITE_STORAGE);
process.exit(0);
