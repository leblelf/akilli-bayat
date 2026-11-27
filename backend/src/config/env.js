import 'dotenv/config';
import path from 'node:path';

const list = (value) => (value || '').split(',').map((item) => item.trim()).filter(Boolean);
const number = (key, fallback, minimum, maximum) => {
  const value = Number(process.env[key] ?? fallback);
  if (!Number.isInteger(value) || value < minimum || value > maximum) throw new Error('Geçersiz yapılandırma: ' + key);
  return value;
};
const production = process.env.NODE_ENV === 'production';
const test = process.env.NODE_ENV === 'test';
const demo = process.env.AKILLI_BAYAT_DEMO === '1';
const malwareScannerKind = process.env.MALWARE_SCANNER_KIND || 'clamscan';
if (!['clamscan', 'defender'].includes(malwareScannerKind)) throw new Error('MALWARE_SCANNER_KIND clamscan veya defender olmalıdır.');
if (demo && production) throw new Error('Demo modu üretimde etkinleştirilemez.');
const accessTtl = process.env.JWT_ACCESS_TTL || '10m';
if (!/^([1-9]|1[0-5])m$/u.test(accessTtl)) throw new Error('JWT_ACCESS_TTL 1m–15m aralığında olmalıdır.');
const origins = list(process.env.CORS_ORIGINS);
for (const origin of origins) {
  let parsed;
  try { parsed = new URL(origin); } catch { throw new Error('CORS origin geçersiz.'); }
  if (parsed.origin !== origin || !['http:', 'https:'].includes(parsed.protocol) ||
      (production && parsed.protocol !== 'https:')) throw new Error('CORS origin tam ve güvenli bir origin olmalıdır.');
}
const required = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
if (!test) for (const key of required) if (!process.env[key]) throw new Error('Eksik ortam değişkeni: ' + key);
if (!test) {
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    if (Buffer.byteLength(process.env[key]) < 32 || /replace|example|change.?me/iu.test(process.env[key]))
      throw new Error('Güçlü ve rastgele bir secret gerekli: ' + key);
  }
  if (process.env.JWT_ACCESS_SECRET === process.env.JWT_REFRESH_SECRET) throw new Error('Access ve refresh secret farklı olmalıdır.');
}
const publicApiOrigin = process.env.PUBLIC_API_ORIGIN || '';
const trustedProxies = list(process.env.TRUSTED_PROXY_IPS);
if (process.env.TRUST_PROXY === '1' && trustedProxies.length === 0)
  throw new Error('TRUST_PROXY yerine açık TRUSTED_PROXY_IPS allowlist kullanın.');
if (production) {
  let parsedOrigin;
  try { parsedOrigin = new URL(publicApiOrigin); } catch { throw new Error('Üretimde HTTPS PUBLIC_API_ORIGIN gerekli.'); }
  if (parsedOrigin.protocol !== 'https:' || parsedOrigin.origin !== publicApiOrigin || parsedOrigin.username || parsedOrigin.password)
    throw new Error('Üretimde tam HTTPS PUBLIC_API_ORIGIN gerekli.');
  if (origins.length === 0) throw new Error('Üretimde CORS_ORIGINS allowlist gerekli.');
  if (!/^mongodb(?:\+srv)?:\/\/[^/@]+:[^/@]+@/u.test(process.env.MONGODB_URI))
    throw new Error('Üretimde ayrı kimlik doğrulamalı MongoDB uygulama hesabı gerekli.');
  if (!process.env.MONGODB_URI.startsWith('mongodb+srv:') &&
      !/[?&](?:tls|ssl)=true(?:&|$)/iu.test(process.env.MONGODB_URI) && process.env.MONGODB_TLS !== '1')
    throw new Error('Üretimde MongoDB TLS bağlantısı gerekli.');
}
const securityKey = process.env.SECURITY_ENCRYPTION_KEY || '';
if (securityKey && Buffer.from(securityKey, 'base64').length !== 32)
  throw new Error('SECURITY_ENCRYPTION_KEY base64 kodlu 32 byte olmalıdır.');
const mfaRequiredRoles = list(process.env.MFA_REQUIRED_ROLES ?? (production ? 'superAdmin,president,vicePresident' : ''));
if (mfaRequiredRoles.some((role) => !['superAdmin','president','vicePresident','manager','staff','mukhtar','registry','receptionist','readOnly','auditor'].includes(role)))
  throw new Error('MFA_REQUIRED_ROLES geçersiz rol içeriyor.');
if (production && mfaRequiredRoles.length && !securityKey) throw new Error('MFA için SECURITY_ENCRYPTION_KEY gerekli.');

const passkeyOrigin = process.env.PASSKEY_ORIGIN || '';
const passkeyRpId = process.env.PASSKEY_RP_ID || '';
if (passkeyOrigin || passkeyRpId) {
  const parsed = new URL(passkeyOrigin);
  if (parsed.protocol !== 'https:' || parsed.origin !== passkeyOrigin || parsed.hostname !== passkeyRpId || !origins.includes(passkeyOrigin))
    throw new Error('Passkey için CORS listesinde tam HTTPS origin ve aynı hostname RP ID gerekli.');
}
const push = { publicKey: process.env.WEB_PUSH_PUBLIC_KEY || '', privateKey: process.env.WEB_PUSH_PRIVATE_KEY || '', subject: process.env.WEB_PUSH_SUBJECT || '' };
if (push.publicKey || push.privateKey || push.subject) {
  if (!/^[\w-]{87}$/.test(push.publicKey) || !/^[\w-]{43}$/.test(push.privateKey) || !/^(mailto:|https:\/\/)/.test(push.subject))
    throw new Error('Web push VAPID anahtarları ve iletişim adresi birlikte yapılandırılmalı.');
}

export const env = {
  demo,
  nodeEnv: process.env.NODE_ENV || 'development',
  host: process.env.API_HOST || '127.0.0.1',
  port: number('PORT', 4000, 1, 65535),
  mongoUri: process.env.MONGODB_URI,
  mongoTls: process.env.MONGODB_TLS === '1',
  accessSecret: process.env.JWT_ACCESS_SECRET, refreshSecret: process.env.JWT_REFRESH_SECRET,
  jwtIssuer: 'akilli-bayat-api', jwtAudience: 'akilli-bayat-clients',
  accessAudience: 'akilli-bayat-access', refreshAudience: 'akilli-bayat-refresh',
  accessTtl, refreshDays: number('JWT_REFRESH_TTL_DAYS', 30, 1, 90),
  corsOrigins: origins, trustedProxies, trustProxy: trustedProxies.length ? trustedProxies : false,
  requireHttps: production, publicApiOrigin,
  securityKey, mfaRequiredRoles, passwordMinLength: 12,
  passkeyOrigin, passkeyRpId, push,
  passwordResetTtlMinutes: number('PASSWORD_RESET_TTL_MINUTES', 15, 5, 30),
  resetPublicUrl: process.env.PASSWORD_RESET_URL || '',
  mailProvider: process.env.MAIL_PROVIDER || '',
  smtp: { host: process.env.SMTP_HOST || '', port: number('SMTP_PORT', 587, 1, 65535),
    secure: process.env.SMTP_SECURE === '1', user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '', from: process.env.SMTP_FROM || '', requireTLS: true },
  dbQueryTimeoutMs: number('DB_QUERY_TIMEOUT_MS', 5000, 500, 30000),
  storageRoot: path.resolve(process.env.PRIVATE_STORAGE_PATH || path.join(process.cwd(), 'private-storage')),
  maxUploadBytes: number('MAX_UPLOAD_BYTES', 10485760, 1024, 20971520),
  malwareScanner: process.env.MALWARE_SCANNER_PATH || '',
  malwareScannerKind,
};
