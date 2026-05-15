const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ChatReadStatus = sequelize.define('ChatReadStatus', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'user_id'
  },
  roomId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'room_id'
  },
  lastReadAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    field: 'last_read_at'
  }
}, {
  tableName: 'chat_read_statuses',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      unique: true,
      fields: ['user_id', 'room_id']
    }
  ]
});

module.exports = ChatReadStatus;
