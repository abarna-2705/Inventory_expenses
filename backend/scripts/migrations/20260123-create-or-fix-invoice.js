'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable FK checks for SQLite
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    // Check if Invoice table exists
    const tables = await queryInterface.showAllTables();
    const hasInvoice = tables.includes('Invoice');

    if (hasInvoice) {
      // Rename existing table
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
        type: Sequelize.TEXT,
        allowNull: false,
        unique: true,
      },

      file_name: {
        type: Sequelize.TEXT,
        allowNull: false,
      },

      file_type: {
        type: Sequelize.TEXT,
        allowNull: false,
      },

      file_size: {
        type: Sequelize.INTEGER,
      },

      file_path: {
        type: Sequelize.TEXT,
      },

      approved_by: {
        type: Sequelize.INTEGER,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      description: {
        type: Sequelize.TEXT,
      },

      related_purchase_request: {
        type: Sequelize.INTEGER,
        references: {
          model: 'purchase_requests',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      related_purchase_order: {
        type: Sequelize.INTEGER,
        references: {
          model: 'purchase_orders',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      status: {
        type: Sequelize.TEXT,
        allowNull: false,
        defaultValue: 'PENDING',
      },

      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },

      updated_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },

      approved_at: {
        type: Sequelize.DATEONLY,
      },
    });

    // Add CHECK constraint (SQLite needs raw query)
    await queryInterface.sequelize.query(`
      CREATE TRIGGER IF NOT EXISTS invoice_status_check
      BEFORE INSERT ON Invoice
      FOR EACH ROW
      WHEN NEW.status NOT IN ('PENDING', 'APPROVED', 'PROCESSED', 'ARCHIVED')
      BEGIN
        SELECT RAISE(ABORT, 'Invalid invoice status');
      END;
    `);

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
          description,
          related_purchase_request,
          related_purchase_order,
          status,
          created_at,
          updated_at,
          approved_at
        )
        SELECT
          id,
          invoice_number,
          file_name,
          file_type,
          file_size,
          file_path,
          approved_by,
          description,
          related_purchase_request,
          related_purchase_order,
          COALESCE(status, 'PENDING'),
          created_at,
          updated_at,
          approved_at
        FROM Invoice
      `);

      await queryInterface.dropTable('Invoice');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    await queryInterface.dropTable('Invoice');

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
