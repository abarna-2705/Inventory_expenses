'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_items', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      po_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          table: 'purchase_orders',
          field: 'id'
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      item_id: {
        type: Sequelize.INTEGER,
        references: {
          table: 'items',
          field: 'id'
        }
      },
      item_description: Sequelize.STRING(500),
      quantity: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false
      },
      received_quantity: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: 0
      },
      unit_price: Sequelize.DECIMAL(10, 2),
      gst_rate: Sequelize.DECIMAL(10, 2),
      total_price: Sequelize.DECIMAL(15, 2),
      tax_rate: {
        type: Sequelize.DECIMAL(5, 2),
        defaultValue: 0
      },
      discount_rate: {
        type: Sequelize.DECIMAL(5, 2),
        defaultValue: 0
      },
      remarks: Sequelize.TEXT,
      created_at: Sequelize.DATE
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_order_items');
  }
};
