const { Asset } = require('./models');
const sequelize = require('./models').sequelize;

async function clearAssets() {
  try {
    await sequelize.sync();
    const count = await Asset.count();
    console.log(`Found ${count} assets in database`);
    
    await Asset.destroy({ where: {}, truncate: true });
    console.log('✅ All assets have been cleared successfully');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error clearing assets:', error.message);
    process.exit(1);
  }
}

clearAssets();
