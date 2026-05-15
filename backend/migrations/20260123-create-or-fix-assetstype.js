'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // SQLite FK safety
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasAssetsType =
      tables.includes('assetsType') || tables.includes('assetstype');

    // Rename old table if exists
    if (hasAssetsType) {
      const oldName = tables.includes('assetsType')
        ? 'assetsType'
        : 'assetstype';

      await queryInterface.renameTable(oldName, 'assetsType_old');
    }

    // Create new assetsType table
    await queryInterface.createTable('assetsType', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      assets_type: {
        type: Sequelize.STRING(100),
        allowNull: false,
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

    // Copy data from old table
    if (hasAssetsType) {
      await queryInterface.sequelize.query(`
        INSERT INTO assetsType (
          id,
          assets_type,
          created_by,
          created_at,
          updated_at
        )
        SELECT
          id,
          assets_type,
          created_by,
          created_at,
          updated_at
        FROM assetsType_old
      `);

      await queryInterface.dropTable('assetsType_old');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('assetsType');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
