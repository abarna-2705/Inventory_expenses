const { Sequelize } = require('sequelize');
const db = new Sequelize({ dialect: 'sqlite', storage: './newdb.sqlite', logging: false });

// Fix: recreate ho_assets_details with correct FK (departments instead of departments_old)
const NEW_DDL = `CREATE TABLE ho_assets_details_fixed (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assets_type VARCHAR(100) NOT NULL,
    assigned_to INTEGER,
    department INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    location VARCHAR(200),
    assets_code VARCHAR(200) NOT NULL,
    model VARCHAR(200),
    mobile_number VARCHAR(200),
    sim_name VARCHAR(200),
    plan_type VARCHAR(500),
    plan_amount VARCHAR(500),
    validity_days VARCHAR(500),
    assets_document VARCHAR(255),
    billing_document VARCHAR(255),
    warranty_document VARCHAR(255),
    brand VARCHAR(200),
    status VARCHAR(200) NOT NULL,
    assigned_by VARCHAR(200),
    purchase_date DATETIME NOT NULL,
    purchased_by VARCHAR(200),
    purchase_cost VARCHAR(200) NOT NULL,
    vendor_supplier VARCHAR(200),
    warranty_details VARCHAR(200) NOT NULL,
    warranty_end_date DATETIME,
    warranty_start_date DATETIME,
    daysDifference VARCHAR(200),
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (assigned_to) REFERENCES new_users(id),
    FOREIGN KEY (department) REFERENCES departments(id),
    FOREIGN KEY (category_id) REFERENCES categories(id),
    FOREIGN KEY (created_by) REFERENCES new_users(id)
)`;

async function run() {
    console.log('Starting ho_assets_details FK fix...');
    await db.query('PRAGMA foreign_keys = OFF');

    // Count existing rows
    const [countRows] = await db.query('SELECT COUNT(*) as cnt FROM ho_assets_details');
    console.log('Existing rows to migrate:', countRows[0].cnt);

    // Create fixed table
    await db.query('DROP TABLE IF EXISTS ho_assets_details_fixed');
    await db.query(NEW_DDL);
    console.log('Created ho_assets_details_fixed');

    // Copy all data
    await db.query(`INSERT INTO ho_assets_details_fixed SELECT * FROM ho_assets_details`);
    console.log('Data copied');

    // Drop old, rename new
    await db.query('DROP TABLE ho_assets_details');
    await db.query('ALTER TABLE ho_assets_details_fixed RENAME TO ho_assets_details');
    console.log('Table renamed');

    await db.query('PRAGMA foreign_keys = ON');
    console.log('Done! FK fix applied successfully.');

    // Verify
    const [verify] = await db.query("SELECT sql FROM sqlite_master WHERE name='ho_assets_details'");
    const hasDeptOld = verify[0].sql.includes('departments_old');
    console.log('Still has departments_old?', hasDeptOld ? 'YES (FAIL)' : 'NO (OK)');

    process.exit(0);
}

run().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
