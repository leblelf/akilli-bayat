// Ortak backend REST API istemcisi.
class AkilliBayatApi {
  constructor(baseUrl = localStorage.getItem('apiBaseUrl') || 'http://localhost:4000/api') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.refreshPromise = null;
  }
  get accessToken() { return sessionStorage.getItem('accessToken'); }
  setTokens(tokens) {
    if (tokens.accessToken) sessionStorage.setItem('accessToken', tokens.accessToken);
    if (tokens.refreshToken) localStorage.setItem('refreshToken', tokens.refreshToken);
  }
  clearTokens() {
    sessionStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  }
  hasSession() { return Boolean(this.accessToken || localStorage.getItem('refreshToken')); }
  async request(path, options = {}, retry = true) {
    const headers = new Headers(options.headers || {});
    if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    if (this.accessToken) headers.set('Authorization', `Bearer ${this.accessToken}`);
    let response;
    try { response = await fetch(`${this.baseUrl}${path}`, { ...options, headers }); }
    catch { throw new Error('İnternet bağlantınızı kontrol edin.'); }
    if (response.status === 401 && retry && localStorage.getItem('refreshToken')) {
      await this.refresh();
      return this.request(path, options, false);
    }
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(data?.message || 'Şu anda hizmete ulaşılamıyor.');
      error.code = data?.code;
      error.fields = data?.errors;
      error.status = response.status;
      throw error;
    }
    return data?.data ?? data;
  }
  register(payload) {
    return this.request('/auth/citizen/register', { method: 'POST', body: JSON.stringify(payload) })
      .then((result) => { this.setTokens(result); return result.user; });
  }
  login(identifier, password) {
    return this.request('/auth/citizen/login', {
      method: 'POST', body: JSON.stringify({ identifier, password }),
    }).then((result) => { this.setTokens(result); return result.user; });
  }
  async refresh() {
    if (this.refreshPromise) return this.refreshPromise;
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) throw new Error('Oturumunuzun süresi doldu.');
    this.refreshPromise = fetch(`${this.baseUrl}/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) {
        this.clearTokens();
        throw new Error('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.');
      }
      this.setTokens(body.data);
    }).finally(() => { this.refreshPromise = null; });
    return this.refreshPromise;
  }
  async logout() {
    const refreshToken = localStorage.getItem('refreshToken');
    try {
      if (refreshToken) await this.request('/auth/logout', {
        method: 'POST', body: JSON.stringify({ refreshToken }),
      }, false);
    } finally { this.clearTokens(); }
  }
  me() { return this.request('/auth/me'); }
  updateProfile(payload) {
    return this.request('/profile', { method: 'PATCH', body: JSON.stringify(payload) });
  }
  changePassword(currentPassword, newPassword) {
    return this.request('/profile/password', {
      method: 'PATCH', body: JSON.stringify({ currentPassword, newPassword }),
    });
  }
  deleteAccount(password) {
    return this.request('/profile', { method: 'DELETE', body: JSON.stringify({ password }) });
  }
  publicHome() { return this.request('/public/home'); }
  publicContent(filters = {}) {
    return this.request(`/public/content?${new URLSearchParams(filters)}`);
  }
  contentDetail(id) { return this.request(`/public/content/${encodeURIComponent(id)}`); }
  createRequest(payload) {
    return this.request('/requests', { method: 'POST', body: JSON.stringify(payload) });
  }
  myRequests(page = 1, filters = {}) {
    return this.request(`/requests/my?${new URLSearchParams({ page, limit: 20, ...filters })}`);
  }
  track(trackingNumber) {
    return this.request(`/requests/tracking/${encodeURIComponent(trackingNumber)}`);
  }
  requestDetail(id) { return this.request(`/requests/${encodeURIComponent(id)}`); }
  cancelRequest(id) { return this.request(`/requests/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
  rateRequest(id, rating, comment = '') {
    return this.request(`/requests/${encodeURIComponent(id)}/rating`, {
      method: 'POST', body: JSON.stringify({ rating, comment }),
    });
  }
  preferences() { return this.request('/citizen/preferences'); }
  updatePreferences(payload) {
    return this.request('/citizen/preferences', { method: 'PATCH', body: JSON.stringify(payload) });
  }
  registerDevice(token, platform = 'web') {
    return this.request('/citizen/devices', { method: 'POST', body: JSON.stringify({ token, platform }) });
  }
  unregisterDevice(token, platform = 'web') {
    return this.request('/citizen/devices', { method: 'DELETE', body: JSON.stringify({ token, platform }) });
  }
  favorites() { return this.request('/citizen/favorites'); }
  addFavorite(id) { return this.request(`/citizen/favorites/${encodeURIComponent(id)}`, { method: 'POST' }); }
  removeFavorite(id) { return this.request(`/citizen/favorites/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
  notifications() { return this.request('/citizen/notifications'); }
  answerSurvey(id, answers) {
    return this.request(`/citizen/surveys/${encodeURIComponent(id)}/respond`, {
      method: 'POST', body: JSON.stringify({ answers }),
    });
  }
}

const api = new AkilliBayatApi();
const offlineQueue = {
  key: 'akilli-bayat-offline-queue',
  list() {
    try { return JSON.parse(localStorage.getItem(this.key) || '[]'); }
    catch { return []; }
  },
  add(payload) {
    const items = this.list();
    if (!items.some((item) => item.clientRequestId === payload.clientRequestId)) {
      items.push({ payload, attempts: 0, queuedAt: new Date().toISOString() });
      localStorage.setItem(this.key, JSON.stringify(items));
    }
  },
  async flush() {
    if (!navigator.onLine || !api.accessToken) return;
    const remaining = [];
    for (const item of this.list()) {
      try { await api.createRequest(item.payload); }
      catch { remaining.push({ ...item, attempts: item.attempts + 1 }); }
    }
    localStorage.setItem(this.key, JSON.stringify(remaining));
  },
};
window.addEventListener('online', () => offlineQueue.flush());
