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
  const missing = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key] || !String(process.env[key]).trim()
  );

  const superEmail = (
    process.env.SUPER_ADMIN_EMAIL ||
    process.env.SUPERADMIN_EMAIL ||
    ''
  ).trim();
  const superPassword = (
    process.env.SUPER_ADMIN_PASSWORD ||
    process.env.SUPERADMIN_PASSWORD ||
    ''
  ).trim();

  if (!superEmail) missing.push('SUPER_ADMIN_EMAIL');
  if (!superPassword) missing.push('SUPER_ADMIN_PASSWORD');

  if (missing.length > 0) {
    console.error(
      `FATAL: Missing or blank required environment variables in .env: ${missing.join(', ')}`
    );
    process.exit(1);
  }

  const emailPort = Number(process.env.EMAIL_PORT);
  if (!Number.isInteger(emailPort) || emailPort <= 0 || emailPort > 65535) {
    console.error('FATAL: EMAIL_PORT must be a valid port number (1-65535).');
    process.exit(1);
  }

  const accessSecret = String(process.env.JWT_ACCESS_SECRET).trim();
  const refreshSecret = String(process.env.JWT_REFRESH_SECRET).trim();

  if (accessSecret === refreshSecret) {
    console.error(
      'FATAL: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different values.'
    );
    process.exit(1);
  }

  const isProd = process.env.NODE_ENV === 'production';
  if (accessSecret.length < 32 || refreshSecret.length < 32) {
    const msg =
      'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must each be at least 32 characters long.';
    if (isProd) {
      console.error(`FATAL: ${msg}`);
      process.exit(1);
    } else {
      console.warn(`WARNING: ${msg}`);
    }
  }

  if (process.env.TRUST_PROXY_HOPS !== undefined && process.env.TRUST_PROXY_HOPS !== '') {
    const hops = Number(process.env.TRUST_PROXY_HOPS);
    if (!Number.isInteger(hops) || hops < 0 || hops > 10) {
      console.error('FATAL: TRUST_PROXY_HOPS must be an integer between 0 and 10.');
      process.exit(1);
    }
  }

  const rawBaseUrl = String(process.env.BASE_URL || '').trim();
  if (rawBaseUrl) {
    let parsedBase;
    try {
      parsedBase = new URL(rawBaseUrl);
    } catch {
      console.error('FATAL: BASE_URL must be a valid http(s) URL.');
      process.exit(1);
    }
    if (!['http:', 'https:'].includes(parsedBase.protocol)) {
      console.error('FATAL: BASE_URL must use http:// or https:// protocol.');
      process.exit(1);
    }
    if (isProd && ['localhost', '127.0.0.1'].includes(parsedBase.hostname)) {
      console.warn(
        'WARNING: BASE_URL points to localhost in production. Set it to your public HTTPS API origin (e.g. https://api.yourdomain.com).'
      );
    }
  } else if (isProd) {
    console.warn(
      'WARNING: BASE_URL is not set in production. Local /uploads/... media URLs may not normalize to your public HTTPS API origin.'
    );
  }
};