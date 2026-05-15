'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_approvals', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      po_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          table: 'purchase_orders',
          field: 'id'
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      approver_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          table: 'users',
          field: 'id'
        }
      },
      status: {
        type: Sequelize.ENUM('PENDING', 'APPROVED', 'REJECTED'),
        defaultValue: 'PENDING'
      },
      remark: Sequelize.TEXT,
      decided_at: Sequelize.DATE,
      created_at: Sequelize.DATE,
      updated_at: Sequelize.DATE
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_order_approvals');
  }
};
