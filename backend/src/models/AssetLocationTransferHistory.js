const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const AssetLocationTransferHistory = sequelize.define('AssetLocationTransferHistory', {
  asset_id: { type: DataTypes.INTEGER, allowNull: false },
  asset_source: { type: DataTypes.STRING, allowNull: false, defaultValue: 'Assets' },

  // Origin location
  old_state: { type: DataTypes.STRING, allowNull: true },
  old_division: { type: DataTypes.STRING, allowNull: true },
  old_station_name: { type: DataTypes.STRING, allowNull: true },
  old_station_code: { type: DataTypes.STRING, allowNull: true },

  // Destination location
  new_state: { type: DataTypes.STRING, allowNull: true },
  new_division: { type: DataTypes.STRING, allowNull: true },
  new_station_name: { type: DataTypes.STRING, allowNull: true },
  new_station_code: { type: DataTypes.STRING, allowNull: true },

  changed_by: { type: DataTypes.INTEGER, allowNull: false, field: 'changed_by' },
  transferred_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  remarks: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'asset_location_transfer_history',
  timestamps: false
});

module.exports = AssetLocationTransferHistory;