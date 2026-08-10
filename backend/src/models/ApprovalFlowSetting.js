const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ApprovalFlowSetting = sequelize.define(
  'ApprovalFlowSetting',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    module: {
      type: DataTypes.ENUM('Advance', 'Travel', 'Accommodation', 'Expense'),
      allowNull: false,
      unique: true,
      field: 'module_name',
    },
    ceoApprovalEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'ceo_approval_enabled',
    },
    ceoAmountThreshold: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.0,
      field: 'ceo_amount_threshold',
    },
    createdBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'created_by',
    },
    updatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'updated_by',
    },
  },
  {
    freezeTableName: true,
    timestamps: true,
    underscored: true,
  }
);

module.exports = ApprovalFlowSetting;
