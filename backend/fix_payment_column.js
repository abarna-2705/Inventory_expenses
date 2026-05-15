const { sequelize } = require('./src/config/database');

async function fixPaymentTerms() {
    try {
        await sequelize.authenticate();
        console.log('Connected to database.');

        // Alter table column to TEXT to handle JSON strings properly
        await sequelize.query('ALTER TABLE Suppliers MODIFY COLUMN payment_terms TEXT');
        console.log('Successfully changed payment_terms to TEXT.');

        process.exit(0);
    } catch (error) {
        console.error('Error fixing column:', error);
        process.exit(1);
    }
}

fixPaymentTerms();
