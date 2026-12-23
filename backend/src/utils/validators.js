import ApiError from './ApiError.js';

export const ALLOWED_EMAIL_DOMAINS = [
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'yahoo.com',
];

export const EMAIL_PROVIDER_ERROR =
  'Please use an address from Gmail, Outlook, Hotmail, Live, iCloud or Yahoo. We can only deliver to these providers reliably.';

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FULL_NAME_REGEX = /^[A-Za-z\s]+$/;

export const validateFullName = (name) => {
  const trimmed = String(name || '').trim();
  const alphaCount = trimmed.replace(/\s+/g, '').length;

  if (!trimmed || !FULL_NAME_REGEX.test(trimmed) || alphaCount < 5) {
    throw new ApiError(
      400,
      'Full Name must contain at least 5 alphabetic characters (A-Z, a-z, spaces allowed).'
    );
  }
  return trimmed;
};

export const validateAllowedEmail = (email) => {
  const normalized = String(email || '').toLowerCase().trim();
  if (!BASIC_EMAIL_REGEX.test(normalized)) {
    throw new ApiError(400, 'Please enter a valid email address.');
  }

  const domain = normalized.split('@')[1];
  if (!ALLOWED_EMAIL_DOMAINS.includes(domain)) {
    throw new ApiError(400, EMAIL_PROVIDER_ERROR);
  }

  return normalized;
};

export const validatePasswordStrength = (password) => {
  const raw = String(password || '');
  if (raw.length < 5) {
    throw new ApiError(400, 'Password must be at least 5 characters long.');
  }
  return raw;
};

export const escapeRegex = (value = '') =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');