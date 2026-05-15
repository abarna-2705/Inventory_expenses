'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('locations', 'station_code', {
      type: Sequelize.STRING(200),
      allowNull: false
    });
  },
  down: async (queryInterface) => {
    await queryInterface.removeColumn('locations', 'station_code');
  }
};

