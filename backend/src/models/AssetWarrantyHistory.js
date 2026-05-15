const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const AssetWarrantyHistory = sequelize.define('AssetWarrantyHistory', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },

  asset_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },

  old_end_date: {
    type: DataTypes.DATE,
    allowNull: true
  },

  new_end_date: {
    type: DataTypes.DATE,
    allowNull: true
  },

  change_type: {
    type: DataTypes.ENUM('EXTENSION', 'REDUCTION', 'REMOVED'),
    allowNull: false
  },

  difference_days: {
    type: DataTypes.INTEGER,
    allowNull: true
  },

  changed_by: {
    type: DataTypes.INTEGER,
    allowNull: true
  }

}, {
  tableName: 'asset_warranty_history',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
});

module.exports = AssetWarrantyHistory;
