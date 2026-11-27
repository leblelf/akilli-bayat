// Explicit demo-only adapter. It never makes network requests or writes live tokens.
class BayatPrototypeApi {
  isPrototype = true;
  key = 'bayat-mobile-presentation-v1';
  constructor() {
    try { const saved=JSON.parse(localStorage.getItem(this.key)); this.data=saved?.version===1?saved:window.createBayatPrototypeData(); }
    catch { this.data=window.createBayatPrototypeData(); }
  }
  copy(value) { return JSON.parse(JSON.stringify(value)); }
  save() { try { localStorage.setItem(this.key,JSON.stringify(this.data)); } catch { throw new Error('Demo depolaması dolu. Sunum verisini sıfırlayın.'); } }
  requireSession() { if(!this.hasSession())throw new Error('Önce demo hesabıyla giriş yapın.'); }
  hasSession() { return this.data.signedIn; }
  get accessToken() { return this.hasSession()?'demo-only-not-a-real-token':null; }
  clearTokens() { this.data.signedIn=false;this.save(); }
  async login(identifier,password) { if(identifier.trim().toLowerCase()!=='sunum@bayat.demo'||password!=='BayatDemo2026!')throw new Error('Demo girişi: sunum@bayat.demo / BayatDemo2026!');this.data.signedIn=true;this.save();return this.copy(this.data.user); }
  async register(values) { if(!values.firstName?.trim()||!values.lastName?.trim())throw new Error('Ad ve soyad gerekli.');const {password,...profile}=values;Object.assign(this.data.user,profile);this.data.signedIn=true;this.save();return this.copy(this.data.user); }
  async me() { this.requireSession();return this.copy(this.data.user); }
  async logout() { this.clearTokens(); }
  async refresh() { this.requireSession(); }
  async updateProfile(values) { this.requireSession();for(const key of ['firstName','lastName','phone','neighborhood','address'])if(typeof values[key]==='string')this.data.user[key]=values[key].trim().slice(0,400);this.save();return this.copy(this.data.user); }
  async changePassword() { throw new Error('Demo hesabının ortak giriş bilgileri değiştirilemez. Canlı sürümde güvenli parola API’si kullanılır.'); }
  async forgotPassword() { throw new Error('Demo e-posta göndermez. Demo hesabıyla devam edin. Canlıda e-posta sağlayıcısı gerekir.'); }
  async resetPassword() { throw new Error('Parola kurtarma sunum ortamında dış servise bağlı değildir.'); }
  async deleteAccount() { this.requireSession();this.data=window.createBayatPrototypeData();this.save();await this.fileStore('clear');return {demoReset:true}; }
  async publicHome() { return Object.fromEntries(['announcement','news','event','emergency'].map(type=>[type,this.copy(this.data.contents.filter(c=>c.type===type))])); }
  async publicContent(filters={}) { return this.copy(this.data.contents.filter(c=>(!filters.type||c.type===filters.type)&&(!filters.search||(c.title+' '+c.summary).toLocaleLowerCase('tr').includes(filters.search.toLocaleLowerCase('tr'))))); }
  async contentDetail(id) { const item=this.data.contents.find(c=>c._id===id);if(!item)throw new Error('İçerik bulunamadı.');return this.copy(item); }
  async municipality() { return {name:'Çorum Bayat Belediyesi',mayorName:'Sunum ortamı',address:'Bayat / Çorum · örnek hizmet rehberi',phone:'Doğrulanmış iletişim için resmî site',email:'',resources:[{title:'Bayat Belediyesi resmî web sitesi',category:'Kurumsal',url:'https://www.corumbayat.bel.tr/'},{title:'e-Belediye',category:'Hizmetler',url:'https://online.corumbayat.bel.tr/'}]}; }
  async myRequests(page=1,filters={}) { this.requireSession();return this.copy(this.data.requests.filter(r=>!filters.status||r.status===filters.status)); }
  async requestDetail(id) { this.requireSession();const item=this.data.requests.find(r=>r._id===id);if(!item)throw new Error('Başvuru bulunamadı.');return this.copy(item); }
  async track(number) { this.requireSession();const item=this.data.requests.find(r=>r.trackingNumber.toLowerCase()===number.trim().toLowerCase());if(!item)throw new Error('Bu takip numarasıyla başvuru bulunamadı.');return this.copy(item); }
  async createRequest(values) {
    this.requireSession();const old=this.data.requests.find(r=>r.clientRequestId===values.clientRequestId);if(old)return this.copy(old);
    if(values.title?.trim().length<5||values.description?.trim().length<10||!values.address?.trim()||!Number.isFinite(values.latitude)||!Number.isFinite(values.longitude))throw new Error('Başlık, açıklama, adres ve konum bilgilerini kontrol edin.');
    const number=++this.data.counter,now=new Date().toISOString();
    const row={...this.copy(values),_id:'demo-r'+number,trackingNumber:'DEMO-BYT-'+String(number).padStart(3,'0'),status:'received',createdAt:now,updatedAt:now,history:[{status:'received',changedAt:now,note:'Yalnız bu cihazdaki sunum verisine kaydedildi.'}]};
    this.data.requests.unshift(row);this.notice('Başvurunuz kaydedildi',row.trackingNumber+' demo ortamına kaydedildi.','/requests/'+row._id);this.save();return this.copy(row);
  }
  notice(title,message,linkedPage) { this.data.notifications.unshift({_id:'notice-'+crypto.randomUUID(),title,message,linkedPage,isRead:false,createdAt:new Date().toISOString()}); }
  async addresses() { return ['Merkez','Cumhuriyet','Yeni Mahalle','Yatukcu','Tepe Mahallesi'].map((name,i)=>({_id:'demo-n'+i,name,streets:[{_id:'demo-s'+i,name:'Örnek Sokak '+(i+1)}]})); }
  async advanceRequest(id) {
    this.requireSession();const row=this.data.requests.find(r=>r._id===id);if(!row)throw new Error('Kayıt bulunamadı.');
    const states=['received','underReview','assigned','inProgress','completed'],next=states[states.indexOf(row.status)+1];
    if(!next||!states.includes(row.status))throw new Error('Bu başvurunun süreci sona ermiş.');
    row.status=next;row.updatedAt=new Date().toISOString();row.history.push({status:next,changedAt:row.updatedAt,note:'Sunum kontrolünden örnek aşama ilerletildi.'});this.notice('Başvuru durumu güncellendi',row.trackingNumber+' için yeni süreç adımı.','/requests/'+id);this.save();return this.copy(row);
  }
  async cancelRequest(id) { this.requireSession();const row=this.data.requests.find(r=>r._id===id);if(!row||!['received','underReview'].includes(row.status))throw new Error('Yalnız inceleme öncesindeki başvurular iptal edilebilir.');row.status='cancelled';row.history.push({status:'cancelled',changedAt:new Date().toISOString(),note:'Vatandaş tarafından iptal edildi.'});this.save();return this.copy(row); }
  async rateRequest(id,rating,comment='') { const row=this.data.requests.find(r=>r._id===id);this.requireSession();if(row?.status!=='completed'||!Number.isInteger(rating)||rating<1||rating>5)throw new Error('Tamamlanan başvuruyu 1–5 puanla değerlendirin.');if(row.rating)throw new Error('Bu başvuruyu daha önce değerlendirdiniz.');row.rating={value:rating,comment};this.save();return this.copy(row.rating); }
  async preferences() { this.requireSession();return this.copy(this.data.preferences); }
  async updatePreferences(values) { this.requireSession();Object.assign(this.data.preferences,values);this.save();return this.copy(this.data.preferences); }
  async favorites() { this.requireSession();return this.copy(this.data.contents.filter(c=>this.data.favorites.includes(c._id))); }
  async addFavorite(id) { this.requireSession();await this.contentDetail(id);if(!this.data.favorites.includes(id))this.data.favorites.push(id);this.save(); }
  async removeFavorite(id) { this.requireSession();this.data.favorites=this.data.favorites.filter(x=>x!==id);this.save(); }
  async notifications() { this.requireSession();return this.copy(this.data.notifications); }
  async markAllRead() { this.requireSession();this.data.notifications.forEach(n=>n.isRead=true);this.save(); }
  async markRead(id) { this.requireSession();const n=this.data.notifications.find(n=>n._id===id);if(n)n.isRead=true;this.save(); }
  async answerSurvey(id,answers) { this.requireSession();const survey=await this.contentDetail(id);if(survey.type!=='survey')throw new Error('Anket bulunamadı.');if(this.data.surveyAnswers[id])throw new Error('Bu ankete daha önce katıldınız.');for(const q of survey.details.questions){const answer=answers.find(a=>a.questionId===q.id);if(!answer||!q.options.includes(answer.value))throw new Error('Tüm soruları yanıtlayın.');}this.data.surveyAnswers[id]=this.copy(answers);this.save();return {recorded:true}; }
  async fileStore(action,id,file) { return new Promise((resolve,reject)=>{const open=indexedDB.open('bayat-mobile-demo-files',1);open.onupgradeneeded=()=>open.result.createObjectStore('files');open.onerror=()=>reject(new Error('Demo dosya depolaması açılamadı.'));open.onsuccess=()=>{const db=open.result,tx=db.transaction('files',action==='get'?'readonly':'readwrite'),store=tx.objectStore('files');const req=action==='get'?store.get(id):action==='put'?store.put(file,id):action==='clear'?store.clear():store.delete(id);tx.oncomplete=()=>{db.close();resolve(req.result);};tx.onerror=()=>{db.close();reject(new Error('Dosya depolanamadı.'));};};}); }
  async uploadAttachment(id,file) { await this.requestDetail(id);if(!['image/png','image/jpeg','application/pdf'].includes(file.type)||file.size>10485760)throw new Error('En fazla 10 MB JPG, PNG veya PDF seçin.');if(this.data.files.filter(f=>f.requestId===id).length>=5)throw new Error('En fazla 5 ek yüklenebilir.');const key='demo-file-'+crypto.randomUUID();await this.fileStore('put',key,file);const meta={_id:key,requestId:id,originalName:file.name,size:file.size,mimeType:file.type,scanStatus:'demo',demo:true};this.data.files.push(meta);this.save();return this.copy(meta); }
  async attachments(id) { await this.requestDetail(id);return this.copy(this.data.files.filter(f=>f.requestId===id)); }
  async downloadAttachment(id) { this.requireSession();if(!this.data.files.some(f=>f._id===id))throw new Error('Dosya bulunamadı.');const file=await this.fileStore('get',id);if(!file)throw new Error('Dosya bu cihazda bulunamadı.');return file; }
  async deleteAttachment(id) { this.requireSession();await this.fileStore('delete',id);this.data.files=this.data.files.filter(f=>f._id!==id);this.save(); }
  async resetDemo() { this.data=window.createBayatPrototypeData();this.save();await this.fileStore('clear'); }
}
window.BayatPrototypeApi=BayatPrototypeApi;
