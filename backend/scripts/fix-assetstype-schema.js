const { sequelize } = require('../src/config/database');

async function fix() {
    try {
        // Check current columns
        const [cols] = await sequelize.query('PRAGMA table_info(assetsType)');
        const colNames = cols.map(c => c.name);
        console.log('Current columns:', colNames);

        if (!colNames.includes('category_id')) {
            console.log('Adding category_id column...');
            await sequelize.query('ALTER TABLE assetsType ADD COLUMN category_id INTEGER REFERENCES categories(id)');
            console.log('category_id added successfully.');
        } else {
            console.log('category_id already exists.');
        }

        process.exit(0);
    } catch (e) {
        console.error('Error:', e.message);
        process.exit(1);
    }
}

fix();
