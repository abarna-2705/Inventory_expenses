'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Disable foreign keys temporarily (SQLite safety)
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');

    const tables = await queryInterface.showAllTables();
    const hasTable = tables.includes('payments') || tables.includes('Payments');

    if (hasTable) {
      const oldName = tables.includes('payments') ? 'payments' : 'Payments';
      await queryInterface.renameTable(oldName, 'payments_old');
    }

    // Create payments table
    await queryInterface.createTable('payments', {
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

      supplier_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'suppliers',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      payment_gateway: {
        type: Sequelize.ENUM('razorpay', 'stripe', 'paypal', 'bank_transfer', 'cheque', 'cash'),
        allowNull: false,
        defaultValue: 'razorpay',
      },

      amount: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: false,
      },

      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: 'INR',
      },

      payment_status: {
        type: Sequelize.ENUM('pending', 'processing', 'completed', 'failed', 'refunded', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending',
      },

      transaction_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },

      gateway_order_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },

      gateway_payment_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },

      gateway_signature: {
        type: Sequelize.STRING(512),
        allowNull: true,
      },

      payment_method: {
        type: Sequelize.STRING(50),
        allowNull: true,
        comment: 'card, netbanking, upi, wallet, etc.',
      },

      payment_details: {
        type: Sequelize.JSON,
        allowNull: true,
        comment: 'Additional gateway-specific details',
      },

      paid_by: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },

      paid_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      due_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      notes: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      refund_amount: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: true,
        defaultValue: 0,
      },

      refunded_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },

      error_message: {
        type: Sequelize.TEXT,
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
        INSERT INTO payments (
          id,
          invoice_id,
          supplier_id,
          payment_gateway,
          amount,
          currency,
          payment_status,
          transaction_id,
          gateway_order_id,
          gateway_payment_id,
          gateway_signature,
          payment_method,
          payment_details,
          paid_by,
          paid_at,
          description,
          due_date,
          notes,
          refund_amount,
          refunded_at,
          error_message,
          created_at,
          updated_at
        )
        SELECT
          id,
          invoice_id,
          supplier_id,
          payment_gateway,
          amount,
          currency,
          payment_status,
          transaction_id,
          gateway_order_id,
          gateway_payment_id,
          gateway_signature,
          payment_method,
          payment_details,
          paid_by,
          paid_at,
          description,
          due_date,
          notes,
          refund_amount,
          refunded_at,
          error_message,
          created_at,
          updated_at
        FROM payments_old
      `);

      await queryInterface.dropTable('payments_old');
    }

    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('PRAGMA foreign_keys = OFF');
    await queryInterface.dropTable('payments');
    await queryInterface.sequelize.query('PRAGMA foreign_keys = ON');
  },
};
