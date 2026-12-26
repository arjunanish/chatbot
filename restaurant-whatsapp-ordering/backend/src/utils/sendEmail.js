const nodemailer = require('nodemailer');

/**
 * Generate a readable plain-text fallback when callers only pass HTML.
 * @param {string} html
 * @returns {string}
 */
const htmlToPlainText = (html = '') =>
  String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|tr|br)\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();

/**
 * Send transactional email via Nodemailer (Gmail SMTP).
 * @param {{ to: string | string[], subject: string, html: string, text?: string }} options
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const emailUser = (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim();
  // Gmail App Passwords are 16 chars; strip spaces safely if pasted with spaces
  const rawPass = (process.env.EMAIL_PASS || process.env.SMTP_PASS || '').trim();
  const emailPass = rawPass.replace(/\s+/g, '');

  if (!emailUser || !emailPass) {
    const missingErr = new Error(
      'EMAIL_USER or EMAIL_PASS is missing in backend/.env. Cannot send email via Gmail SMTP.'
    );
    console.error('❌ [Nodemailer Config Error]:', missingErr.message);
    throw missingErr;
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: emailUser,
      pass: emailPass
    }
  });

  const plainTextFallback =
    typeof text === 'string' && text.trim().length > 0 ? text.trim() : htmlToPlainText(html);

  const mailOptions = {
    from: `"WP Bot Support" <${emailUser}>`,
    replyTo: emailUser,
    to,
    subject,
    text: plainTextFallback,
    html
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ [Nodemailer Email Sent]:', {
      messageId: info.messageId,
      accepted: info.accepted,
      rejected: info.rejected,
      response: info.response
    });
    return info;
  } catch (err) {
    console.error('❌ [Nodemailer Error]:', {
      message: err.message,
      code: err.code,
      responseCode: err.responseCode,
      response: err.response
    });
    throw err;
  }
};

module.exports = sendEmail;
