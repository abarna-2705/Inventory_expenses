const { Sequelize } = require('sequelize');
const logger = require('../utils/logger');

// Support connecting over TCP or a named pipe / socket (Windows or Unix).
const socketPath = process.env.DB_SOCKET_PATH || '';

// Database query logging function
const dbLogger = (msg) => {
  if (process.env.LOG_DB_QUERIES === 'true') {
    logger.debug('Database Query', { query: msg });
  }
};

const baseConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
  database: process.env.DB_NAME || 'inventory_management',
  username: process.env.DB_USER || 'inventoryUser',
  password: process.env.DB_PASSWORD || 'Ninja@123',
  dialect: 'mysql',
  logging: process.env.LOG_DB_QUERIES === 'true' ? dbLogger : false,
  pool: {
    max: parseInt(process.env.DB_POOL_MAX || 10),
    min: parseInt(process.env.DB_POOL_MIN || 2),
    acquire: 30000,
    idle: 10000,
    evict: 15000
  },
  retry: {
    max: 3,
    timeout: 5000
  },
  define: {
    timestamps: true,
    underscored: true,
    freezeTableName: true
  }
};

if (socketPath) {
  baseConfig.dialectOptions = { socketPath };
  delete baseConfig.host;
}

// Initialize MySQL connection
const sequelize = new Sequelize(baseConfig);

module.exports = { sequelize };