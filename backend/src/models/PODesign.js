const { DataTypes } = require('sequelize');
const database = require('../config/database');
const sequelize = database.sequelize;

const PODesign = sequelize.define('PODesign', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  poId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  primaryColor: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  secondaryColor: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  headingColor: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  fontFamily: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  selectedTemplate: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'poDesign',
  timestamps: true,
});

module.exports = PODesign;
