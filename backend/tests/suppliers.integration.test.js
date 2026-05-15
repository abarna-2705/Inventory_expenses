const fs = require('fs');
const path = require('path');

jest.setTimeout(30000);

process.env.NODE_ENV = 'test';
process.env.DB_USE_SQLITE = 'true';
process.env.SQLITE_STORAGE = path.join(__dirname, 'test.sqlite');
process.env.DEMO_MODE = 'false';
process.env.RATE_LIMIT_WINDOW_MS = '60000';
process.env.RATE_LIMIT_MAX_REQUESTS = '1000';

const request = require('supertest');
const { app, prepareApp } = require('../src/app');
const { sequelize } = require('../src/config/database');
const User = require('../src/models/User');
const Supplier = require('../src/models/Supplier');
const sqlitePath = process.env.SQLITE_STORAGE;

const loginAndGetToken = async (username, password) => {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ username, password })
    .expect(200);

  return response.body.data.token;
};

describe('Supplier API integration', () => {
  let adminToken;
  let viewerToken;
  let staffToken;

  beforeAll(async () => {
    if (fs.existsSync(sqlitePath)) {
      fs.unlinkSync(sqlitePath);
    }

    await prepareApp();

    await Supplier.destroy({ where: {}, truncate: true, restartIdentity: true, cascade: true });
    await User.destroy({ where: {}, truncate: true, restartIdentity: true, cascade: true });

    await User.create({
      username: 'admin',
      email: 'admin@company.com',
      passwordHash: 'admin123',
      firstName: 'System',
      lastName: 'Administrator',
      role: 'admin',
      department: 'Administration',
      isActive: true,
      approvalStatus: 'approved'
    });

    await User.create({
      username: 'viewer',
      email: 'viewer@company.com',
      passwordHash: 'viewer123',
      firstName: 'View',
      lastName: 'Only',
      role: 'viewer',
      department: 'Operations',
      isActive: true,
      approvalStatus: 'approved'
    });

    await User.create({
      username: 'staff',
      email: 'staff@company.com',
      passwordHash: 'staff123',
      firstName: 'Staff',
      lastName: 'Member',
      role: 'staff',
      department: 'Procurement',
      isActive: true,
      approvalStatus: 'approved'
    });

  adminToken = await loginAndGetToken('admin', 'admin123');
  viewerToken = await loginAndGetToken('viewer', 'viewer123');
  staffToken = await loginAndGetToken('staff', 'staff123');
  });

  beforeEach(async () => {
    await Supplier.destroy({ where: {}, truncate: true, restartIdentity: true, cascade: true });
  });

  afterAll(async () => {
    await sequelize.close();
    if (fs.existsSync(sqlitePath)) {
      fs.unlinkSync(sqlitePath);
    }
  });

  test('performs supplier CRUD lifecycle with new fields', async () => {
    const createPayload = {
      name: 'Alpha Supplies',
      category: 'IT Equipment',
      department: 'IT',
      contactPerson: 'Priya Singh',
      phone: '+919876543210',
      location: 'Bengaluru HQ',
      email: 'alpha.supplies@example.com',
      address: '123 MG Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
      country: 'India',
      gstNumber: '29ABCDE1234F1Z5',
      panNumber: 'ABCDE1234F',
      paymentTerms: '45 days',
      creditLimit: 250000
    };

    const createResponse = await request(app)
      .post('/api/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload)
      .expect(201);

    const createdSupplier = createResponse.body.data.supplier;
    expect(createdSupplier).toMatchObject({
      name: createPayload.name,
      category: createPayload.category,
      department: createPayload.department,
      location: createPayload.location
    });

    const listResponse = await request(app)
      .get('/api/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(listResponse.body.data.suppliers).toHaveLength(1);
    expect(listResponse.body.data.suppliers[0]).toMatchObject({
      name: createPayload.name,
      location: createPayload.location
    });

    const updatePayload = {
      department: 'Procurement',
      location: 'Bengaluru Tech Park',
      paymentTerms: '30 days',
      creditLimit: 300000
    };

    const updateResponse = await request(app)
      .put(`/api/suppliers/${createdSupplier.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(updatePayload)
      .expect(200);

    expect(updateResponse.body.data.supplier).toMatchObject({
      department: updatePayload.department,
      location: updatePayload.location,
      paymentTerms: updatePayload.paymentTerms,
      creditLimit: updatePayload.creditLimit
    });

    await request(app)
      .delete(`/api/suppliers/${createdSupplier.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const listAfterDelete = await request(app)
      .get('/api/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(listAfterDelete.body.data.suppliers).toHaveLength(0);
  });

  test('rejects supplier creation for viewer role', async () => {
    const payload = {
      name: 'Viewer Supplier',
      category: 'IT Equipment',
      department: 'IT',
      phone: '+911234567890',
      location: 'Viewer Location'
    };

    const response = await request(app)
      .post('/api/suppliers')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send(payload)
      .expect(403);

    expect(response.body).toMatchObject({
      success: false,
      message: 'staff role or higher required'
    });
  });

  test('returns validation errors for missing location and invalid GST', async () => {
    const payload = {
      name: 'Invalid Supplier',
      category: 'IT Equipment',
      department: 'IT',
      phone: '+911234567890',
      gstNumber: 'INVALIDGST'
    };

    const response = await request(app)
      .post('/api/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Validation errors occurred');
    const errorFields = response.body.errors.map((err) => err.field).sort();
    expect(errorFields).toEqual(['gstNumber', 'location']);
  });

  test('prevents supplier deletion by staff role', async () => {
    const supplier = await Supplier.create({
      name: 'Delete Me',
      category: 'IT Equipment',
      department: 'IT',
      phone: '+911234567891',
      location: 'HQ'
    });

    const response = await request(app)
      .delete(`/api/suppliers/${supplier.id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    expect(response.body).toMatchObject({
      success: false,
      message: 'manager role or higher required'
    });
  });

  test('rejects duplicate GST numbers', async () => {
    const basePayload = {
      name: 'Alpha Supplies',
      category: 'IT Equipment',
      department: 'IT',
      phone: '+919876543210',
      location: 'Bengaluru HQ',
      gstNumber: '29ABCDE1234F1Z5'
    };

    await request(app)
      .post('/api/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...basePayload })
      .expect(201);

    const response = await request(app)
      .post('/api/suppliers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...basePayload,
        name: 'Duplicate GST Supplier',
        phone: '+911234567892'
      })
      .expect(409);

    expect(response.body).toMatchObject({
      success: false,
      message: 'Supplier with this GST number already exists'
    });
  });
});
