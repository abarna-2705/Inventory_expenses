const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const nodemailer = require('nodemailer');
const { isEmailConfigured, sendEmail } = require('../src/services/emailService');

const mask = (value) => {
  if (!value) return 'MISSING';
  const str = String(value);
  if (str.length <= 4) return '****';
  return `${str.slice(0, 2)}***${str.slice(-2)}`;
};

const parseBool = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return fallback;
};

const profileNames = String(process.env.EMAIL_PROFILES || '')
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean);

const defaultProfile = (process.env.EMAIL_DEFAULT_PROFILE || '').trim() || null;
const notificationProfile = (process.env.NOTIFICATION_EMAIL_PROFILE || '').trim() || null;

const pick = (profile, key) => {
  const upper = profile ? `EMAIL_${profile.toUpperCase()}_${key}` : `EMAIL_${key}`;
  return process.env[upper] || null;
};

const buildProfile = (profile) => {
  const host = pick(profile, 'HOST');
  const portRaw = pick(profile, 'PORT');
  const user = pick(profile, 'USER');
  const password = pick(profile, 'PASSWORD');
  const from = pick(profile, 'FROM');
  const secureRaw = pick(profile, 'SECURE');
  const port = Number(portRaw || 0) || 587;
  const secure = parseBool(secureRaw, port === 465);

  return {
    name: profile || 'default',
    host,
    port,
    user,
    password,
    from,
    secure,
    complete: Boolean(host && portRaw && user && password),
  };
};

const reportProfile = (profile) => {
  console.log(`\n=== Profile: ${profile.name} ===`);
  console.log('host:', profile.host || 'MISSING');
  console.log('port:', profile.port);
  console.log('secure:', profile.secure);
  console.log('user:', mask(profile.user));
  console.log('password:', profile.password ? 'SET' : 'MISSING');
  console.log('from:', profile.from || 'MISSING');
  console.log('complete:', profile.complete ? 'YES' : 'NO');
};

const verifyProfile = async (profile) => {
  if (!profile.complete) {
    return { ok: false, reason: 'incomplete env vars' };
  }

  const transporter = nodemailer.createTransport({
    host: profile.host,
    port: profile.port,
    secure: profile.secure,
    auth: {
      user: profile.user,
      pass: profile.password,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    await transporter.verify();
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error.message, code: error.code || null };
  }
};

(async () => {
  console.log('=== Email Runtime Check ===');
  console.log('NODE_ENV:', process.env.NODE_ENV || 'undefined');
  console.log('MOCK_EMAILS:', process.env.MOCK_EMAILS || 'undefined');
  console.log('EMAIL_PROFILES:', process.env.EMAIL_PROFILES || '(empty)');
  console.log('EMAIL_DEFAULT_PROFILE:', defaultProfile || '(empty)');
  console.log('NOTIFICATION_EMAIL_PROFILE:', notificationProfile || '(empty)');
  console.log('isEmailConfigured():', isEmailConfigured());

  const targets = profileNames.length ? profileNames : [''];
  const profiles = targets.map((name) => buildProfile(name));

  for (const profile of profiles) {
    reportProfile(profile);
    const check = await verifyProfile(profile);
    if (check.ok) {
      console.log('smtp verify: OK');
    } else {
      console.log('smtp verify: FAILED');
      console.log('reason:', check.reason || 'unknown');
      if (check.code) console.log('code:', check.code);
    }
  }

  const testTo = process.env.MAIL_TEST_TO || process.env.EMAIL_TEST_TO || null;
  if (!testTo) {
    console.log('\nNo MAIL_TEST_TO set. Skipping sendEmail test.');
    process.exit(0);
  }

  console.log(`\nAttempting test email to: ${testTo}`);
  const result = await sendEmail({
    to: testTo,
    subject: 'Live email diagnostic test',
    text: 'This is a diagnostic email from check-email-live.js',
    html: '<p>This is a diagnostic email from <b>check-email-live.js</b>.</p>',
    profile: notificationProfile || defaultProfile || undefined,
  });

  console.log('sendEmail result:', JSON.stringify(result));
})();