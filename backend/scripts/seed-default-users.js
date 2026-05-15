/**
 * Seed Default Users Script
 * Creates pre-approved, active default users for immediate login access
 * 
 * Run this script to fix login issues by ensuring default users exist with proper credentials
 * Usage: node backend/scripts/seed-default-users.js
 */

const bcrypt = require('bcryptjs');
const { User, sequelize } = require('../src/models');

// Default users configuration
const DEFAULT_USERS = [
  {
    username: 'admin',
    email: 'admin@ninjamedia.in',
    password: 'admin123',
    firstName: 'System',
    lastName: 'Administrator',
    role: 'admin',
    department: 'IT'
  },
  {
    username: 'ceo',
    email: 'ceo@ninjamedia.in',
    password: 'Ceo@12345',
    firstName: 'Chief',
    lastName: 'Executive Officer',
    role: 'ceo',
    department: 'Management'
  },
  {
    username: 'finance',
    email: 'finance@ninjamedia.in',
    password: 'Finance@123',
    firstName: 'Finance',
    lastName: 'Manager',
    role: 'finance',
    department: 'Finance'
  },
  {
    username: 'manager1',
    email: 'manager1@ninjamedia.in',
    password: 'Manager@123',
    firstName: 'Department',
    lastName: 'Manager',
    role: 'manager',
    department: 'Operations'
  },
  {
    username: 'Walker',
    email: 'walker@ninjamedia.in',
    password: 'Ninja@123',
    firstName: 'Walker',
    lastName: 'Manager',
    role: 'manager',
    department: 'Operations'
  },
  {
    username: 'user1',
    email: 'user1@ninjamedia.in',
    password: 'User@123',
    firstName: 'Regular',
    lastName: 'User',
    role: 'user',
    department: 'General'
  }
];

/**
 * Hash a password using bcrypt
 */
async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * Create or update a user with pre-approved status
 */
async function createOrUpdateUser(userData) {
  try {
    const passwordHash = await hashPassword(userData.password);
    
    // Check if user already exists
    const existingUser = await User.findOne({
      where: { username: userData.username }
    });

    if (existingUser) {
      // Update existing user - ensure they're approved and active
      await existingUser.update({
        email: userData.email,
        passwordHash: passwordHash,
        firstName: userData.firstName,
        lastName: userData.lastName,
        role: userData.role,
        department: userData.department,
        approvalStatus: 'approved',
        isActive: true
      });
      console.log(`✓ Updated user: ${userData.username} (${userData.role})`);
      return existingUser;
    } else {
      // Create new user with approved status
      const newUser = await User.create({
        username: userData.username,
        email: userData.email,
        passwordHash: passwordHash,
        firstName: userData.firstName,
        lastName: userData.lastName,
        role: userData.role,
        department: userData.department,
        approvalStatus: 'approved',
        isActive: true
      });
      console.log(`✓ Created user: ${userData.username} (${userData.role})`);
      return newUser;
    }
  } catch (error) {
    console.error(`✗ Failed to process user ${userData.username}:`, error.message);
    throw error;
  }
}

/**
 * Main seeding function
 */
async function seedDefaultUsers() {
  console.log('\n🌱 Seeding Default Users...\n');
  console.log('═══════════════════════════════════════════════════════');

  try {
    // Test database connection
    await sequelize.authenticate();
    console.log('✓ Database connection established\n');

    // Sync models (ensure tables exist)
    await sequelize.sync();
    console.log('✓ Database tables synced\n');

    // Create/update each default user
    console.log('Processing users:');
    console.log('─────────────────────────────────────────────────────');
    
    for (const userData of DEFAULT_USERS) {
      await createOrUpdateUser(userData);
    }

    console.log('─────────────────────────────────────────────────────');
    console.log('\n✅ Default users seeded successfully!\n');

    // Display login credentials
    console.log('═══════════════════════════════════════════════════════');
    console.log('🔑 LOGIN CREDENTIALS');
    console.log('═══════════════════════════════════════════════════════');
    console.log('');
    console.log('Admin Account:');
    console.log('  Username: admin');
    console.log('  Password: admin123');
    console.log('  Role:     System Administrator');
    console.log('');
    console.log('CEO Account:');
    console.log('  Username: ceo');
    console.log('  Password: Ceo@12345');
    console.log('  Role:     Chief Executive Officer');
    console.log('');
    console.log('Finance Account:');
    console.log('  Username: finance');
    console.log('  Password: Finance@123');
    console.log('  Role:     Finance Manager');
    console.log('');
    console.log('Manager Account:');
    console.log('  Username: manager1');
    console.log('  Password: Manager@123');
    console.log('  Role:     Department Manager');
    console.log('');
    console.log('User Account:');
    console.log('  Username: user1');
    console.log('  Password: User@123');
    console.log('  Role:     Regular User');
    console.log('');
    console.log('═══════════════════════════════════════════════════════');
    console.log('');
    console.log('🎯 All users are APPROVED and ACTIVE - ready for login!');
    console.log('');

    // Verify users in database
    const users = await User.findAll({
      where: {
        username: DEFAULT_USERS.map(u => u.username)
      },
      attributes: ['username', 'email', 'role', 'approvalStatus', 'isActive'],
      order: [['role', 'ASC']]
    });

    console.log('📊 Verification - Users in Database:');
    console.log('─────────────────────────────────────────────────────');
    users.forEach(user => {
      const status = user.isActive && user.approvalStatus === 'approved' ? '✓' : '✗';
      console.log(`${status} ${user.username.padEnd(12)} | ${user.role.padEnd(10)} | ${user.approvalStatus.padEnd(10)} | Active: ${user.isActive}`);
    });
    console.log('═══════════════════════════════════════════════════════\n');

  } catch (error) {
    console.error('\n❌ Error seeding users:', error);
    throw error;
  } finally {
    await sequelize.close();
    console.log('✓ Database connection closed\n');
  }
}

// Run the seeding function
if (require.main === module) {
  seedDefaultUsers()
    .then(() => {
      console.log('✅ Seeding completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Seeding failed:', error);
      process.exit(1);
    });
}

module.exports = { seedDefaultUsers, createOrUpdateUser, hashPassword };
