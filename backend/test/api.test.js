import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough';
process.env.JWT_REFRESH_TTL_DAYS = '30';

let mongo;
let request;
let connectDatabase;
let disconnectDatabase;

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 30000 },
  });
  process.env.MONGODB_URI = mongo.getUri();
  ({ connectDatabase, disconnectDatabase } = await import('../src/config/database.js'));
  const { app } = await import('../src/app.js');
  request = (await import('supertest')).default(app);
  await connectDatabase(process.env.MONGODB_URI);
});

after(async () => {
  if (disconnectDatabase) await disconnectDatabase();
  if (mongo) await mongo.stop();
});

describe('Akıllı Bayat API', () => {
  let accessToken;
  let refreshToken;
  let adminToken;
  let contentId;
  let requestId;
  let departmentId;
  let staffId;

  it('sağlık kontrolü döndürür', async () => {
    const response = await request.get('/api/health').expect(200);
    assert.equal(response.body.success, true);
  });

  it('vatandaş kaydı oluşturur', async () => {
    const response = await request.post('/api/auth/register').send({
      firstName: 'Ahmet',
      lastName: 'Yılmaz',
      email: 'ahmet@example.com',
      phone: '05321234567',
      password: 'Guvenli12345!',
    }).expect(201);
    accessToken = response.body.data.accessToken;
    refreshToken = response.body.data.refreshToken;
    assert.equal(response.body.data.user.role, 'citizen');
  });

  it('yetkisiz profil erişimini reddeder', async () => {
    await request.get('/api/profile').expect(401);
  });

  it('refresh tokenı döndürerek yeniler', async () => {
    const response = await request.post('/api/auth/refresh-token')
      .send({ refreshToken }).expect(200);
    assert.ok(response.body.data.accessToken);
    refreshToken = response.body.data.refreshToken;
  });

  it('benzersiz takip numarasıyla talep oluşturur', async () => {
    const response = await request.post('/api/requests')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        clientRequestId: '9b4e5ea4-a4ea-4f75-9397-46222f851d41',
        category: 'waterFault',
        title: 'Ana boruda su kaçağı',
        description: 'Cumhuriyet Caddesinde yoğun su kaçağı bulunuyor.',
        neighborhood: 'Cumhuriyet Mahallesi',
        address: 'Cumhuriyet Caddesi No: 14',
        latitude: 40.64,
        longitude: 34.26,
        urgency: 'high',
      }).expect(201);
    requestId = response.body.data._id;
    assert.match(response.body.data.trackingNumber, /^BYT-\d{4}-[A-Z0-9]{6}$/);
  });

  it('vatandaşın admin API erişimini reddeder', async () => {
    await request.get('/api/admin/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });

  it('superAdmin ile birim ve personel hesabı oluşturur', async () => {
    const { User } = await import('../src/models/user.js');
    await User.create({
      firstName: 'Sistem',
      lastName: 'Yöneticisi',
      email: 'yonetici@akillibayat.gov.tr',
      passwordHash: await User.hashPassword('GuvenliAdmin123!'),
      role: 'superAdmin',
    });
    const login = await request.post('/api/auth/admin/login').send({
      identifier: 'yonetici@akillibayat.gov.tr',
      password: 'GuvenliAdmin123!',
    }).expect(200);
    adminToken = login.body.data.accessToken;
    const department = await request.post('/api/admin/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Fen İşleri Müdürlüğü', code: 'FEN_ISLERI' })
      .expect(201);
    departmentId = department.body.data._id;
    const staff = await request.post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Mehmet',
        lastName: 'Personel',
        email: 'personel@akillibayat.gov.tr',
        password: 'GeciciParola123!',
        role: 'staff',
        department: department.body.data._id,
      }).expect(201);
    staffId = staff.body.data._id;
    assert.equal(staff.body.data.role, 'staff');
  });

  it('talebi müdürlüğe ve uygun personele atar', async () => {
    const updated = await request.patch(`/api/admin/requests/${requestId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'assigned',
        urgency: 'critical',
        department: departmentId,
        assignedStaff: staffId,
        note: 'Saha ekibi görevlendirildi.',
        citizenMessage: 'Ekibimiz talebiniz için yönlendirildi.',
      }).expect(200);
    assert.equal(updated.body.data.status, 'assigned');
    assert.equal(updated.body.data.urgency, 'critical');
    assert.equal(updated.body.data.assignedStaff, staffId);
  });

  it('yönetici yayınlanmış içerik oluşturur ve kamu API yayınlar', async () => {
    const created = await request.post('/api/admin/content')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: 'announcement',
        title: 'Planlı su kesintisi',
        summary: 'Cumhuriyet Mahallesinde bakım çalışması yapılacaktır.',
        body: 'Ekiplerimiz çalışma süresince sahada olacaktır.',
        status: 'published',
        neighborhood: 'Cumhuriyet Mahallesi',
      }).expect(201);
    contentId = created.body.data._id;

    const publicList = await request.get('/api/public/content?type=announcement').expect(200);
    assert.equal(publicList.body.data.length, 1);
    assert.equal(publicList.body.data[0].title, 'Planlı su kesintisi');
  });

  it('vatandaş bildirim tercihlerini ve favorilerini yönetir', async () => {
    const preferences = await request.patch('/api/citizen/preferences')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ agriculture: true, events: false })
      .expect(200);
    assert.equal(preferences.body.data.agriculture, true);

    await request.post(`/api/citizen/favorites/${contentId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    const favorites = await request.get('/api/citizen/favorites')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    assert.equal(favorites.body.data[0]._id, contentId);
  });

  it('kritik bildirim için açık onay ister ve onaylanınca kuyruğa alır', async () => {
    const payload = {
      title: 'Acil su uyarısı',
      message: 'Ana şebeke arızası nedeniyle su kullanımına dikkat ediniz.',
      target: 'all',
      isCritical: true,
    };
    const rejected = await request.post('/api/admin/notifications')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(409);
    assert.equal(rejected.body.code, 'CRITICAL_CONFIRMATION_REQUIRED');

    await request.post('/api/admin/notifications')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, confirmCritical: true })
      .expect(201);
    const inbox = await request.get('/api/citizen/notifications')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    assert.equal(inbox.body.data[0].title, 'Acil su uyarısı');
  });

  it('yönetim raporu gerçek özet verilerini döndürür', async () => {
    const report = await request.get('/api/admin/reports/summary')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(report.body.data.requestTotal, 1);
    assert.equal(report.body.data.citizenTotal, 1);
    assert.equal(report.body.data.contentTotal, 1);
  });

  it('müdürlüksüz personeli reddeder ve etkin müdürlükle hesabı günceller', async () => {
    await request.post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ firstName: 'Yeni', lastName: 'Personel', email: 'yeni@example.com',
        password: 'GeciciParola123!', role: 'staff', department: null }).expect(400);
    const created = await request.post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ firstName: 'Yeni', lastName: 'Personel', email: 'yeni@example.com',
        password: 'GeciciParola123!', role: 'staff', department: departmentId }).expect(201);
    const id = created.body.data._id;
    assert.equal(created.body.data.department._id, departmentId);
    const updated = await request.patch(`/api/admin/users/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ firstName: 'Güncel', lastName: 'Personel', email: 'guncel@example.com',
        department: departmentId, role: 'manager', isActive: false }).expect(200);
    assert.equal(updated.body.data.firstName, 'Güncel');
    assert.equal(updated.body.data.department._id, departmentId);
    assert.equal(updated.body.data.role, 'manager');
    assert.equal(updated.body.data.isActive, false);
    const list = await request.get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`).expect(200);
    assert.equal(list.body.data.find((user) => user._id === id).email, 'guncel@example.com');
  });

  it('iletişim bilgileri boş birden fazla vatandaş kaydeder ve düzenleme detayını korur', async () => {
    let citizenId;
    for (let i = 0; i < 2; i++) {
      const created = await request.post('/api/admin/citizens')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ firstName: 'Deneme', lastName: 'Vatandaş', neighborhood: 'Test Mahallesi',
          email: '', phone: '', address: 'Test Sokak No 1' }).expect(201);
      citizenId = created.body.data._id;
    }
    await request.patch(`/api/admin/citizens/${citizenId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ firstName: 'Düzenlenen', email: 'vatandas@example.com', phone: '05551112233',
        address: 'Yeni Sokak No 2', isActive: false }).expect(200);
    const detail = await request.get(`/api/admin/citizens/${citizenId}`)
      .set('Authorization', `Bearer ${adminToken}`).expect(200);
    assert.equal(detail.body.data.phone, '05551112233');
    assert.equal(detail.body.data.address, 'Yeni Sokak No 2');
    assert.equal(detail.body.data.firstName, 'Düzenlenen');
    assert.equal(detail.body.data.isActive, false);
    assert.equal(detail.body.data.passwordHash, undefined);
    await request.patch(`/api/admin/citizens/${citizenId}`)
      .set('Authorization', `Bearer ${adminToken}`).send({ email: '', phone: '' }).expect(200);
    const { User } = await import('../src/models/user.js');
    const saved = await User.findById(citizenId);
    assert.equal(saved.email, undefined);
    assert.equal(saved.phone, undefined);
    await request.get(`/api/admin/citizens/${citizenId}`)
      .set('Authorization', `Bearer ${accessToken}`).expect(403);
  });
});
