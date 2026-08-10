const { DataTypes } = require('sequelize');
const database = require('../config/database');

const FcmToken = database.sequelize.define('FcmToken', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'user_id',
  },
  supplierId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'supplier_id',
  },
  token: {
    type: DataTypes.STRING(500),
    allowNull: false,
    unique: true,
  },
  platform: {
    type: DataTypes.ENUM('web', 'android', 'ios'),
    defaultValue: 'web',
  },
  app: {
    type: DataTypes.ENUM('invexpenses', 'ninjasuppliers'),
    allowNull: false,
    defaultValue: 'invexpenses',
  },
}, {
  tableName: 'fcm_tokens',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = FcmToken;
