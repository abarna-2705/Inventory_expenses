'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_orders', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      po_number: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      supplier_id: { type: Sequelize.INTEGER, allowNull: true },
      rfq_id: { type: Sequelize.INTEGER, allowNull: true },
      pr_id: { type: Sequelize.INTEGER, allowNull: true },
      status: { 
        type: Sequelize.ENUM('DRAFT','PENDING','ORDERED','PARTIALLY_RECEIVED','RECEIVED','CLOSED','CANCELLED'),
        defaultValue: 'DRAFT'
      },
      order_date: { type: Sequelize.DATEONLY },
      order_name: { type: Sequelize.STRING(200) },
      expected_delivery_date: { type: Sequelize.DATEONLY },
      actual_delivery_date: { type: Sequelize.DATEONLY },
      total_amount: { type: Sequelize.DECIMAL(15,2), defaultValue: 0 },
      tax_amount: { type: Sequelize.DECIMAL(15,2), defaultValue: 0 },
      discount_amount: { type: Sequelize.DECIMAL(15,2), defaultValue: 0 },
      net_amount: { type: Sequelize.DECIMAL(15,2), defaultValue: 0 },
      payment_terms: { type: Sequelize.STRING(200) },
      delivery_address: { type: Sequelize.TEXT },
      special_instructions: { type: Sequelize.TEXT },
      pdfPath: { type: Sequelize.STRING, allowNull: true },
      created_by: { type: Sequelize.INTEGER, allowNull: true },
      approved_by: { type: Sequelize.INTEGER, allowNull: true },
      approved_at: { type: Sequelize.DATE },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });

    // Add foreign key constraints explicitly
    await queryInterface.addConstraint('purchase_orders', {
      fields: ['supplier_id'],
      type: 'foreign key',
      name: 'fk_purchase_orders_supplier',
      references: { table: 'suppliers', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });

    await queryInterface.addConstraint('purchase_orders', {
      fields: ['rfq_id'],
      type: 'foreign key',
      name: 'fk_purchase_orders_rfq',
      references: { table: 'rfq_requests', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });

    await queryInterface.addConstraint('purchase_orders', {
      fields: ['pr_id'],
      type: 'foreign key',
      name: 'fk_purchase_orders_pr',
      references: { table: 'purchase_requests', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });

    await queryInterface.addConstraint('purchase_orders', {
      fields: ['created_by'],
      type: 'foreign key',
      name: 'fk_purchase_orders_created_by',
      references: { table: 'users', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });

    await queryInterface.addConstraint('purchase_orders', {
      fields: ['approved_by'],
      type: 'foreign key',
      name: 'fk_purchase_orders_approved_by',
      references: { table: 'users', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_orders');
  }
};
