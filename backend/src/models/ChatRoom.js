const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ChatRoom = sequelize.define('ChatRoom', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  prId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'pr_id'
  }
}, {
  tableName: 'chat_rooms',
  timestamps: true,
  underscored: true
});

module.exports = ChatRoom;