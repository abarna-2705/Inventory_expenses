const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
// const NewUser = require('./NewUser');
const SupplierNotification = sequelize.define('SupplierNotification', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  recipientId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'recipient_id',
  },
  actorId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'actor_id',
  },
  type: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false,
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  entityType: {
    type: DataTypes.STRING(100),
    allowNull: true,
    field: 'entity_type',
  },
  entityId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'entity_id',
  },
  metadata: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const rawValue = this.getDataValue('metadata');
      if (!rawValue) {
        return null;
      }
      try {
        return JSON.parse(rawValue);
      } catch (error) {
        return rawValue;
      }
    },
    set(value) {
      if (value === null || value === undefined) {
        this.setDataValue('metadata', null);
      } else {
        this.setDataValue('metadata', JSON.stringify(value));
      }
    },
  },
  isRead: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_read',
  },
  readAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'read_at',
  },
}, {
  tableName: 'supplierNotification',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = SupplierNotification;
