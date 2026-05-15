const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { sequelize } = require('../src/config/database');

async function migrate() {
  try {
    await sequelize.authenticate();
    console.log('Connected.');

    await sequelize.query('PRAGMA foreign_keys = OFF');

    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS suppliers_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(200) NOT NULL,
        owner_name VARCHAR(500) NOT NULL,
        category TEXT,
        department INTEGER,
        password VARCHAR(255) NOT NULL,
        profile_image VARCHAR(500),
        contact_person VARCHAR(100),
        alternate_contact_person VARCHAR(100),
        email VARCHAR(100),
        phone VARCHAR(20) NOT NULL,
        temporary_phone VARCHAR(20),
        location VARCHAR(150),
        address TEXT,
        city VARCHAR(100),
        state VARCHAR(100),
        pincode VARCHAR(10),
        country VARCHAR(100) DEFAULT 'India',
        gst_number VARCHAR(20),
        pan_number VARCHAR(15),
        payment_terms VARCHAR(100) DEFAULT '30 days',
        credit_limit DECIMAL(15,2) DEFAULT 0,
        rating DECIMAL(3,2) DEFAULT 0,
        is_active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        approved_at DATETIME,
        rejected_at DATETIME
      )
    `);

    await sequelize.query(`
      INSERT INTO suppliers_new
        (id, name, owner_name, category, department, password, profile_image,
         contact_person, alternate_contact_person, email, phone, temporary_phone,
         location, address, city, state, pincode, country, gst_number, pan_number,
         payment_terms, credit_limit, rating, is_active, created_at, updated_at,
         approved_at, rejected_at)
      SELECT
        id, name, owner_name, category, department, password, profile_image,
        contact_person, alternate_contact_person, email, phone, temporary_phone,
        location, address, city, state, pincode, country, gst_number, pan_number,
        payment_terms, credit_limit, rating, is_active, created_at, updated_at,
        approved_at, rejected_at
      FROM suppliers
    `);
    console.log('Copied data.');

    await sequelize.query('DROP TABLE suppliers');
    await sequelize.query('ALTER TABLE suppliers_new RENAME TO suppliers');
    console.log('Replaced table — no FK constraints.');

    await sequelize.query('PRAGMA foreign_keys = ON');
    await sequelize.close();
    console.log('Done.');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
}

migrate();
