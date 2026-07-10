const nodemailer = require('nodemailer');

// Optimized: Use Map for better performance
let cachedTransporters = new Map();
let cachedProfiles = null;

const shouldMockEmails = () => process.env.MOCK_EMAILS === 'true' || process.env.NODE_ENV === 'test';

const parseBoolean = (value, fallback = false) => {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  return ['true', '1', 'yes', 'on'].includes(normalized) ? true : 
         ['false', '0', 'no', 'off'].includes(normalized) ? false : fallback;
};

const buildEnvKey = (profileName, suffix) => 
  profileName ? `EMAIL_${profileName.toUpperCase()}_${suffix}` : `EMAIL_${suffix}`;

const readProfileFromEnv = (profileName) => {
  const host = process.env[buildEnvKey(profileName, 'HOST')];
  const port = process.env[buildEnvKey(profileName, 'PORT')];
  const user = process.env[buildEnvKey(profileName, 'USER')];
  const password = process.env[buildEnvKey(profileName, 'PASSWORD')];
  const from = process.env[buildEnvKey(profileName, 'FROM')];
  const secure = process.env[buildEnvKey(profileName, 'SECURE')];

  if (!(host && port && user && password)) return null;

  return {
    name: profileName || 'default',
    host,
    port: parseInt(port, 10) || 587,
    user,
    password,
    from,
    secure: parseBoolean(secure, parseInt(port, 10) === 465),
  };
};

const hydrateProfiles = () => {
  if (cachedProfiles) {
    return cachedProfiles;
  }

  const profileMap = new Map();
  const domainMap = new Map();

  const registerProfile = (profile) => {
    if (!profile) {
      return;
    }
    const normalizedName = profile.name.toLowerCase();
    profileMap.set(normalizedName, profile);

    if (profile.from) {
      const [, domainPart] = profile.from.split('@');
      if (domainPart) {
        const domain = domainPart.trim().toLowerCase();
        if (domain) {
          domainMap.set(domain, normalizedName);
        }
      }
    }
  };

  const profileListRaw = process.env.EMAIL_PROFILES || '';
  const profileNames = profileListRaw
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

  if (profileNames.length) {
    profileNames.forEach((name) => {
      registerProfile(readProfileFromEnv(name));
    });
  }

  // Always attempt to register the base/default profile (without suffix)
  registerProfile(readProfileFromEnv(''));

  const defaultProfileRaw = process.env.EMAIL_DEFAULT_PROFILE;
  let defaultProfile = defaultProfileRaw ? defaultProfileRaw.trim().toLowerCase() : null;

  if (defaultProfile && !profileMap.has(defaultProfile)) {
    defaultProfile = null;
  }

  if (!defaultProfile) {
    const firstKey = profileMap.keys().next();
    if (!firstKey.done) {
      defaultProfile = firstKey.value;
    }
  }

  cachedProfiles = {
    profiles: profileMap,
    domainLookup: domainMap,
    defaultProfile,
  };

  return cachedProfiles;
};

const isEmailConfigured = () => {
  if (shouldMockEmails()) {
    return true;
  }

  const { profiles } = hydrateProfiles();
  return profiles.size > 0;
};

const buildTransporter = (profileName) => {
  if (!isEmailConfigured()) {
    return null;
  }

  if (shouldMockEmails()) {
    if (!cachedTransporters.has('mock')) {
      cachedTransporters.set('mock', nodemailer.createTransport({ jsonTransport: true }));
    }
    return cachedTransporters.get('mock');
  }

  const { profiles, defaultProfile } = hydrateProfiles();
  const targetProfileName = (profileName || defaultProfile || '').toLowerCase();
  const profile = profiles.get(targetProfileName);

  if (!profile) {
    return null;
  }

  if (cachedTransporters.has(targetProfileName)) {
    return cachedTransporters.get(targetProfileName);
  }

  const transporter = nodemailer.createTransport({
    host: profile.host,
    port: profile.port,
    secure: profile.secure,
    auth: {
      user: profile.user,
      pass: profile.password,
    },
  });

  cachedTransporters.set(targetProfileName, transporter);
  return transporter;
};

const resolveProfileName = ({ profile, from }) => {
  const { profiles, domainLookup, defaultProfile } = hydrateProfiles();

  if (profile) {
    const normalized = profile.trim().toLowerCase();
    if (profiles.has(normalized)) {
      return normalized;
    }
  }

  if (from) {
    const [, domainPart] = from.split('@');
    if (domainPart) {
      const domain = domainPart.trim().toLowerCase();
      if (domainLookup.has(domain)) {
        return domainLookup.get(domain);
      }
    }
  }

  return defaultProfile || null;
};

const sendEmail = async ({ to, subject, text, html, from, profile, replyTo }) => {
  const profileName = resolveProfileName({ profile, from });
  const transporter = buildTransporter(profileName);

  if (!transporter) {
    console.log('[MAIL_SKIPPED]', {
      to,
      subject,
      profile: profileName || 'default',
      reason: 'Email transport not configured',
    });
    return { skipped: true, reason: 'Email transport not configured' };
  }

  const { profiles } = hydrateProfiles();
  const profileConfig = profileName ? profiles.get(profileName) : null;
  const fromAddress = from || profileConfig?.from || process.env.EMAIL_FROM || process.env.EMAIL_USER || 'no-reply@example.com';

  try {
    const info = await transporter.sendMail({
      from: fromAddress,
      to,
      subject,
      text,
      html,
      replyTo,
    });

    console.log('[MAIL_SUCCESS]', {
      to,
      subject,
      profile: profileName || 'default',
      messageId: info.messageId,
    });

    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('[MAIL_ERROR]', {
      to,
      subject,
      profile: profileName || 'default',
      error: error.message,
    });

    const logger = require('../utils/logger');
    logger.error('Email delivery failed', { error: error.message, stack: error.stack });
    return { success: false, error };
  }
};

module.exports = {
  isEmailConfigured,
  sendEmail,
};