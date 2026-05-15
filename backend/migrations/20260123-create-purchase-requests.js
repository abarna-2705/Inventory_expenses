'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_requests', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      pr_number: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      department: { type: Sequelize.STRING(100), allowNull: false },
      requested_by: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      priority: {
        type: Sequelize.ENUM('LOW','MEDIUM','HIGH','URGENT'),
        defaultValue: 'MEDIUM'
      },
      status: {
        type: Sequelize.ENUM('DRAFT','SUBMITTED','APPROVED','REJECTED','CONVERTED','QUOTE_PENDING','QUOTE_SUBMITTED','QUOTE_APPROVED'),
        defaultValue: 'DRAFT'
      },
      total_amount: { type: Sequelize.DECIMAL(15,2), defaultValue: 0 },
      justification: { type: Sequelize.TEXT },
      required_date: { type: Sequelize.DATEONLY },
      approved_by: { 
        type: Sequelize.INTEGER, allowNull: true, 
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'SET NULL' 
      },
      approved_at: { type: Sequelize.DATE, allowNull: true },
      rejection_reason: { type: Sequelize.TEXT },
      quote_price: { type: Sequelize.DECIMAL(15,2), allowNull: true },
      quote_document: { type: Sequelize.STRING(255), allowNull: true },
      quote_uploaded_by: {
        type: Sequelize.INTEGER, allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'SET NULL'
      },
      quote_uploaded_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_requests');
  }
};
