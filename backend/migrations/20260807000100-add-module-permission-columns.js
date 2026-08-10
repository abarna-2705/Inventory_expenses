'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const usersTable = await queryInterface.describeTable('new_users');
    if (!usersTable.module_permission) {
      await queryInterface.addColumn('new_users', 'module_permission', {
        type: Sequelize.ENUM('INVENTORY', 'EXPENSES', 'BOTH'),
        allowNull: false,
        defaultValue: 'INVENTORY',
      });
    }

    const ticketsTable = await queryInterface.describeTable('expense_permission_requests');
    if (!ticketsTable.requested_module) {
      await queryInterface.addColumn('expense_permission_requests', 'requested_module', {
        type: Sequelize.ENUM('INVENTORY', 'EXPENSES'),
        allowNull: false,
        defaultValue: 'EXPENSES',
      });
    }
  },

  async down(queryInterface) {
    const usersTable = await queryInterface.describeTable('new_users');
    if (usersTable.module_permission) {
      await queryInterface.removeColumn('new_users', 'module_permission');
    }

    const ticketsTable = await queryInterface.describeTable('expense_permission_requests');
    if (ticketsTable.requested_module) {
      await queryInterface.removeColumn('expense_permission_requests', 'requested_module');
    }
  },
};
