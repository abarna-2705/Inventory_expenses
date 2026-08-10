const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const HOAssetAssignmentHistory = sequelize.define('HOAssetAssignmentHistory', {
  asset_id: { type: DataTypes.INTEGER, allowNull: false },
  asset_source: { type: DataTypes.STRING, allowNull: false, defaultValue: 'HOAssets' },
  old_assigned_to: { type: DataTypes.INTEGER, allowNull: true },
  new_assigned_to: { type: DataTypes.INTEGER, allowNull: true },
  changed_by: { type: DataTypes.INTEGER, allowNull: false, field: 'changed_by' },
  transferred_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  remarks: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'ho_asset_assignment_history',
  timestamps: false
});

module.exports = HOAssetAssignmentHistory;