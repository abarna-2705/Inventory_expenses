const bcrypt = require('bcryptjs');
const { User, sequelize } = require('./models');

async function checkAsirLogin() {
  try {
    await sequelize.authenticate();
    console.log('=== Checking Asir Login ===\n');

    // Find Asir user
    const asir = await User.findOne({
      where: { username: 'Asir' },
      attributes: ['id', 'username', 'email', 'passwordHash', 'role', 'department', 'isActive', 'approvalStatus']
    });

    if (!asir) {
      console.log('❌ Asir user not found!');
      return;
    }

    console.log('User Details:');
    console.log(`  Username: ${asir.username}`);
    console.log(`  Email: ${asir.email}`);
    console.log(`  Role: ${asir.role}`);
    console.log(`  Department: ${asir.department}`);
    console.log(`  Active: ${asir.isActive ? '✓' : '✗'}`);
    console.log(`  Approval Status: ${asir.approvalStatus}`);
    console.log(`  Password Hash: ${asir.passwordHash.substring(0, 20)}...`);

    // Test the password
    const testPassword = 'Ninja@123';
    const isValidPassword = await bcrypt.compare(testPassword, asir.passwordHash);

    console.log(`\nPassword Test (${testPassword}): ${isValidPassword ? '✓ VALID' : '✗ INVALID'}`);

    if (!isValidPassword) {
      console.log('\n⚠️ Password does not match. Updating password to Ninja@123...');
      const salt = await bcrypt.genSalt(10);
      const newHash = await bcrypt.hash(testPassword, salt);
      await asir.update({ 
        passwordHash: newHash,
        isActive: true,
        approvalStatus: 'approved'
      });
      console.log('✓ Password updated successfully!');
    } else {
      console.log('\n✓ Password is correct. Login should work!');
    }

    // Ensure user is active and approved
    if (!asir.isActive || asir.approvalStatus !== 'approved') {
      console.log('\n⚠️ User is not active or approved. Fixing...');
      await asir.update({ 
        isActive: true,
        approvalStatus: 'approved'
      });
      console.log('✓ User status updated!');
    }

    console.log('\n✅ Login credentials:');
    console.log('  Username: Asir (or accounts@ninjamedia.in)');
    console.log('  Password: Ninja@123');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await sequelize.close();
  }
}

checkAsirLogin();
