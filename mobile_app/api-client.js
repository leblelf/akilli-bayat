// Ortak backend REST API istemcisi.
class AkilliBayatApi {
  constructor(baseUrl = document.querySelector('meta[name="api-base-url"]')?.content ||
    (['localhost','127.0.0.1','[::1]'].includes(location.hostname) ? 'http://127.0.0.1:4000/api/v1' : '/api/v1')) {
    const endpoint = new URL(baseUrl, location.href);
    const local = ['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname);
    const pieces=endpoint.hostname.split('.').map(Number);
    const privateLan=pieces.length===4&&pieces.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&
      (pieces[0]===10||(pieces[0]===172&&pieces[1]>=16&&pieces[1]<=31)||(pieces[0]===192&&pieces[1]===168));
    const explicitLocalDemo=document.querySelector('meta[name="bayat-mode"]')?.content==='connected-demo'&&
      endpoint.origin===location.origin&&endpoint.port==='4188'&&(privateLan||local);
    if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash ||
        (endpoint.protocol !== 'https:' && !(endpoint.protocol==='http:'&&(explicitLocalDemo||local && ['localhost','127.0.0.1','[::1]'].includes(location.hostname)))))
      throw new Error('Güvenli API adresi yapılandırılmalı.');
    this.baseUrl = endpoint.href.replace(/\/$/, '');
    this.webSession = endpoint.protocol === 'https:' && endpoint.origin === location.origin;
    // Eski sürümün kalıcı token ve kişisel çevrimdışı kuyruğunu güvenli sürüme taşımayın.
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('akilli-bayat-offline-queue');
    const previous = sessionStorage.getItem('apiEndpoint');
    if (previous && previous !== this.baseUrl) this.clearTokens();
    sessionStorage.setItem('apiEndpoint', this.baseUrl);
    this.refreshPromise = null;
  }
  get accessToken() { return sessionStorage.getItem('accessToken'); }
  setTokens(tokens) {
    if (tokens.accessToken) sessionStorage.setItem('accessToken', tokens.accessToken);
    if (tokens.webSession) {
      localStorage.setItem('bayat-web-session', this.baseUrl);
      sessionStorage.removeItem('refreshToken');
    } else if (tokens.refreshToken) sessionStorage.setItem('refreshToken', tokens.refreshToken);
  }
  clearTokens() {
    sessionStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    sessionStorage.removeItem('refreshToken');
    localStorage.removeItem('bayat-web-session');
  }
  hasSession() { return Boolean(this.accessToken || sessionStorage.getItem('refreshToken') || this.webSession && localStorage.getItem('bayat-web-session') === this.baseUrl); }
  async request(path, options = {}, retry = true) {
    const {returnEnvelope,...fetchOptions}=options;
    const headers = new Headers(options.headers || {});
    headers.set('Accept-Language', document.documentElement.lang || 'tr');
    if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    if (this.accessToken) headers.set('Authorization', `Bearer ${this.accessToken}`);
    if (this.webSession) headers.set('X-Bayat-Web', '1');
    let response;
    try { response = await fetch(`${this.baseUrl}${path}`, { ...fetchOptions, headers, credentials: this.webSession ? 'same-origin' : 'omit', cache: 'no-store', signal: options.signal || AbortSignal.timeout(20000) }); }
    catch { throw new Error('İnternet bağlantınızı kontrol edin.'); }
    if (response.status === 401 && retry && this.hasSession() && !/\/auth\/(web\/)?(citizen\/(login|register)|admin\/login|mfa\/verify|refresh-token)/.test(path)) {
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
    return returnEnvelope?data:(data?.data ?? data);
  }
  register(payload) {
    return this.request(this.webSession ? '/auth/web/citizen/register' : '/auth/citizen/register', { method: 'POST', body: JSON.stringify(payload) }, false)
      .then((result) => { this.setTokens(result); return result.user; });
  }
  login(identifier, password, remember = false) {
    return this.request(this.webSession ? '/auth/web/citizen/login' : '/auth/citizen/login', {
      method: 'POST', body: JSON.stringify({ identifier, password, ...(this.webSession ? { remember } : {}) }),
    }, false).then(async (result) => {
      if (result.mfaRequired) {
        const code = prompt('Doğrulama uygulamanızdaki kod veya kurtarma kodu:');
        if (!code) throw new Error('İki aşamalı doğrulama iptal edildi.');
        result = await this.request(this.webSession ? '/auth/web/mfa/verify' : '/auth/mfa/verify', { method: 'POST', body: JSON.stringify({ challengeToken: result.challengeToken, code, ...(this.webSession ? { remember } : {}) }) }, false);
      }
      this.setTokens(result); return result.user;
    });
  }
  async refresh() {
    if (this.refreshPromise) return this.refreshPromise;
    const refreshToken = sessionStorage.getItem('refreshToken');
    if (!refreshToken && !this.webSession) throw new Error('Oturumunuzun süresi doldu.');
    const rotate = () => fetch(`${this.baseUrl}/auth/${this.webSession ? 'web/' : ''}refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(this.webSession ? { 'X-Bayat-Web': '1' } : {}) },
      body: JSON.stringify(this.webSession ? {} : { refreshToken }),
      cache: 'no-store', credentials: this.webSession ? 'same-origin' : 'omit', signal: AbortSignal.timeout(20000),
    }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) {
        this.clearTokens();
        throw new Error('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.');
      }
      this.setTokens(body.data);
    });
    // Tabs share the HttpOnly cookie. Serialize rotations across tabs so that
    // simultaneous refreshes do not trigger the server's replay protection.
    this.refreshPromise = (this.webSession && globalThis.navigator?.locks
      ? navigator.locks.request('bayat-refresh:' + this.baseUrl, rotate) : rotate())
      .finally(() => { this.refreshPromise = null; });
    return this.refreshPromise;
  }
  async logout() {
    const refreshToken = sessionStorage.getItem('refreshToken');
    try {
      if (refreshToken || this.webSession) await this.request(this.webSession ? '/auth/web/logout' : '/auth/logout', {
        method: 'POST', body: JSON.stringify(this.webSession ? {} : { refreshToken }),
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
    }).then(result => { this.setTokens(result); return result; });
  }
  deleteAccount(password) {
    return this.request('/profile', { method: 'DELETE', body: JSON.stringify({ password }) });
  }
  publicHome() { return this.request('/public/home'); }
  addresses() { return this.request('/public/addresses'); }
  municipality() { return this.request('/public/municipality'); }
  publicContent(filters = {}) {
    return this.request(`/${this.hasSession()?'citizen':'public'}/content?${new URLSearchParams(filters)}`);
  }
  contentDetail(id) { return this.request(`/${this.hasSession()?'citizen':'public'}/content/${encodeURIComponent(id)}`); }
  createRequest(payload) {
    return this.request('/requests', { method: 'POST', body: JSON.stringify(payload) });
  }
  async myRequests(page = null, filters = {}) {
    if(page!==null)return this.request(`/requests/my?${new URLSearchParams({ page, limit: 50, ...filters })}`);
    const all=[];
    for(let current=1;current<=100;current++){
      const result=await this.request(`/requests/my?${new URLSearchParams({page:current,limit:50,...filters})}`,{returnEnvelope:true});
      const items=result?.data||[];all.push(...items);
      if(!result?.meta?.pages||current>=result.meta.pages)return all;
    }
    throw new Error('Başvuru listesi çok büyük. Daha dar bir durum/kategori filtresiyle tekrar deneyin.');
  }
  track(trackingNumber) {
    return this.request(`/requests/tracking/${encodeURIComponent(trackingNumber.trim().toUpperCase())}`);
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
  markAllRead() { return this.request('/citizen/notifications/read-all', { method: 'POST' }); }
  markRead(id) { return this.request(`/citizen/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }); }
  forgotPassword(identifier) { return this.request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ identifier }) }, false); }
  resetPassword(token, newPassword) { return this.request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword }) }, false); }
  uploadAttachment(id, file) {
    const body = new FormData(); body.append('file', file);
    return this.request(`/requests/${encodeURIComponent(id)}/attachments`, { method: 'POST', body });
  }
  attachments(id) { return this.request(`/requests/${encodeURIComponent(id)}/attachments`); }
  deleteAttachment(id) { return this.request(`/files/${encodeURIComponent(id)}`, { method:'DELETE' }); }
  async downloadAttachment(id, retry = true) {
    const response = await fetch(`${this.baseUrl}/files/${encodeURIComponent(id)}/download`, {
      headers: { Authorization: `Bearer ${this.accessToken}` }, cache:'no-store', credentials:'omit', signal:AbortSignal.timeout(20000),
    });
    if (response.status===401 && retry) { await this.refresh(); return this.downloadAttachment(id,false); }
    if (!response.ok) { const body=await response.json().catch(()=>null); throw new Error(body?.message||'Dosya indirilemedi.'); }
    if (Number(response.headers.get('content-length')||0)>10485760) throw new Error('Dosya boyut sınırını aşıyor.');
    const blob=await response.blob(); if(blob.size>10485760)throw new Error('Dosya boyut sınırını aşıyor.');
    return blob;
  }
  answerSurvey(id, answers) {
    return this.request(`/citizen/surveys/${encodeURIComponent(id)}/respond`, {
      method: 'POST', body: JSON.stringify({ answers }),
    });
  }
}

const api = document.querySelector('meta[name="bayat-mode"]')?.content === 'prototype' && window.BayatPrototypeApi
  ? new window.BayatPrototypeApi() : new AkilliBayatApi();
const offlineQueue = {
  key: 'akilli-bayat-offline-queue',
  list() {
    try { return JSON.parse(localStorage.getItem(this.key) || '[]'); }
    catch { return []; }
  },
  add(payload) {
    const items = this.list();
    if (!items.some((item) => item.payload?.clientRequestId === payload.clientRequestId)) {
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
// Personal drafts are deliberately not auto-submitted from old browser storage.
