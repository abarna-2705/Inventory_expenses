'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Create purchase_request_approvals table
    await queryInterface.createTable('purchase_request_approvals', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
      },
      purchase_request_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'purchase_requests',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      approver_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      approval_level: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
        comment: '1=Manager, 2=CEO, 3=Finance'
      },
      status: {
        type: Sequelize.ENUM('PENDING', 'APPROVED', 'REJECTED'),
        allowNull: false,
        defaultValue: 'PENDING'
      },
      remark: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      approved_at: {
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

    // Add indexes
    await queryInterface.addIndex('purchase_request_approvals', ['purchase_request_id']);
    await queryInterface.addIndex('purchase_request_approvals', ['approver_id']);
    await queryInterface.addIndex('purchase_request_approvals', ['status']);

    console.log('✅ Purchase Request Approvals table created successfully');
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('purchase_request_approvals');
    console.log('✅ Purchase Request Approvals table dropped');
  }
};
