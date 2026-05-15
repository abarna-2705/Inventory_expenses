const { Sequelize } = require('sequelize');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// Support MySQL by default, SQLite only if explicitly requested
const USE_SQLITE = process.env.DB_USE_SQLITE === 'true';
let sequelize;
if (USE_SQLITE) {
  const storagePath = process.env.SQLITE_STORAGE || path.join(__dirname, '../dev.sqlite');
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: storagePath,
    logging: false
  });
} else {
  sequelize = new Sequelize(
    process.env.DB_NAME || 'inventory_management',
    process.env.DB_USER || 'root',
    process.env.DB_PASSWORD || '',
    {
      host: process.env.DB_HOST || 'localhost',
      dialect: 'mysql',
      // Dynamic support for Windows Named Pipes or sockets
      dialectOptions: process.env.DB_SOCKET_PATH ? {
        socketPath: process.env.DB_SOCKET_PATH
      } : {},
      logging: false
    }
  );
}

async function runMigrations() {
  try {
    console.log('🔄 Connecting to database...');
    await sequelize.authenticate();
    console.log('✅ Database connection established');

    const migrationsDir = path.join(__dirname, '../migrations');
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.js'))
      .sort();

    console.log(`\n📋 Found ${migrationFiles.length} migration files\n`);

    for (const file of migrationFiles) {
      console.log(`▶️  Running migration: ${file}`);
      const migration = require(path.join(migrationsDir, file));
      
      try {
        await migration.up(sequelize.getQueryInterface(), Sequelize);
        console.log(`✅ Migration completed: ${file}\n`);
      } catch (error) {
        console.error(`❌ Migration failed: ${file}`);
        console.error(`Error: ${error.message}\n`);
        // Continue with other migrations
      }
    }

    console.log('🎉 All migrations processed');
    process.exit(0);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
}

runMigrations();
