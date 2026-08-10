// Load environment variables first
require('dotenv').config();

const { sendWhatsAppMessage } = require('../src/services/whatsappService');

async function test() {
  const numberWithoutCountryCode = '9500672261';
  const numberWithCountryCode = '+919500672261';
  
  console.log('Sending to number without country code:', numberWithoutCountryCode);
  const res1 = await sendWhatsAppMessage({
    to: numberWithoutCountryCode,
    body: 'Test WhatsApp message from Inventory system (without country code)'
  });
  console.log('Result 1:', res1);

  console.log('\nSending to number with country code:', numberWithCountryCode);
  const res2 = await sendWhatsAppMessage({
    to: numberWithCountryCode,
    body: 'Test WhatsApp message from Inventory system (with country code)'
  });
  console.log('Result 2:', res2);
}

test();
