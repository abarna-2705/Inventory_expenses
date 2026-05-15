'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // SQLite safety
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasAssets = tables.includes('assets');

    // Rename old table if exists
    if (hasAssets) {
      await queryInterface.renameTable('assets', 'assets_old');
    }

    // Create fresh assets table
    await queryInterface.createTable('assets', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      assets_type: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },

      category: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      assets_code: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      assets_name: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      model: {
        type: Sequelize.STRING(200),
        allowNull: true,
      },

      assets_document: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },

      brand: {
        type: Sequelize.STRING(200),
        allowNull: true,
      },

      status: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      assigned_by: {
        type: Sequelize.STRING(200),
        allowNull: true,
      },

      assigned_to: {
        type: Sequelize.STRING(200),
        allowNull: true,
      },

      state: {
        type: Sequelize.STRING(200),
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

      purchase_date: {
        type: Sequelize.DATE,
        allowNull: false,
      },

      purchase_cost: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      vendor_supplier: {
        type: Sequelize.STRING(200),
        allowNull: true,
      },

      warranty_details: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },

      warranty_start_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      warranty_end_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      daysDifference: {
        type: Sequelize.STRING(200),
        allowNull: true,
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
    if (hasAssets) {
      await queryInterface.sequelize.query(`
        INSERT INTO assets (
          id,
          assets_type,
          category,
          assets_code,
          assets_name,
          model,
          assets_document,
          brand,
          status,
          assigned_by,
          assigned_to,
          state,
          division,
          station_name,
          station_code,
          purchase_date,
          purchase_cost,
          vendor_supplier,
          warranty_details,
          warranty_start_date,
          warranty_end_date,
          daysDifference,
          created_by,
          created_at,
          updated_at
        )
        SELECT
          id,
          assets_type,
          category,
          assets_code,
          assets_name,
          model,
          assets_document,
          brand,
          status,
          assigned_by,
          assigned_to,
          state,
          division,
          station_name,
          station_code,
          purchase_date,
          purchase_cost,
          vendor_supplier,
          warranty_details,
          warranty_start_date,
          warranty_end_date,
          daysDifference,
          created_by,
          created_at,
          updated_at
        FROM assets_old
      `);

      await queryInterface.dropTable('assets_old');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('assets');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
