const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Asset = sequelize.define('Asset', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  assets_type: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'assets_type'
  },
  categoryId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'category_id',
    // references: {
    //   model: 'categories',
    //   key: 'id'
    // }
  },
  assets_code: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'assets_code'
  },
  model: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'model'
  },
  mobile_number: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'mobile_number'
  },
  sim_name: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'sim_name'
  },
  remarks: {
    type: DataTypes.TEXT,
    allowNull: true,
    field:'remarks'
  },
  assets_document: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'assets_document'
  },
  billing_document: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'billing_document'
  },
  warranty_document: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'warranty_document'
  },
  brand: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'brand'
  },
  status: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'status'
  },
  assigned_by: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'assigned_by'
  },
  assigned_to: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'assigned_to',
    // references: {
    //   model: 'new_users',
    //   key: 'id'
    // }
  },
  department: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'department',
    // references: {
    //   model: 'departments',
    //   key: 'id'
    // }
  },
  location: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'location'
  },
  state: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'state'
  },
  division: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'division'
  },
  station_name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'station_name'
  },
  station_code: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'station_code'
  },
  purchase_date: {
    type: DataTypes.DATE(),
    allowNull: false,
    field: 'purchase_date'
  },
  purchase_cost: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'purchase_cost'
  },
  purchased_by: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'purchased_by'
  },
  vendor_supplier: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'vendor_supplier'
  },
  warranty_details: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'warranty_details',
  },
  warranty_end_date: {
    type: DataTypes.DATE(),
    allowNull: true,
    field: 'warranty_end_date'
  },
  warranty_start_date: {
    type: DataTypes.DATE(),
    allowNull: true,
    field: 'warranty_start_date'
  },
  daysDifference: {
    type: DataTypes.STRING(200),
    allowNull: true,
    field: 'daysDifference'
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'created_by',
  }
}, {
  tableName: 'assets',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Asset;