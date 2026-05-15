require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { sequelize } = require('../src/config/database');
const User = require('../src/models/User');

(async () => {
  try {
    await sequelize.authenticate();
    const users = await User.findAll({
      attributes: ['id', 'email', 'username', 'role', 'isActive', 'approvalStatus', 'passwordHash'],
      order: [['id', 'ASC']]
    });

    console.log('Total users:', users.length);
    for (const user of users) {
      const plain = user.toJSON();
      console.log({
        id: plain.id,
        email: plain.email,
        username: plain.username,
        role: plain.role,
        isActive: plain.isActive,
        approvalStatus: plain.approvalStatus,
        passwordHash: user.getDataValue('passwordHash'),
      });
    }
  } catch (error) {
    console.error('Error inspecting users:', error);
  } finally {
    await sequelize.close();
  }
})();
