'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable foreign keys for SQLite safety
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasTable =
      tables.includes('invoice_approvals') ||
      tables.includes('Invoice_Approvals');

    if (hasTable) {
      const oldName = tables.includes('invoice_approvals')
        ? 'invoice_approvals'
        : 'Invoice_Approvals';
      await queryInterface.renameTable(oldName, 'invoice_approvals_old');
    }

    // Create invoice_approvals table
    await queryInterface.createTable('invoice_approvals', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      invoice_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Invoice',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      approver_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      status: {
        type: Sequelize.ENUM('PENDING', 'APPROVED', 'REJECTED'),
        allowNull: false,
        defaultValue: 'PENDING',
      },

      remark: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      decided_at: {
        type: Sequelize.DATE,
        allowNull: true,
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
        INSERT INTO invoice_approvals (
          id,
          invoice_id,
          approver_id,
          status,
          remark,
          decided_at,
          created_at,
          updated_at
        )
        SELECT
          id,
          invoice_id,
          approver_id,
          status,
          remark,
          decided_at,
          created_at,
          updated_at
        FROM invoice_approvals_old
      `);

      await queryInterface.dropTable('invoice_approvals_old');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('invoice_approvals');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
