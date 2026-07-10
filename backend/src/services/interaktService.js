/**
 * interaktService.js
 * WhatsApp messaging via Interakt API (https://api.interakt.ai)
 *
 * Required env vars:
 *   INTERAKT_API_KEY          — your Interakt API key (from Dashboard → Settings → API Keys)
 *   INTERAKT_TEMPLATE_NAME    — default approved WhatsApp template name (e.g. "inventory_notification")
 *   INTERAKT_TEMPLATE_<TYPE>  — (optional) event specific template, e.g.
 *                               INTERAKT_TEMPLATE_PURCHASE_REQUEST_SUBMITTED
 *   INTERAKT_LANGUAGE_CODE    — (optional) template language, default "en"
 *
 * Note: WhatsApp Business API requires approved templates for business-initiated
 * outbound messages. Set INTERAKT_TEMPLATE_NAME once you create a template in
 * the Interakt dashboard under Templates → WhatsApp Templates.
 */

const https = require('https');
const logger = require('../utils/logger');

// --------------------------------------------------------------------------
// Config helpers
// --------------------------------------------------------------------------

const hasAnyTemplateConfigured = () => {
  if (process.env.INTERAKT_TEMPLATE_NAME) return true;

  return Object.keys(process.env).some((key) =>
    key.startsWith('INTERAKT_TEMPLATE_') && key !== 'INTERAKT_TEMPLATE_NAME' && Boolean(process.env[key])
  );
};

const isWhatsAppConfigured = () =>
  Boolean(process.env.INTERAKT_API_KEY && hasAnyTemplateConfigured());

const sanitizeEnvToken = (value) => String(value || '')
  .trim()
  .replace(/[^A-Za-z0-9_]/g, '_')
  .replace(/_+/g, '_')
  .replace(/^_+|_+$/g, '')
  .toUpperCase();

const resolveTemplateName = ({ templateName, notificationType } = {}) => {
  if (templateName) return String(templateName).trim();

  const typeToken = sanitizeEnvToken(notificationType);
  if (typeToken) {
    const envKey = `INTERAKT_TEMPLATE_${typeToken}`;
    if (process.env[envKey]) return process.env[envKey].trim();
  }

  return (process.env.INTERAKT_TEMPLATE_NAME || '').trim();
};

/**
 * Parse a raw phone string into { countryCode, phoneNumber } as expected by Interakt.
 * Handles:
 *   - "+919500672261"  → { countryCode: "+91", phoneNumber: "9500672261" }
 *   - "9500672261"     → { countryCode: "+91", phoneNumber: "9500672261" }
 *   - "919500672261"   → { countryCode: "+91", phoneNumber: "9500672261" }
 */
const normalizePhone = (raw) => {
  if (!raw) return null;

  // Strip spaces, dashes, parentheses
  let num = String(raw).trim().replace(/[\s\-()]/g, '');

  // Strip leading whatsapp: prefix (legacy Twilio format)
  if (num.startsWith('whatsapp:')) {
    num = num.slice(9);
  }

  // Strip leading +
  const digitsOnly = num.startsWith('+') ? num.slice(1) : num;

  // Must be at least 10 digits
  if (!/^\d{10,15}$/.test(digitsOnly)) return null;

  // If exactly 10 digits → assume India (+91)
  if (digitsOnly.length === 10) {
    return { countryCode: '+91', phoneNumber: digitsOnly };
  }

  // If 12 digits starting with 91 → India
  if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    return { countryCode: '+91', phoneNumber: digitsOnly.slice(2) };
  }

  // Generic: last 10 digits are the number, everything before is country code
  if (digitsOnly.length > 10) {
    const countryDigits = digitsOnly.slice(0, digitsOnly.length - 10);
    const phoneDigits = digitsOnly.slice(-10);
    return { countryCode: `+${countryDigits}`, phoneNumber: phoneDigits };
  }

  return null;
};

const looksLikeTemplateBodyMismatch = (statusCode, errorText) => {
  const msg = String(errorText || '').toLowerCase();
  if (statusCode !== 400 && statusCode !== 422) return false;

  return (
    msg.includes('bodyvalues') ||
    msg.includes('template') && msg.includes('parameter') ||
    msg.includes('placeholder') ||
    msg.includes('variables')
  );
};

// --------------------------------------------------------------------------
// Send a WhatsApp message via Interakt
// --------------------------------------------------------------------------

/**
 * @param {object} opts
 * @param {string} opts.to           - Recipient phone number (any common format)
 * @param {string} opts.body         - Notification text used as the first template body value
 * @param {string[]} [opts.bodyValues] - Explicit template body values (overrides body)
 * @param {string} [opts.templateName] - Override the template name from env
 * @param {string} [opts.notificationType] - Notification event/type used to auto-select event template
 */
const sendWhatsAppMessage = async ({ to, body, bodyValues, templateName, notificationType }) => {
  if (!process.env.INTERAKT_API_KEY) {
    return { skipped: true, reason: 'INTERAKT_API_KEY not set' };
  }

  const template = resolveTemplateName({ templateName, notificationType });
  if (!template) {
    logger.warn('Interakt WhatsApp skipped: no template configured. ' +
      'Set INTERAKT_TEMPLATE_NAME or INTERAKT_TEMPLATE_<EVENT> in .env');
    return { skipped: true, reason: 'No Interakt template configured' };
  }

  const parsed = normalizePhone(to);
  if (!parsed) {
    logger.warn('Interakt WhatsApp skipped: invalid phone number', { to });
    return { skipped: true, reason: 'Invalid phone number' };
  }

  // Interakt expects template bodyValues as an array of strings.
  // If the caller did not provide explicit values, use the body text as the sole value.
  const values = Array.isArray(bodyValues) && bodyValues.length
    ? bodyValues.map(String)
    : [String(body || 'Notification')];

  const apiKey = process.env.INTERAKT_API_KEY.trim();

  const sendPayload = (candidateValues) => {
    const payload = {
      countryCode: parsed.countryCode,
      phoneNumber: parsed.phoneNumber,
      callbackData: 'inventory-notification',
      type: 'Template',
      template: {
        name: template,
        languageCode: (process.env.INTERAKT_LANGUAGE_CODE || 'en').trim(),
        bodyValues: candidateValues,
      },
    };

    const postData = JSON.stringify(payload);

    return new Promise((resolve) => {
      const options = {
        hostname: 'api.interakt.ai',
        path: '/v1/public/message/',
        method: 'POST',
        headers: {
          Authorization: `Basic ${apiKey}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
      };

      const req = https.request(options, (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          let parsedResponse;
          try { parsedResponse = JSON.parse(raw); } catch { parsedResponse = { raw }; }

          if (res.statusCode >= 200 && res.statusCode < 300) {
            logger.info('[INTERAKT] WhatsApp message sent', {
              to: `${payload.countryCode}${payload.phoneNumber}`,
              template,
              statusCode: res.statusCode,
              bodyValuesCount: candidateValues.length,
            });
            resolve({ success: true, response: parsedResponse, statusCode: res.statusCode });
            return;
          }

          logger.error('[INTERAKT] WhatsApp message failed', {
            to: `${payload.countryCode}${payload.phoneNumber}`,
            statusCode: res.statusCode,
            response: raw,
            bodyValuesCount: candidateValues.length,
          });
          resolve({ success: false, error: raw, statusCode: res.statusCode });
        });
      });

      req.on('error', (error) => {
        logger.error('[INTERAKT] Request error', { error: error.message, to });
        resolve({ success: false, error: error.message });
      });

      req.write(postData);
      req.end();
    });
  };

  const primaryResult = await sendPayload(values);
  if (primaryResult.success) {
    return primaryResult;
  }

  if (looksLikeTemplateBodyMismatch(primaryResult.statusCode, primaryResult.error) && values.length > 1) {
    const singleValueBody = [String(body || values.join('\n\n') || 'Notification')];
    logger.warn('[INTERAKT] Retrying with single template body value due to template mismatch', {
      to: `${parsed.countryCode}${parsed.phoneNumber}`,
      template,
      originalBodyValuesCount: values.length,
    });
    return sendPayload(singleValueBody);
  }

  return primaryResult;
};

module.exports = {
  isWhatsAppConfigured,
  sendWhatsAppMessage,
};
