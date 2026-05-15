const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { sequelize } = require('../src/config/database');

(async () => {
  try {
    await sequelize.query(`CREATE TABLE supplier_catalog_new (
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
    )`);
    await sequelize.query('INSERT INTO supplier_catalog_new SELECT * FROM supplier_catalog');
    await sequelize.query('DROP TABLE supplier_catalog');
    await sequelize.query('ALTER TABLE supplier_catalog_new RENAME TO supplier_catalog');
    console.log('Done - price column is now nullable');
    await sequelize.close();
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
})();
