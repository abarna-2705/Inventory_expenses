const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const HOAssetRepairHistory = sequelize.define('HOAssetRepairHistory', {
  asset_id: { type: DataTypes.INTEGER, allowNull: false },
  asset_source: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'HOAssets' },
  issue_description: { type: DataTypes.TEXT, allowNull: false },
  repair_vendor: { type: DataTypes.STRING(200), allowNull: true },
  sent_date: { type: DataTypes.DATEONLY, allowNull: false },
  expected_return_date: { type: DataTypes.DATEONLY, allowNull: true },
  actual_return_date: { type: DataTypes.DATEONLY, allowNull: true },
  repair_cost: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
  repair_status: {
    type: DataTypes.STRING(50),
    allowNull: false,
    defaultValue: 'Pending'
    // Values: Pending | Quote Pending | Quote Review | Payment Pending
    //         Invoice Pending | Invoice Review | Repaired | Returned | Unrepairable
  },
  repair_document: { type: DataTypes.STRING(255), allowNull: true },
  remarks: { type: DataTypes.TEXT, allowNull: true },
  created_by: { type: DataTypes.INTEGER, allowNull: false },

  // ── Early Approvals ────────────────────────────────────────────────
  manager_approved_by: { type: DataTypes.INTEGER, allowNull: true },
  manager_approved_at: { type: DataTypes.DATE, allowNull: true },

  assigned_by_approved_by: { type: DataTypes.INTEGER, allowNull: true },
  assigned_by_approved_at: { type: DataTypes.DATE, allowNull: true },

  admin_approved_by: { type: DataTypes.INTEGER, allowNull: true },
  admin_approved_at: { type: DataTypes.DATE, allowNull: true },

  // ── Quotes (JSON array) ────────────────────────────────────────────
  // [{price, vendor_name, remarks, quote_image}]
  quotes: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
  approved_quote_index: { type: DataTypes.INTEGER, allowNull: true },
  approved_quote_by: { type: DataTypes.INTEGER, allowNull: true },
  approved_quote_at: { type: DataTypes.DATE, allowNull: true },

  // ── Bill upload ────────────────────────────────────────────────────
  bill_document: { type: DataTypes.STRING(255), allowNull: true },
  bill_uploaded_by: { type: DataTypes.INTEGER, allowNull: true },
  bill_uploaded_at: { type: DataTypes.DATE, allowNull: true },

  // ── Invoice upload ─────────────────────────────────────────────────
  invoice_document: { type: DataTypes.STRING(255), allowNull: true },
  invoice_uploaded_by: { type: DataTypes.INTEGER, allowNull: true },
  invoice_uploaded_at: { type: DataTypes.DATE, allowNull: true },

  // ── Accounts Manager PRE-approval (before invoice upload) ─────────────────
  accounts_pre_approved_by: { type: DataTypes.INTEGER, allowNull: true },
  accounts_pre_approved_at: { type: DataTypes.DATE, allowNull: true },

  // ── Accounts Manager FINAL approval (after invoice upload) ────────────────
  accounts_approved_by: { type: DataTypes.INTEGER, allowNull: true },
  accounts_approved_at: { type: DataTypes.DATE, allowNull: true },

  // ── Return confirmation (Admin) ────────────────────────────────────
  asset_returned_to_user: { type: DataTypes.BOOLEAN, allowNull: true },
  asset_returned_note: { type: DataTypes.TEXT, allowNull: true },
  asset_returned_by: { type: DataTypes.INTEGER, allowNull: true },
  asset_returned_at: { type: DataTypes.DATE, allowNull: true },

  // ── NEW: who raised it, for step visibility ────────────────────────
  created_by_role: { type: DataTypes.STRING(20), allowNull: true },

  // ── NEW: soft delete (creator can hide, CEO can hard-delete) ───────
  is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  deleted_by: { type: DataTypes.INTEGER, allowNull: true },
  deleted_at: { type: DataTypes.DATE, allowNull: true },

  // ── NEW: Accounts Manager reject/return ─────────────────────────────
  accounts_rejected_by: { type: DataTypes.INTEGER, allowNull: true },
  accounts_rejected_at: { type: DataTypes.DATE, allowNull: true },
  accounts_rejected_reason: { type: DataTypes.TEXT, allowNull: true },

  // AssetRepairHistory.js — add near the other reject-related fields
  rejected_by: { type: DataTypes.INTEGER, allowNull: true },
  rejected_reason: { type: DataTypes.TEXT, allowNull: true },
  rejected_at: { type: DataTypes.DATE, allowNull: true },

  accounts_returned_by: { type: DataTypes.INTEGER, allowNull: true },
  accounts_returned_at: { type: DataTypes.DATE, allowNull: true },
  accounts_returned_reason: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'ho_asset_repair_history',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = HOAssetRepairHistory;