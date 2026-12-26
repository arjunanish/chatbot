const sendEmail = require('../utils/sendEmail');

const sendPasswordResetEmail = async (toEmail, resetUrl, recipientName = 'User') => {
  const safeName = String(recipientName || 'User').replace(/[<>]/g, '').trim() || 'User';

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; padding: 28px 16px; color: #1e293b;">
      <div style="max-width: 500px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 28px;">
        <p style="margin: 0 0 6px; font-size: 12px; font-weight: 600; color: #64748b; letter-spacing: 0.4px; text-transform: uppercase;">
          WP Bot Support
        </p>
        <h2 style="margin: 0 0 18px; font-size: 20px; font-weight: 700; color: #0f172a;">
          Reset your password
        </h2>

        <p style="margin: 0 0 14px; font-size: 15px; line-height: 1.6; color: #334155;">
          Hi ${safeName},
        </p>
        <p style="margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #475569;">
          We received a request to reset the password for your WP Bot admin account. Use the button below to choose a new password.
        </p>

        <div style="margin: 24px 0;">
          <a
            href="${resetUrl}"
            target="_blank"
            rel="noopener noreferrer"
            style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 24px; border-radius: 8px;"
          >
            Reset Password
          </a>
        </div>

        <p style="margin: 0 0 14px; font-size: 13px; line-height: 1.5; color: #64748b;">
          This link is valid for 15 minutes. If you did not request a password reset, you can ignore this email and your password will remain unchanged.
        </p>

        <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid #e2e8f0;">
          <p style="margin: 0 0 6px; font-size: 12px; color: #64748b;">
            If the button does not work, copy and paste this URL into your browser:
          </p>
          <p style="margin: 0; word-break: break-all; font-size: 12px; color: #2563eb;">
            ${resetUrl}
          </p>
        </div>
      </div>
    </div>
  `;

  const text = [
    `Hi ${safeName},`,
    '',
    'We received a request to reset the password for your WP Bot admin account.',
    'Open the link below within 15 minutes to set a new password:',
    resetUrl,
    '',
    'If you did not request a password reset, you can ignore this email and your password will remain unchanged.',
    '',
    'WP Bot Support'
  ].join('\n');

  return await sendEmail({
    to: toEmail,
    subject: 'Reset your password - WP Bot',
    text,
    html
  });
};

module.exports = {
  sendPasswordResetEmail
};
