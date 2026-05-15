'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('supplier_catalog', 'category', {
      type: Sequelize.STRING(200),
      allowNull: true,
      after: 'product_name',
    });
    await queryInterface.addColumn('supplier_catalog', 'mrp_price', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: null,
      after: 'price',
    });
    await queryInterface.addColumn('supplier_catalog', 'offer_price', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: null,
      after: 'mrp_price',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('supplier_catalog', 'category');
    await queryInterface.removeColumn('supplier_catalog', 'mrp_price');
    await queryInterface.removeColumn('supplier_catalog', 'offer_price');
  },
};
