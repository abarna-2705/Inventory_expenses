const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.DB_USE_SQLITE = 'true';
process.env.SQLITE_STORAGE = path.join(__dirname, 'inventory.analytics.sqlite');
process.env.DEMO_MODE = 'false';
process.env.RATE_LIMIT_WINDOW_MS = '60000';
process.env.RATE_LIMIT_MAX_REQUESTS = '1000';

const request = require('supertest');
const { app, prepareApp } = require('../src/app');
const { sequelize } = require('../src/config/database');
const User = require('../src/models/User');
const { Category, Unit, Item, StockMovement } = require('../src/models/Inventory');

const loginAndGetToken = async (username, password) => {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ username, password })
    .expect(200);

  return response.body.data.token;
};

describe('Inventory analytics API', () => {
  let adminToken;
  let adminUser;
  let electronicsCategory;
  let safetyCategory;
  let unit;
  const sqlitePath = process.env.SQLITE_STORAGE;

  beforeAll(async () => {
    if (fs.existsSync(sqlitePath)) {
      fs.unlinkSync(sqlitePath);
    }
    await prepareApp();
  });

  beforeEach(async () => {
    await StockMovement.destroy({ truncate: true, restartIdentity: true, cascade: true });
    await Item.destroy({ truncate: true, restartIdentity: true, cascade: true });
    await Category.destroy({ truncate: true, restartIdentity: true, cascade: true });
    await Unit.destroy({ truncate: true, restartIdentity: true, cascade: true });
    await User.destroy({ truncate: true, restartIdentity: true, cascade: true });

    adminUser = await User.create({
      username: 'inventoryadmin',
      email: 'inventory.admin@example.com',
      passwordHash: 'Admin123!',
      firstName: 'Inventory',
      lastName: 'Admin',
      role: 'admin',
      department: 'Operations',
      isActive: true,
      approvalStatus: 'approved'
    });

    electronicsCategory = await Category.create({
      name: 'Electronics',
      description: 'Electronic components'
    });

    safetyCategory = await Category.create({
      name: 'Safety',
      description: 'Safety equipment'
    });

    unit = await Unit.create({
      name: 'Pieces',
      abbreviation: 'pc'
    });

    await Item.create({
      itemCode: 'ELEC-001',
      name: 'Industrial Sensor',
      categoryId: electronicsCategory.id,
      unitId: unit.id,
      currentStock: 120,
      unitPrice: 100,
      minimumStock: 20,
      reorderLevel: 30,
      maximumStock: 250,
      location: 'Warehouse A',
      isActive: true,
      createdBy: adminUser.id
    });

    const lowStockItem = await Item.create({
      itemCode: 'ELEC-LOW',
      name: 'Control Relay',
      categoryId: electronicsCategory.id,
      unitId: unit.id,
      currentStock: 8,
      unitPrice: 40,
      minimumStock: 10,
      reorderLevel: 20,
      maximumStock: 150,
      location: 'Warehouse B',
      isActive: true,
      createdBy: adminUser.id
    });

    const overstockItem = await Item.create({
      itemCode: 'SAFE-001',
      name: 'Safety Harness',
      categoryId: safetyCategory.id,
      unitId: unit.id,
      currentStock: 50,
      unitPrice: 30,
      minimumStock: 10,
      reorderLevel: 15,
      maximumStock: 40,
      location: 'Warehouse A',
      isActive: true,
      createdBy: adminUser.id
    });

    await Item.create({
      itemCode: 'GEN-001',
      name: 'Universal Clamp',
      unitId: unit.id,
      currentStock: 25,
      unitPrice: 70,
      minimumStock: 5,
      reorderLevel: 8,
      maximumStock: 60,
      location: 'Offsite Storage',
      isActive: true,
      createdBy: adminUser.id
    });

    const now = new Date();
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);

    const createMovement = async (itemId, movementType, quantity, movementDate) => {
      await StockMovement.create({
        itemId,
        movementType,
        quantity,
        unitPrice: 50,
        referenceType: 'ISSUE',
        referenceId: null,
        performedBy: adminUser.id,
        createdAt: movementDate
      });
    };

    await createMovement(lowStockItem.id, 'OUT', 6, now);
    await createMovement(lowStockItem.id, 'OUT', 4, previousMonth);
    await createMovement(overstockItem.id, 'IN', 15, now);
    await createMovement(overstockItem.id, 'OUT', 5, previousMonth);

  adminToken = await loginAndGetToken('inventoryadmin', 'Admin123!');
  });

  afterAll(async () => {
    await sequelize.close();
    if (fs.existsSync(sqlitePath)) {
      fs.unlinkSync(sqlitePath);
    }
  });

  test('returns aggregated analytics data for inventory', async () => {
    const response = await request(app)
      .get('/api/inventory/analytics')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);

    const { overview, categoryBreakdown, locationBreakdown, movement, financials } = response.body.data;

    expect(overview.totalSkus).toBe(4);
    expect(overview.totalUnits).toBe(203);
    expect(Math.round(overview.totalValue)).toBe(15570);
    expect(overview.lowStock).toBe(1);
    expect(overview.overstock).toBe(1);

    const electronicsStat = categoryBreakdown.find((cat) => cat.name === 'Electronics');
    expect(electronicsStat).toBeDefined();
    expect(electronicsStat.itemCount).toBe(2);

    const locationNames = locationBreakdown.map((loc) => loc.location);
    expect(locationNames).toEqual(expect.arrayContaining(['Warehouse A', 'Warehouse B', 'Offsite Storage']));

    expect(Array.isArray(movement.trends)).toBe(true);
    expect(movement.trends.length).toBe(6);
    const currentMonthKey = new Date().toISOString().slice(0, 7);
    const currentMonthTrend = movement.trends.find((trend) => trend.month === currentMonthKey);
    expect(currentMonthTrend).toBeDefined();
    expect(currentMonthTrend.outbound).toBeGreaterThanOrEqual(6);

    expect(financials.topItemsByValue.length).toBeGreaterThan(0);
    expect(financials.criticalStock.length).toBeGreaterThan(0);
    const [topItem] = financials.topItemsByValue;
    expect(topItem.name).toBe('Industrial Sensor');
  });
});
