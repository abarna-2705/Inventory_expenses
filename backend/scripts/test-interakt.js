/**
 * test-interakt.js — Run with: node scripts/test-interakt.js
 * Tests the Interakt API directly and shows the full response/error.
 */
require('dotenv').config();
const https = require('https');

const API_KEY      = process.env.INTERAKT_API_KEY;
const TEMPLATE     = process.env.INTERAKT_TEMPLATE_NAME;
const LANG_CODE    = process.env.INTERAKT_LANGUAGE_CODE || 'en';

// ← Change this to your real phone number for the test
const TEST_PHONE   = '9500672261';
const COUNTRY_CODE = '+91';

console.log('\n=== Interakt WhatsApp Test ===');
console.log('API Key   :', API_KEY ? API_KEY.slice(0, 10) + '...' : 'NOT SET');
console.log('Template  :', TEMPLATE || 'NOT SET');
console.log('Language  :', LANG_CODE);
console.log('Phone     :', COUNTRY_CODE + TEST_PHONE);
console.log('');

if (!API_KEY) { console.error('ERROR: INTERAKT_API_KEY not set in .env'); process.exit(1); }
if (!TEMPLATE) { console.error('ERROR: INTERAKT_TEMPLATE_NAME not set in .env'); process.exit(1); }

const payload = {
  countryCode : COUNTRY_CODE,
  phoneNumber : TEST_PHONE,
  callbackData: 'test-notification',
  type        : 'Template',
  template    : {
    name         : TEMPLATE,
    languageCode : LANG_CODE,
    bodyValues   : ['Test message from Inventory System'],
  },
};

const postData = JSON.stringify(payload);

console.log('Sending payload:');
console.log(JSON.stringify(payload, null, 2));
console.log('');

// Interakt API keys are already base64 strings.
// Try BOTH auth styles and report which one works.
const tryRequest = (label, authHeader) => new Promise((resolve) => {
  const options = {
    hostname: 'api.interakt.ai',
    path    : '/v1/public/message/',
    method  : 'POST',
    headers : {
      Authorization   : authHeader,
      'Content-Type'  : 'application/json',
      'Content-Length': Buffer.byteLength(postData),
    },
  };
  const req = https.request(options, (res) => {
    let raw = '';
    res.on('data', (c) => { raw += c; });
    res.on('end', () => {
      console.log(`\n--- [${label}] ---`);
      console.log('Auth header :', authHeader.slice(0, 30) + '...');
      console.log('HTTP Status :', res.statusCode);
      console.log('Response    :', raw);
      resolve({ statusCode: res.statusCode, body: raw, label });
    });
  });
  req.on('error', (e) => {
    console.error(`[${label}] Network error:`, e.message);
    resolve({ statusCode: 0, body: e.message, label });
  });
  req.write(postData);
  req.end();
});

(async () => {
  // Style 1: Use API key directly as the Basic token (key is already base64)
  const r1 = await tryRequest('Style-1: Basic <apiKey directly>', `Basic ${API_KEY}`);

  // Style 2: Double-encode — base64("apiKey:")  (standard Basic auth)
  const doubleEncoded = Buffer.from(`${API_KEY}:`).toString('base64');
  const r2 = await tryRequest('Style-2: Basic base64(apiKey:)', `Basic ${doubleEncoded}`);

  console.log('\n=== Summary ===');
  [r1, r2].forEach(r => {
    const ok = r.statusCode >= 200 && r.statusCode < 300;
    console.log(`${ok ? '✅' : '❌'} [${r.label}] → HTTP ${r.statusCode}`);
  });

  const winner = [r1, r2].find(r => r.statusCode >= 200 && r.statusCode < 300);
  if (winner) {
    console.log(`\n✅ Working style: ${winner.label}`);
  } else {
    console.log('\n❌ Both styles failed. The API key may be incorrect.');
    console.log('→ Go to Interakt Dashboard → Settings → Developer Settings → API Keys');
    console.log('→ Copy the key exactly and paste it into .env as INTERAKT_API_KEY=');
  }
})();
