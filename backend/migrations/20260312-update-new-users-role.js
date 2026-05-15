'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    if (queryInterface.sequelize.options.dialect === 'mysql') {
       await queryInterface.sequelize.query(`
         ALTER TABLE new_users 
         MODIFY COLUMN role ENUM('CEO','ADMIN','MANAGER','STAFF','FINANCE','FINANCE_HEAD') NOT NULL;
       `);
    }
  },

  async down(queryInterface, Sequelize) {
    if (queryInterface.sequelize.options.dialect === 'mysql') {
       await queryInterface.sequelize.query(`
         ALTER TABLE new_users 
         MODIFY COLUMN role ENUM('CEO','ADMIN','MANAGER','STAFF') NOT NULL;
       `);
    }
  }
};
