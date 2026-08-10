let twilioLib = null;
try {
  // Lazily require Twilio to avoid crashing when the dependency is missing during setup.
  twilioLib = require('twilio');
} catch (error) {
  twilioLib = null;
}

let cachedClient = null;

const isWhatsAppConfigured = () => 
  Boolean(twilioLib && process.env.TWILIO_ACCOUNT_SID && 
          process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM);

const buildClient = () => {
  if (!isWhatsAppConfigured()) return null;
  if (cachedClient) return cachedClient;

  cachedClient = twilioLib(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  return cachedClient;
};

const normalizeNumber = (raw) => {
  if (!raw) return null;
  let trimmed = String(raw).trim();
  // Remove any spaces or dashes
  trimmed = trimmed.replace(/[\s-]/g, '');
  
  // If it's a 10-digit number, prepend +91 (India country code)
  if (/^\d{10}$/.test(trimmed)) {
    trimmed = `+91${trimmed}`;
  } 
  // If it's a 12-digit number starting with 91, prepend +
  else if (/^\d{12}$/.test(trimmed) && trimmed.startsWith('91')) {
    trimmed = `+${trimmed}`;
  }
  
  return trimmed ? (trimmed.startsWith('whatsapp:') ? trimmed : `whatsapp:${trimmed}`) : null;
};

const sendWhatsAppMessage = async ({ to, body }) => {
  const client = buildClient();
  if (!client) return { skipped: true, reason: 'WhatsApp is not configured' };

  const normalizedTo = normalizeNumber(to);
  if (!normalizedTo) return { skipped: true, reason: 'Invalid WhatsApp destination' };

  try {
    const result = await client.messages.create({
      from: normalizeNumber(process.env.TWILIO_WHATSAPP_FROM),
      to: normalizedTo,
      body,
    });
    return { success: true, sid: result.sid };
  } catch (error) {
    const logger = require('../utils/logger');
    logger.error('WhatsApp delivery failed', { error: error.message, stack: error.stack });
    return { success: false, error };
  }
};

module.exports = {
  isWhatsAppConfigured,
  sendWhatsAppMessage,
};
