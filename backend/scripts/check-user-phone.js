// Load environment variables first
require('dotenv').config();

const { sequelize } = require('../src/config/database');
const NewUser = require('../src/models/NewUser');

async function run() {
  try {
    await sequelize.authenticate();
    console.log('--- DATABASE STATUS ---');
    console.log('Dialect:', sequelize.getDialect());
    
    console.log('--- TWILIO CONFIGURATION ---');
    console.log('TWILIO_ACCOUNT_SID:', process.env.TWILIO_ACCOUNT_SID ? 'Configured' : 'Missing');
    console.log('TWILIO_AUTH_TOKEN:', process.env.TWILIO_AUTH_TOKEN ? 'Configured' : 'Missing');
    console.log('TWILIO_WHATSAPP_FROM:', process.env.TWILIO_WHATSAPP_FROM || 'Missing');

    const users = await NewUser.findAll({
      where: { isActive: true },
      attributes: ['id', 'username', 'firstName', 'lastName', 'phone', 'email']
    });
    
    console.log('\n--- ACTIVE USERS IN DATABASE ---');
    users.forEach(u => {
      console.log(`User: ${u.username} (${u.firstName} ${u.lastName})`);
      console.log(`  Email: ${u.email || 'None'}`);
      console.log(`  Phone: ${u.phone || 'None'}`);
    });
  } catch (error) {
    console.error('Error running script:', error);
  } finally {
    await sequelize.close();
  }
}

run();
