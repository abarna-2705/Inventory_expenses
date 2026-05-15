'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // SQLite doesn't support ALTER COLUMN directly — recreate column as nullable via raw SQL
    await queryInterface.sequelize.query(`
      CREATE TABLE supplier_catalog_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplier_id INTEGER NOT NULL,
        product_name VARCHAR(300) NOT NULL,
        category VARCHAR(200),
        description TEXT,
        sku VARCHAR(200),
        price DECIMAL(12,2) DEFAULT NULL,
        mrp_price DECIMAL(12,2),
        offer_price DECIMAL(12,2),
        unit VARCHAR(50),
        min_order_qty INTEGER DEFAULT 1,
        images TEXT,
        is_available TINYINT(1) DEFAULT 1,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
      );
    `);
    await queryInterface.sequelize.query(`
      INSERT INTO supplier_catalog_new SELECT * FROM supplier_catalog;
    `);
    await queryInterface.sequelize.query(`DROP TABLE supplier_catalog;`);
    await queryInterface.sequelize.query(`ALTER TABLE supplier_catalog_new RENAME TO supplier_catalog;`);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      UPDATE supplier_catalog SET price = 0 WHERE price IS NULL;
    `);
  }
};
