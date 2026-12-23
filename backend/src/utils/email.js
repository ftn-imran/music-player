import nodemailer from 'nodemailer';
import ApiError from './ApiError.js';
import { escapeHtml } from './validators.js';

const createTransporter = () => {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS } = process.env;

  if (!EMAIL_HOST || !EMAIL_PORT || !EMAIL_USER || !EMAIL_PASS) {
    throw new ApiError(
      500,
      'Email server configuration is missing in backend .env'
    );
  }

  return nodemailer.createTransport({
    host: EMAIL_HOST,
    port: Number(EMAIL_PORT),
    secure: Number(EMAIL_PORT) === 465,
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
  });
};

export const sendOtpEmail = async ({ to, name, otp, purpose = 'verification' }) => {
  const transporter = createTransporter();
  const senderAddress = process.env.EMAIL_FROM;

  if (!senderAddress) {
    throw new ApiError(500, 'EMAIL_FROM is missing in backend .env');
  }

  const subject =
    purpose === 'reset'
      ? `${otp} is your SonicWave Password Reset Code`
      : `${otp} is your SonicWave Verification Code`;

  const heading =
    purpose === 'reset' ? 'Password Reset Request' : 'Verify Your Account';

  const safeName = escapeHtml(name || 'there');
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #081b29; color: #ffffff; padding: 32px; border-radius: 20px; border: 1px solid #007577;">
      <h2 style="color: #8bd377; margin-top: 0; letter-spacing: 0.5px;">SonicWave Music</h2>
      <h3 style="color: #ffffff; margin-bottom: 8px;">${heading}</h3>
      <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
        Hi ${safeName}, use the 6-digit verification code below to complete your ${
          purpose === 'reset' ? 'password reset' : 'account registration'
        }. This code expires in <strong>10 minutes</strong>.
      </p>
      <div style="margin: 24px 0; padding: 18px; background: #004558; border: 1px solid #24a67f; border-radius: 14px; text-align: center; font-size: 30px; font-weight: bold; letter-spacing: 10px; color: #f9f871;">
        ${otp}
      </div>
      <p style="color: #94a3b8; font-size: 12px; margin-bottom: 0;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"SonicWave Music" <${senderAddress}>`,
      to,
      subject,
      html,
    });
  } catch (smtpError) {
    console.error('SMTP Email Error:', smtpError.message);
    throw new ApiError(
      502,
      'Unable to deliver verification email right now. Please verify SMTP credentials in backend/.env.'
    );
  }
};