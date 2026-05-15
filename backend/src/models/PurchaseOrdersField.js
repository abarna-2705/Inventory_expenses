const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database'); // your sequelize instance

const EditColumnFormulas = sequelize.define(
  'edit_column_formula',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    module: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'purchase_order',
      field: 'module'
    },
    column_name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true, // no duplicates
      field: 'column_name'
    },
    column_type: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'column_type' // Number, Formula, Currency
    },
    formula: {
      type: DataTypes.STRING,
      allowNull: true, // allow NULL for Number/Currency columns
      defaultValue: '', // default empty string
      field: 'formula'
    },
    hidden_status: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'hidden_status'
    },
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'created_at'
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'updated_at'
    },
  },
  {
    tableName: 'edit_column_formula',
    timestamps: true,
    underscored: true,
    freezeTableName: true,
  }
);

module.exports = EditColumnFormulas;
