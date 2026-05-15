const fs = require('fs');
const path = require('path');
process.env.NODE_ENV = 'test';
process.env.DB_USE_SQLITE = 'true';
process.env.SQLITE_STORAGE = path.join(__dirname, 'users.test.sqlite');
process.env.DEMO_MODE = 'false';
process.env.RATE_LIMIT_WINDOW_MS = '60000';
process.env.RATE_LIMIT_MAX_REQUESTS = '1000';

const request = require('supertest');
const { app, prepareApp } = require('../src/app');
const { sequelize } = require('../src/config/database');
const User = require('../src/models/User');

const loginAndGetToken = async (username, password) => {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ username, password })
    .expect(200);

  return response.body.data.token;
};

describe('User API integration', () => {
  let adminToken;
  let managerToken;
  let adminUser;
  let managerUser;
  const sqlitePath = process.env.SQLITE_STORAGE;

  beforeAll(async () => {
    if (fs.existsSync(sqlitePath)) {
      fs.unlinkSync(sqlitePath);
    }
    await prepareApp();
  });

  beforeEach(async () => {
    await User.destroy({ where: {}, truncate: true, restartIdentity: true, cascade: true });

    adminUser = await User.create({
      username: 'sysadmin',
      email: 'sysadmin@example.com',
      passwordHash: 'Admin123!',
      firstName: 'System',
      lastName: 'Admin',
      role: 'admin',
      department: 'Executive',
      isActive: true,
      approvalStatus: 'approved'
    });

    managerUser = await User.create({
      username: 'opsmanager',
      email: 'ops.manager@example.com',
      passwordHash: 'Manager123!',
      firstName: 'Oliva',
      lastName: 'Nguyen',
      role: 'manager',
      department: 'Operations',
      isActive: true,
      approvalStatus: 'approved'
    });

  adminToken = await loginAndGetToken(adminUser.username, 'Admin123!');
  managerToken = await loginAndGetToken(managerUser.username, 'Manager123!');
  });

  afterAll(async () => {
    await sequelize.close();
    if (fs.existsSync(sqlitePath)) {
      fs.unlinkSync(sqlitePath);
    }
  });

  test('filters users by status, role, and search term', async () => {
    const activeUser = await User.create({
      username: 'warehouselead',
      email: 'active.user@example.com',
      passwordHash: 'Password1!',
      firstName: 'Priya',
      lastName: 'Rao',
      role: 'staff',
      department: 'Warehouse',
      isActive: true,
      approvalStatus: 'approved'
    });

    const inactiveUser = await User.create({
      username: 'retiredstaff',
      email: 'inactive.user@example.com',
      passwordHash: 'Password1!',
      firstName: 'Liam',
      lastName: 'Carter',
      role: 'viewer',
      department: 'Finance',
      isActive: false,
      approvalStatus: 'approved'
    });

    const pendingUser = await User.create({
      username: 'pendinghire',
      email: 'pending.user@example.com',
      passwordHash: 'Password1!',
      firstName: 'Carla',
      lastName: 'Lopez',
      role: 'staff',
      department: 'Operations',
      isActive: false,
      approvalStatus: 'pending'
    });

    await User.create({
      username: 'regionalmgr',
      email: 'regional.manager@example.com',
      passwordHash: 'Password1!',
      firstName: 'David',
      lastName: 'Stone',
      role: 'manager',
      department: 'Logistics',
      isActive: true,
      approvalStatus: 'approved'
    });

    const activeResponse = await request(app)
      .get('/api/users')
      .query({ status: 'active' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const activeEmails = activeResponse.body.data.users.map((user) => user.email);
    expect(activeEmails).toContain(activeUser.email);
    expect(activeEmails).toContain(managerUser.email);
    expect(activeEmails).not.toContain(inactiveUser.email);
    expect(activeEmails).not.toContain(pendingUser.email);

    const inactiveResponse = await request(app)
      .get('/api/users')
      .query({ status: 'inactive' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

  const inactiveEmails = inactiveResponse.body.data.users.map((user) => user.email);
  expect(new Set(inactiveEmails)).toEqual(new Set([inactiveUser.email, pendingUser.email]));
  expect(inactiveEmails).not.toContain(activeUser.email);

    const pendingResponse = await request(app)
      .get('/api/users')
      .query({ status: 'pending' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const pendingEmails = pendingResponse.body.data.users.map((user) => user.email);
    expect(pendingEmails).toEqual(['pending.user@example.com']);

    const managersResponse = await request(app)
      .get('/api/users')
      .query({ status: 'all', role: 'manager' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const managerRoles = managersResponse.body.data.users.map((user) => user.role);
    expect(managerRoles.every((role) => role === 'manager')).toBe(true);

    const searchResponse = await request(app)
      .get('/api/users')
      .query({ status: 'all', search: 'Lopez' })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const searchEmails = searchResponse.body.data.users.map((user) => user.email);
    expect(searchEmails).toEqual(['pending.user@example.com']);
  });

  test('restricts managers to their department', async () => {
    const operationsStaff = await User.create({
      username: 'opsassociate',
      email: 'ops.staff@example.com',
      passwordHash: 'Password1!',
      firstName: 'Isha',
      lastName: 'Verma',
      role: 'staff',
      department: 'Operations',
      isActive: true,
      approvalStatus: 'approved'
    });

    const financeStaff = await User.create({
      username: 'finanalyst',
      email: 'finance.staff@example.com',
      passwordHash: 'Password1!',
      firstName: 'Noah',
      lastName: 'Green',
      role: 'staff',
      department: 'Finance',
      isActive: true,
      approvalStatus: 'approved'
    });

    const response = await request(app)
      .get('/api/users')
      .query({ status: 'all' })
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    const visibleEmails = response.body.data.users.map((user) => user.email);
    expect(visibleEmails).toContain(managerUser.email);
    expect(visibleEmails).toContain(operationsStaff.email);
    expect(visibleEmails).not.toContain(financeStaff.email);
    expect(visibleEmails).not.toContain(adminUser.email);
    const uniqueDepartments = new Set(response.body.data.users.map((user) => user.department));
    expect(uniqueDepartments.size).toBe(1);
    expect(uniqueDepartments.has('Operations')).toBe(true);
  });

  test('auto-approves users created by admins and rejects non-admin creation', async () => {
    const newUserPayload = {
      username: 'newhire',
      email: 'new.hire@example.com',
      password: 'TempPass9',
      firstName: 'Alicia',
      lastName: 'Sharma',
      role: 'staff',
      department: 'Operations',
      phone: '+919876543210'
    };

    const createResponse = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(newUserPayload)
      .expect(201);

    expect(createResponse.body.success).toBe(true);
    expect(createResponse.body.data.user).toMatchObject({
      email: newUserPayload.email,
      approvalStatus: 'approved',
      isActive: true,
      approvedBy: adminUser.id
    });

    const persistedUser = await User.findOne({ where: { email: newUserPayload.email } });
    expect(persistedUser).not.toBeNull();
    expect(persistedUser.isActive).toBe(true);
    expect(persistedUser.approvalStatus).toBe('approved');
    expect(persistedUser.approvedBy).toBe(adminUser.id);
    expect(persistedUser.approvedAt).not.toBeNull();

    const managerAttempt = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        username: 'unauthorized',
        email: 'unauthorized@example.com',
        password: 'TempPass9',
        firstName: 'Mark',
        lastName: 'Cole',
        department: 'Finance'
      })
      .expect(403);

    expect(managerAttempt.body).toMatchObject({ success: false });

    const duplicateCheck = await User.findOne({ where: { email: 'unauthorized@example.com' } });
    expect(duplicateCheck).toBeNull();
  });
});
