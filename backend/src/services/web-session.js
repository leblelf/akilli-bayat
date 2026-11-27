import { env } from '../config/env.js';
import { ApiError } from '../utils/api-error.js';
const name = '__Host-bayat-refresh';
const mode = '__Host-bayat-persistent';
const options = { httpOnly: true, secure: true, sameSite: 'strict', path: '/' };
export function readWebCookie(req, key = name) {
  const values = String(req.headers.cookie || '').split(';').map(s => s.trim()).filter(s => s.startsWith(key + '='));
  if (values.length !== 1) return '';
  try { return decodeURIComponent(values[0].slice(key.length + 1)); } catch { return ''; }
}
export function protectWebSession(req, _res, next) {
  if (!req.secure) return next(new ApiError(400, 'Kalıcı oturum için HTTPS gereklidir.', 'HTTPS_REQUIRED'));
  // A non-simple header plus an exact allowlisted Origin prevents login/refresh
  // CSRF. Never trust arbitrary X-Forwarded-Proto: Express uses the proxy allowlist.
  if (req.get('X-Bayat-Web') !== '1' || !env.corsOrigins.includes(req.get('Origin')) || req.get('Sec-Fetch-Site') === 'cross-site')
    return next(new ApiError(403, 'Güvenli tarayıcı kaynağı doğrulanamadı.', 'WEB_ORIGIN_REQUIRED'));
  next();
}
export function webResult(req, res, data, status = 200) {
  const { refreshToken, ...publicData } = data;
  if (refreshToken) {
    const persistent = req.body.remember === true || (req.body.remember === undefined && readWebCookie(req, mode) === '1');
    const settings = { ...options, ...(persistent ? { maxAge: env.refreshDays * 86400000 } : {}) };
    res.cookie(name, refreshToken, settings);
    res.cookie(mode, persistent ? '1' : '0', settings);
    publicData.webSession = true;
    publicData.persistent = persistent;
  }
  return res.status(status).json({ success: true, data: publicData });
}
export function clearWebSession(res) {
  res.clearCookie(name, options); res.clearCookie(mode, options);
}
