'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable foreign keys temporarily (for SQLite safety)
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    // Create the users table
    await queryInterface.createTable('users', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },

      username: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true
      },

      email: {
        type: Sequelize.STRING(100),
        allowNull: false,
        unique: true
      },

      password_hash: {
        type: Sequelize.STRING(255),
        allowNull: false
      },

      first_name: {
        type: Sequelize.STRING(50),
        allowNull: false
      },

      last_name: {
        type: Sequelize.STRING(50),
        allowNull: false
      },

      role: {
        type: Sequelize.ENUM('admin', 'ceo', 'finance', 'manager', 'user', 'staff', 'viewer'),
        allowNull: false,
        defaultValue: 'user'
      },

      department: {
        type: Sequelize.STRING(100),
        allowNull: true
      },

      phone: {
        type: Sequelize.STRING(20),
        allowNull: true
      },

      profile_image: {
        type: Sequelize.TEXT('long'),
        allowNull: true
      },

      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },

      approval_status: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'pending'
      },

      approved_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },

      approved_at: {
        type: Sequelize.DATE,
        allowNull: true
      },

      rejection_reason: {
        type: Sequelize.TEXT,
        allowNull: true
      },

      last_login: {
        type: Sequelize.DATE,
        allowNull: true
      },

      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },

      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('users');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  }
};
