const { sequelize } = require('d:/UpdatedInventory/backend/src/config/database');

async function alterTable() {
    try {
        await sequelize.query("ALTER TABLE suppliers ADD COLUMN is_po_supplier BOOLEAN DEFAULT FALSE;");
        console.log("Column added successfully");
    } catch (e) {
        if (e.message.includes('Duplicate column name')) {
            console.log("Column already exists");
        } else {
            console.error("Error altering table", e);
        }
    }
    process.exit(0);
}

alterTable();
