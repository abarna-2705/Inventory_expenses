const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { sequelize } = require('../src/config/database');

const DIALECT_PRAGMA = new Set(['sqlite', 'sqlite3']);

async function ensureColumns() {
  const dialect = sequelize.getDialect();

  let existing = [];

  if (DIALECT_PRAGMA.has(dialect)) {
    const [columns] = await sequelize.query("PRAGMA table_info('suppliers')");
    existing = columns.map((c) => c.name.toLowerCase());
  } else {
    const schema = sequelize.config.database || null;
    const [columns] = await sequelize.query(
      'SELECT column_name FROM information_schema.columns WHERE table_name = :table AND (:schema IS NULL OR table_schema = :schema)',
      {
        replacements: { table: 'suppliers', schema },
      }
    );
    existing = columns.map((c) => (c.column_name || c.COLUMN_NAME).toLowerCase());
  }

  const queries = [];

  if (!existing.includes('category')) {
    const categoryColumn = DIALECT_PRAGMA.has(dialect)
      ? "ALTER TABLE suppliers ADD COLUMN category TEXT DEFAULT ''"
      : 'ALTER TABLE `suppliers` ADD COLUMN `category` VARCHAR(100) DEFAULT NULL';
    queries.push(categoryColumn);
  }

  if (!existing.includes('department')) {
    const departmentColumn = DIALECT_PRAGMA.has(dialect)
      ? "ALTER TABLE suppliers ADD COLUMN department TEXT DEFAULT ''"
      : 'ALTER TABLE `suppliers` ADD COLUMN `department` VARCHAR(100) DEFAULT NULL';
    queries.push(departmentColumn);
  }

  if (!existing.includes('location')) {
    const locationColumn = DIALECT_PRAGMA.has(dialect)
      ? "ALTER TABLE suppliers ADD COLUMN location TEXT DEFAULT ''"
      : 'ALTER TABLE `suppliers` ADD COLUMN `location` VARCHAR(150) DEFAULT NULL';
    queries.push(locationColumn);
  }

  if (queries.length === 0) {
    console.log('No schema changes required.');
    process.exit(0);
  }

  for (const q of queries) {
    console.log('Executing:', q);
    await sequelize.query(q);
  }

  console.log('Schema update complete.');
  process.exit(0);
}

ensureColumns().catch((err) => {
  console.error('Failed to update schema:', err);
  process.exit(1);
});
