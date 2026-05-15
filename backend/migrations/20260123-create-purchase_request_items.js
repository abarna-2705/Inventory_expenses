'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_request_items', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      pr_id: {
        type: Sequelize.INTEGER, allowNull: false,
        references: { model: 'purchase_requests', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'CASCADE'
      },
      item_id: {
        type: Sequelize.INTEGER,
        references: { model: 'items', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'SET NULL'
      },
      item_description: { type: Sequelize.STRING(500), allowNull: false },
      quantity: { type: Sequelize.DECIMAL(10,2), allowNull: false },
      unit_price: { type: Sequelize.DECIMAL(10,2) },
      gst_rate: { type: Sequelize.DECIMAL(10,2) },
      total_price: { type: Sequelize.DECIMAL(15,2) },
      remarks: { type: Sequelize.TEXT },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      // updatedAt is false in model, so no updated_at
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_request_items');
  }
};
