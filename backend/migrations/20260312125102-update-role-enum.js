'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('new_users', 'role', {
      type: Sequelize.ENUM(
        'CEO',
        'ADMIN',
        'MANAGER',
        'STAFF',
        'FINANCE',
        'FINANCE_HEAD'
      ),
      allowNull: false
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('new_users', 'role', {
      type: Sequelize.ENUM(
        'CEO',
        'ADMIN',
        'MANAGER',
        'STAFF'
      ),
      allowNull: false
    });
  }
};