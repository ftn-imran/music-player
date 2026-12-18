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

export const validateFullNameClient = (name) => {
  const trimmed = String(name || '').trim();
  const alphaCount = trimmed.replace(/\s+/g, '').length;

  if (!trimmed) return 'Full Name is required.';
  if (!FULL_NAME_REGEX.test(trimmed)) {
    return 'Full Name may only contain alphabetic characters (A-Z, a-z) and spaces.';
  }
  if (alphaCount < 5) {
    return 'Full Name must contain at least 5 alphabetic characters.';
  }
  return '';
};

export const validateAllowedEmailClient = (email) => {
  const normalized = String(email || '').toLowerCase().trim();
  if (!normalized || !BASIC_EMAIL_REGEX.test(normalized)) {
    return 'Please enter a valid email address.';
  }
  const domain = normalized.split('@')[1];
  if (!ALLOWED_EMAIL_DOMAINS.includes(domain)) {
    return EMAIL_PROVIDER_ERROR;
  }
  return '';
};

export const validatePasswordClient = (password) => {
  const raw = String(password || '');
  if (raw.length < 5) {
    return 'Password must be at least 5 characters long.';
  }
  return '';
};