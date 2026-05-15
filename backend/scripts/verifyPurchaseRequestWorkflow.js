/* eslint-disable no-console */
const path = require('path');
const fs = require('fs');

process.env.NODE_ENV = 'test';
process.env.DB_USE_SQLITE = 'true';
process.env.MOCK_EMAILS = 'true';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'workflow-demo-secret';

const dbPath = path.join(__dirname, '..', 'tests', 'tmp', 'workflow-demo.sqlite');
process.env.SQLITE_STORAGE = dbPath;

const request = require('supertest');
const { app, prepareApp } = require('../src/app');
const { sequelize } = require('../src/config/database');
const User = require('../src/models/User');
const Notification = require('../src/models/Notification');
const { PurchaseRequest } = require('../src/models/Procurement');
const { initializeInventoryReferenceData } = require('../src/utils/bootstrap');
const { NotificationTypes } = require('../src/services/notificationService');

const ensureFreshDatabase = async () => {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }

  await prepareApp();
  await sequelize.sync({ force: true });
  await initializeInventoryReferenceData();
};

const createUser = (overrides) => {
  const randomId = Math.random().toString(36).replace(/[^a-z0-9]/gi, '').slice(2, 10) || 'user';
  const defaults = {
    username: `user${randomId}`,
    email: `${randomId}@example.com`,
    passwordHash: overrides?.password || 'Password@123',
    firstName: 'Test',
    lastName: 'User',
    role: 'staff',
    department: 'IT',
    isActive: true,
    approvalStatus: 'approved',
  };

  return User.create({
    ...defaults,
    ...overrides,
    passwordHash: overrides?.password || defaults.passwordHash,
  });
};

const login = async (username, password) => {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ username, password });

  if (response.status !== 200) {
    throw new Error(`Failed to login as ${username}: ${response.body?.message || response.status}`);
  }

  return response.body.data.token;
};

const summarizeRecipients = async (notifications) => {
  const uniqueIds = [...new Set(notifications.map((entry) => entry.recipientId))];
  if (!uniqueIds.length) {
    return [];
  }

  const users = await User.findAll({
    where: { id: uniqueIds },
    attributes: ['id', 'username', 'firstName', 'lastName', 'role', 'department'],
  });
  const lookup = new Map(users.map((user) => [user.id, user]));

  return uniqueIds.map((id) => {
    const user = lookup.get(id);
    if (!user) {
      return { id, username: 'unknown', role: 'unknown' };
    }
    return {
      id,
      username: user.username,
      name: `${user.firstName} ${user.lastName}`.trim(),
      role: user.role,
      department: user.department,
    };
  });
};

const logNotificationSummary = async ({ label, notifications }) => {
  const recipients = await summarizeRecipients(notifications);
  console.log(`\n${label}`);
  console.table(
    notifications.map((entry) => {
      const record = entry.get({ plain: true });
      return {
        id: record.id,
        type: record.type,
        recipientId: record.recipientId,
        entityId: record.entityId,
        createdAt: record.created_at,
      };
    })
  );
  console.table(recipients);
};

const runWorkflow = async () => {
  await ensureFreshDatabase();

  const ceo = await User.findOne({ where: { username: process.env.DEFAULT_CEO_USERNAME || 'ceo' } });
  if (!ceo) {
    throw new Error('CEO account missing after bootstrap.');
  }

  const managerOne = await createUser({
    username: 'managerone',
    email: 'managerone@example.com',
    password: 'Manager@123',
    role: 'manager',
    firstName: 'Manager',
    lastName: 'One',
    department: 'IT',
  });

  const managerTwo = await createUser({
    username: 'managertwo',
    email: 'managertwo@example.com',
    password: 'Manager@456',
    role: 'manager',
    firstName: 'Manager',
    lastName: 'Two',
    department: 'Operations',
  });

  const requester = await createUser({
    username: 'staffrequester',
    email: 'staff.requester@example.com',
    password: 'Requester@123',
    role: 'staff',
    firstName: 'Staff',
    lastName: 'Requester',
    department: 'IT',
  });

  const staffToken = await login('staffrequester', 'Requester@123');
  const managerOneToken = await login('managerone', 'Manager@123');
  const managerTwoToken = await login('managertwo', 'Manager@456');
  const ceoToken = await login(ceo.username, process.env.DEFAULT_CEO_PASSWORD || 'Ceo@12345');

  console.log('\n--- Raising purchase request ---');
  const createResponse = await request(app)
    .post('/api/procurement/purchase-requests')
    .set('Authorization', `Bearer ${staffToken}`)
    .send({
      department: 'IT',
      priority: 'HIGH',
      justification: 'Need additional laptops for analytics team',
      requiredDate: '2025-12-01',
      items: [
        {
          itemDescription: 'High performance laptop',
          quantity: 2,
          unitPrice: 2100,
          remarks: 'Data science workloads',
        },
      ],
    });

  if (createResponse.status !== 201) {
    throw new Error(`Failed to create purchase request: ${createResponse.body?.message || createResponse.status}`);
  }

  const purchaseRequest = createResponse.body.data.purchaseRequest;
  console.log('Purchase request created:', purchaseRequest.prNumber, 'status:', purchaseRequest.status);

  const submissionNotifications = await Notification.findAll({
    where: {
      entityId: purchaseRequest.id,
      type: NotificationTypes.PURCHASE_REQUEST_SUBMITTED,
    },
    order: [['id', 'ASC']],
  });

  await logNotificationSummary({
    label: 'Submission notifications (managers + CEO)',
    notifications: submissionNotifications,
  });

  console.log('\n--- Manager approvals ---');
  await request(app)
    .post(`/api/procurement/purchase-requests/${purchaseRequest.id}/approve`)
    .set('Authorization', `Bearer ${managerOneToken}`)
    .send();
  await request(app)
    .post(`/api/procurement/purchase-requests/${purchaseRequest.id}/approve`)
    .set('Authorization', `Bearer ${managerTwoToken}`)
    .send();

  console.log('\n--- CEO final approval ---');
  const ceoApproval = await request(app)
    .post(`/api/procurement/purchase-requests/${purchaseRequest.id}/approve`)
    .set('Authorization', `Bearer ${ceoToken}`)
    .send();

  if (ceoApproval.status !== 200) {
    throw new Error(`CEO approval failed: ${ceoApproval.body?.message || ceoApproval.status}`);
  }

  const refreshed = await PurchaseRequest.findByPk(purchaseRequest.id);
  console.log('Final status:', refreshed.status);

  const requesterNotifications = await Notification.findAll({
    where: {
      entityId: purchaseRequest.id,
      type: NotificationTypes.PURCHASE_REQUEST_FULLY_APPROVED,
    },
  });

  await logNotificationSummary({
    label: 'Requester notifications after CEO approval',
    notifications: requesterNotifications,
  });

  console.log('\n--- Creating second request for rejection path ---');
  const secondCreate = await request(app)
    .post('/api/procurement/purchase-requests')
    .set('Authorization', `Bearer ${staffToken}`)
    .send({
      department: 'IT',
      priority: 'MEDIUM',
      justification: 'Replace aging projectors',
      requiredDate: '2026-01-15',
      items: [
        {
          itemDescription: '4K projector',
          quantity: 1,
          unitPrice: 3200,
          remarks: 'Conference room upgrade',
        },
      ],
    });

  if (secondCreate.status !== 201) {
    throw new Error(`Failed to create second purchase request: ${secondCreate.body?.message || secondCreate.status}`);
  }

  const secondRequest = secondCreate.body.data.purchaseRequest;

  const rejectionResponse = await request(app)
    .post(`/api/procurement/purchase-requests/${secondRequest.id}/reject`)
    .set('Authorization', `Bearer ${managerOneToken}`)
    .send({ rejectionReason: 'Budget constraints for this quarter.' });

  if (rejectionResponse.status !== 200) {
    throw new Error(`Manager rejection failed: ${rejectionResponse.body?.message || rejectionResponse.status}`);
  }

  const rejectionNotifications = await Notification.findAll({
    where: {
      entityId: secondRequest.id,
      type: NotificationTypes.PURCHASE_REQUEST_REJECTED,
    },
    order: [['id', 'ASC']],
  });

  await logNotificationSummary({
    label: 'Notifications after manager rejection',
    notifications: rejectionNotifications,
  });
};

const shutdown = async () => {
  await sequelize.close();
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
};

runWorkflow()
  .then(() => shutdown())
  .then(() => {
    console.log('\nWorkflow verification completed successfully.');
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('Workflow verification failed:', error);
    await shutdown();
    process.exit(1);
  });
