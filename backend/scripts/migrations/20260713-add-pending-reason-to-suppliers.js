'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableNames = await queryInterface.showAllTables();
    const hasTable = tableNames.includes('suppliers') || tableNames.includes('Suppliers');

    if (hasTable) {
      await queryInterface.addColumn('suppliers', 'pending_reason', {
        type: Sequelize.TEXT,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const tableNames = await queryInterface.showAllTables();
    const hasTable = tableNames.includes('suppliers') || tableNames.includes('Suppliers');

    if (hasTable) {
      await queryInterface.removeColumn('suppliers', 'pending_reason');
    }
  }
};
