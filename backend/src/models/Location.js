const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const Location = sequelize.define('Location', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  state: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'state'
  },
  division: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'division'
  },
  stationName: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'station_name'
  },
  stationCode: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'station_code'
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_active'
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'created_by'
  }
}, {
  tableName: 'locations',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Location;
