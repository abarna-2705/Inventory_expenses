'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable foreign keys for SQLite safety
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasInvoice = tables.includes('Invoice');

    if (hasInvoice) {
      await queryInterface.renameTable('Invoice');
    }

    // Create new Invoice table
    await queryInterface.createTable('Invoice', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      invoice_number: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
        comment: 'Unique invoice identifier',
      },

      file_name: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Original file name',
      },

      file_type: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'File extension (pdf, jpg, png, etc.)',
      },

      file_size: {
        type: Sequelize.INTEGER,
        allowNull: true,
        comment: 'File size in bytes',
      },

      file_path: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Path to stored file',
      },

      approved_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      approved_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      description: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Invoice description or notes',
      },

      related_purchase_request: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'purchase_requests',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
        comment: 'Associated purchase request',
      },

      related_purchase_order: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'purchase_orders',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
        comment: 'Associated purchase order',
      },

      status: {
        type: Sequelize.ENUM('PENDING', 'APPROVED', 'PROCESSED', 'ARCHIVED'),
        defaultValue: 'PENDING',
        comment: 'Invoice status',
      },

      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        comment: 'Record creation timestamp',
      },

      updated_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        comment: 'Record update timestamp',
      },
    });

    // Copy data from old table if exists
    if (hasInvoice) {
      await queryInterface.sequelize.query(`
        INSERT INTO Invoice (
          id,
          invoice_number,
          file_name,
          file_type,
          file_size,
          file_path,
          approved_by,
          approved_at,
          description,
          related_purchase_request,
          related_purchase_order,
          status,
          created_at,
          updated_at
        )
        SELECT
          id,
          invoice_number,
          file_name,
          file_type,
          file_size,
          file_path,
          approved_by,
          approved_at,
          description,
          related_purchase_request,
          related_purchase_order,
          status,
          created_at,
          updated_at
        FROM Invoice
      `);

      await queryInterface.dropTable('Invoice');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('Invoice');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
