const REQUIRED_ENV_VARS = [
  'MONGO_URI',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'CLIENT_URL',
  'ADMIN_URL',
  'EMAIL_HOST',
  'EMAIL_PORT',
  'EMAIL_USER',
  'EMAIL_PASS',
  'EMAIL_FROM',
];

export const validateEnv = () => {
  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);

  const superEmail =
    process.env.SUPER_ADMIN_EMAIL || process.env.SUPERADMIN_EMAIL;
  const superPassword =
    process.env.SUPER_ADMIN_PASSWORD || process.env.SUPERADMIN_PASSWORD;

  if (!superEmail) missing.push('SUPER_ADMIN_EMAIL');
  if (!superPassword) missing.push('SUPER_ADMIN_PASSWORD');

  if (missing.length > 0) {
    console.error(
      `FATAL: Missing required environment variables in .env: ${missing.join(', ')}`
    );
    process.exit(1);
  }
};