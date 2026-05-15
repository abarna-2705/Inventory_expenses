'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // SQLite doesn't support ALTER COLUMN directly, so we need to recreate the table
    await queryInterface.sequelize.query(`
      CREATE TABLE purchase_requests_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pr_number VARCHAR(50) NOT NULL UNIQUE,
        department VARCHAR(100) NOT NULL,
        requested_by INTEGER NOT NULL REFERENCES users (id) ON DELETE NO ACTION ON UPDATE CASCADE,
        priority TEXT DEFAULT 'MEDIUM',
        status TEXT DEFAULT 'DRAFT',
        total_amount DECIMAL(15,2) DEFAULT 0,
        justification TEXT,
        required_date DATE,
        approved_by INTEGER REFERENCES users (id),
        approved_at DATETIME,
        rejection_reason TEXT,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        quote_price DECIMAL(15, 2),
        quote_document TEXT,
        quote_uploaded_by INTEGER,
        quote_uploaded_at DATETIME
      );
    `);

    // Copy data
    await queryInterface.sequelize.query(`
      INSERT INTO purchase_requests_new 
      SELECT * FROM purchase_requests;
    `);

    // Drop old table
    await queryInterface.sequelize.query(`DROP TABLE purchase_requests;`);

    // Rename new table
    await queryInterface.sequelize.query(`ALTER TABLE purchase_requests_new RENAME TO purchase_requests;`);
  },

  async down(queryInterface, Sequelize) {
    // Revert back to VARCHAR(255)
    await queryInterface.sequelize.query(`
      CREATE TABLE purchase_requests_old (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pr_number VARCHAR(50) NOT NULL UNIQUE,
        department VARCHAR(100) NOT NULL,
        requested_by INTEGER NOT NULL REFERENCES users (id) ON DELETE NO ACTION ON UPDATE CASCADE,
        priority TEXT DEFAULT 'MEDIUM',
        status TEXT DEFAULT 'DRAFT',
        total_amount DECIMAL(15,2) DEFAULT 0,
        justification TEXT,
        required_date DATE,
        approved_by INTEGER REFERENCES users (id),
        approved_at DATETIME,
        rejection_reason TEXT,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        quote_price DECIMAL(15, 2),
        quote_document VARCHAR(255),
        quote_uploaded_by INTEGER,
        quote_uploaded_at DATETIME
      );
    `);

    await queryInterface.sequelize.query(`
      INSERT INTO purchase_requests_old 
      SELECT * FROM purchase_requests;
    `);

    await queryInterface.sequelize.query(`DROP TABLE purchase_requests;`);
    await queryInterface.sequelize.query(`ALTER TABLE purchase_requests_old RENAME TO purchase_requests;`);
  }
};
