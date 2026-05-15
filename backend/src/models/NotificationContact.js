const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ALLOWED_DOMAINS = ['ninjamedia.in', 'ninjacorp.in'];

const NotificationContact = sequelize.define('NotificationContact', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  name: {
    type: DataTypes.STRING(150),
    allowNull: false,
  },
  contactType: {
    type: DataTypes.ENUM('email', 'phone'),
    allowNull: false,
    field: 'contact_type',
  },
  email: {
    type: DataTypes.STRING(200),
    allowNull: true,
    validate: {
      isEmail: true,
    },
  },
  phone: {
    type: DataTypes.STRING(25),
    allowNull: true,
  },
  domain: {
    type: DataTypes.STRING(120),
    allowNull: true,
    validate: {
      isIn: [ALLOWED_DOMAINS],
    },
  },
  allowEmail: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'allow_email',
  },
  allowWhatsApp: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'allow_whatsapp',
  },
  allowSms: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'allow_sms',
  },
  allowCall: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'allow_call',
  },
  notes: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_active',
  },
}, {
  tableName: 'notification_contacts',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

NotificationContact.ALLOWED_DOMAINS = ALLOWED_DOMAINS;

module.exports = NotificationContact;
