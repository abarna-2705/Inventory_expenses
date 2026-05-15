const path = require('path');
const { sequelize } = require('../backend/src/config/database');
const Asset = require('../backend/src/models/Assets');
const HOAssets = require('../backend/src/models/HOAssets');

async function checkCodes() {
  try {
    const assetCodes = await Asset.findAll({ attributes: ['assets_code'], limit: 10, raw: true });
    const hoCodes = await HOAssets.findAll({ attributes: ['assets_code'], limit: 10, raw: true });
    console.log('--- Station Assets Codes ---');
    console.log(assetCodes.map(a => a.assets_code));
    console.log('--- Employee Assets Codes ---');
    console.log(hoCodes.map(a => a.assets_code));
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkCodes();
