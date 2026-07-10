require('dotenv').config();
const twilio = require('twilio');

async function run() {
  const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  
  try {
    const messages = await client.messages.list({ limit: 5 });
    console.log('--- RECENT TWILIO MESSAGES ---');
    messages.forEach(m => {
      console.log(`SID: ${m.sid}`);
      console.log(`  To: ${m.to}`);
      console.log(`  From: ${m.from}`);
      console.log(`  Status: ${m.status}`);
      console.log(`  Error Code: ${m.errorCode || 'None'}`);
      console.log(`  Error Message: ${m.errorMessage || 'None'}`);
      console.log(`  Body: "${m.body}"`);
      console.log(`  Date Created: ${m.dateCreated}`);
      console.log('----------------------------');
    });
  } catch (err) {
    console.error('Error fetching Twilio logs:', err.message);
  }
}

run();
