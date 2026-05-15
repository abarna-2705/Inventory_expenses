const { Category, Unit } = require('../models/Inventory');
const Department = require('../models/Department');
const NewUser = require('../models/NewUser');
const logger = require('./logger');

const DEFAULT_CATEGORIES = [
  { name: 'Electronics', description: 'Electronic devices and accessories' },
  { name: 'Furniture', description: 'Office furniture and fixtures' },
  { name: 'Stationery', description: 'Stationery and office supplies' },
  { name: 'IT Equipment', description: 'Laptops, desktops and peripherals' },
  { name: 'Maintenance', description: 'Cleaning and maintenance supplies' }
];

const DEFAULT_UNITS = [
  { name: 'Pieces', abbreviation: 'pcs', description: 'Individual pieces' },
  { name: 'Box', abbreviation: 'box', description: 'Packaged boxes' },
  { name: 'Kilogram', abbreviation: 'kg', description: 'Weight in kilograms' },
  { name: 'Litre', abbreviation: 'l', description: 'Volume in litres' },
  { name: 'Packet', abbreviation: 'pkt', description: 'Packet based units' }
];

const DEFAULT_DEPARTMENTS = [
  { name: 'Chief Executive Office', code: 'CEO', description: 'Office of the Chief Executive Officer' },
  { name: 'Administration', code: 'ADMIN', description: 'Administration Department' },
  { name: 'Sales', code: 'SALES', description: 'Sales Department' },
  { name: 'Human Resources', code: 'HR', description: 'Human Resources Department' },
  { name: 'Technical Operation', code: 'TECH', description: 'Technical Operation Department' },
  { name: 'IT', code: 'IT', description: 'Information Technology Department' },
  { name: 'Accounts', code: 'ACCT', description: 'Accounts and Finance Department' },
  { name: 'Designing', code: 'DESIGN', description: 'Designing Department' },
  { name: 'Marketing', code: 'MKT', description: 'Marketing Department' }
];

const CEO_ACCOUNT_DEFAULTS = {
  username: process.env.DEFAULT_CEO_USERNAME || 'ceo',
  email: process.env.DEFAULT_CEO_EMAIL || 'ranjith.chakkath@company.com',
  passwordHash: process.env.DEFAULT_CEO_PASSWORD || 'Ceo@12345',
  firstName: 'Ranjith',
  lastName: 'Chakkath',
  role: 'CEO',
  department: 'Chief Executive Office',
  phone: null,
  isActive: true,
  isApproved: true,
  approvedBy: null
};

async function ensureDefaults(model, defaults, lookupField = 'name') {
  for (const entry of defaults) {
    const [record, created] = await model.findOrCreate({
      where: { [lookupField]: entry[lookupField] },
      defaults: entry
    });

    if (!created) {
      const needsUpdate = Object.keys(entry).some((key) => {
        if (record[key] === undefined) {
          return false;
        }
        return record[key] !== entry[key];
      });

      if (needsUpdate) {
        await record.update(entry);
      }
    }
  }
}

async function initializeInventoryReferenceData() {
  try {
    await ensureDefaults(Category, DEFAULT_CATEGORIES);
    await ensureDefaults(Unit, DEFAULT_UNITS, 'abbreviation');
    await ensureDefaults(Department, DEFAULT_DEPARTMENTS, 'code');
    await ensureCeoAccount();
  } catch (error) {
    logger.error('Failed to seed inventory reference data', { error: error.message, stack: error.stack });
  }
}

async function ensureCeoAccount() {
  const defaults = {
    ...CEO_ACCOUNT_DEFAULTS,
    isApproved: true,
    approvedAt: new Date(),
    rejectionReason: null
  };

  const [ceoUser, created] = await NewUser.findOrCreate({
    where: { email: defaults.email },
    defaults
  });

  let needsSave = false;

  const enforce = (field, value) => {
    if (value !== undefined && ceoUser[field] !== value) {
      ceoUser[field] = value;
      needsSave = true;
    }
  };

  enforce('username', defaults.username);
  enforce('firstName', defaults.firstName);
  enforce('lastName', defaults.lastName);
  enforce('role', defaults.role);
  enforce('department', defaults.department);
  enforce('phone', defaults.phone);
  enforce('isActive', true);
  enforce('isApproved', true);
  enforce('rejectionReason', null);

  if (!ceoUser.approvedAt) {
    ceoUser.approvedAt = new Date();
    needsSave = true;
  }

  if (ceoUser.approvedBy !== defaults.approvedBy) {
    ceoUser.approvedBy = defaults.approvedBy;
    needsSave = true;
  }

  if (process.env.RESET_CEO_PASSWORD === 'true') {
    ceoUser.passwordHash = process.env.DEFAULT_CEO_PASSWORD || 'Ceo@12345';
    needsSave = true;
  }

  if (!created && needsSave) {
    await ceoUser.save();
  }
}

module.exports = {
  initializeInventoryReferenceData
};
