"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await Promise.all([
      queryInterface.addColumn('purchase_order_items', 'amount', { type: Sequelize.DECIMAL(15, 2) }),
      queryInterface.addColumn('purchase_order_items', 'cgst_amount', { type: Sequelize.DECIMAL(15, 2), defaultValue: 0 }),
      queryInterface.addColumn('purchase_order_items', 'sgst_amount', { type: Sequelize.DECIMAL(15, 2), defaultValue: 0 }),
      queryInterface.addColumn('purchase_order_items', 'igst_amount', { type: Sequelize.DECIMAL(15, 2), defaultValue: 0 }),
      queryInterface.addColumn('purchase_order_items', 'discount_amount', { type: Sequelize.DECIMAL(15, 2), defaultValue: 0 }),
      queryInterface.addColumn('purchase_order_items', 'extra_charge_amount', { type: Sequelize.DECIMAL(15, 2), defaultValue: 0 }),
      queryInterface.addColumn('purchase_order_items', 'total_amount', { type: Sequelize.DECIMAL(15, 2) })
    ]);
  },

  async down(queryInterface) {
    await Promise.all([
      queryInterface.removeColumn('purchase_order_items', 'amount'),
      queryInterface.removeColumn('purchase_order_items', 'cgst_amount'),
      queryInterface.removeColumn('purchase_order_items', 'sgst_amount'),
      queryInterface.removeColumn('purchase_order_items', 'igst_amount'),
      queryInterface.removeColumn('purchase_order_items', 'discount_amount'),
      queryInterface.removeColumn('purchase_order_items', 'extra_charge_amount'),
      queryInterface.removeColumn('purchase_order_items', 'total_amount')
    ]);
  }
};
