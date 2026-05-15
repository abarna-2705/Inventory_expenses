'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_request_approvals', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      pr_id: {
        type: Sequelize.INTEGER, allowNull: false,
        references: { model: 'purchase_requests', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'CASCADE'
      },
      approver_id: {
        type: Sequelize.INTEGER, allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'RESTRICT'
      },
      approval_level: { type: Sequelize.INTEGER, allowNull: true, defaultValue: 1 },
      status: { type: Sequelize.ENUM('PENDING','APPROVED','REJECTED'), defaultValue: 'PENDING' },
      remark: { type: Sequelize.TEXT },
      decided_at: { type: Sequelize.DATE },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_request_approvals');
  }
};
