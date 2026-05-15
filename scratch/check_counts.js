const { sequelize } = require('../backend/src/config/database');
const Asset = require('../backend/src/models/Assets');
const HOAssets = require('../backend/src/models/HOAssets');

async function checkCounts() {
  try {
    const assetCount = await Asset.count();
    const hoCount = await HOAssets.count();
    console.log(`Station Assets Count: ${assetCount}`);
    console.log(`Employee Assets Count: ${hoCount}`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkCounts();
