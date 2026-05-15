'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable foreign keys for SQLite safety
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasTable =
      tables.includes('locations') || tables.includes('Locations');

    if (hasTable) {
      const oldName = tables.includes('locations') ? 'locations' : 'Locations';
      await queryInterface.renameTable(oldName, 'locations_old');
    }

    // Create locations table
    await queryInterface.createTable('locations', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      state: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },

      division: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      station_name: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      station_code: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },

      created_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },

      updated_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Copy old data if table exists
    if (hasTable) {
      await queryInterface.sequelize.query(`
        INSERT INTO locations (
          id,
          state,
          division,
          station_name,
          station_code,
          is_active,
          created_by,
          created_at,
          updated_at
        )
        SELECT
          id,
          state,
          division,
          station_name,
          station_code,
          is_active,
          created_by,
          created_at,
          updated_at
        FROM locations_old
      `);

      await queryInterface.dropTable('locations_old');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('locations');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
