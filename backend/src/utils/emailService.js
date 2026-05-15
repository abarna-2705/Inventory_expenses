const nodemailer = require('nodemailer');

function getEmailConfig(profile) {
  const key = profile.toUpperCase();

  return {
    host: process.env[`EMAIL_${key}_HOST`] || process.env.EMAIL_HOST,
    port: Number(process.env[`EMAIL_${key}_PORT`] || process.env.EMAIL_PORT),
    secure: process.env[`EMAIL_${key}_SECURE`] === 'true',
    auth: {
      user: process.env[`EMAIL_${key}_USER`] || process.env.EMAIL_USER,
      pass: process.env[`EMAIL_${key}_PASSWORD`] || process.env.EMAIL_PASSWORD
    },
    from: process.env[`EMAIL_${key}_FROM`] || process.env.EMAIL_FROM
  };
}

async function sendEmail({
  to,
  subject,
  html,
  attachments = [],
  profile = process.env.NOTIFICATION_EMAIL_PROFILE || 'ninjacorp'
}) {
  console.log('📧 sendEmail called');
  console.log('📧 Profile:', profile);
  console.log('📧 To:', to);

  const config = getEmailConfig(profile);

  console.log('📧 SMTP Host:', config.host);
  console.log('📧 SMTP User:', config.auth.user);
  console.log('📧 From:', config.from);

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
    logger: true,
    debug: true
  });

  const info = await transporter.sendMail({
    from: config.from,
    to,
    subject: `${process.env.NOTIFICATION_EMAIL_SUBJECT_PREFIX || ''} ${subject}`,
    html,
    attachments,
  });

  console.log('📧 Email sent successfully:', info.messageId);
  return info;
}

module.exports = { sendEmail };
