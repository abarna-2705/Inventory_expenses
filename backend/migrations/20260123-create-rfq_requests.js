'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('rfq_requests', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      rfq_number: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      pr_id: { type: Sequelize.INTEGER, references: { model: 'purchase_requests', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' },
      title: { type: Sequelize.STRING(200) },
      description: { type: Sequelize.TEXT },
      status: { type: Sequelize.ENUM('DRAFT','SENT','RESPONSES_RECEIVED','EVALUATED','CLOSED'), defaultValue: 'DRAFT' },
      quote_deadline: { type: Sequelize.DATEONLY },
      terms_conditions: { type: Sequelize.TEXT },
      created_by: { type: Sequelize.INTEGER, references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('rfq_requests');
  }
};
