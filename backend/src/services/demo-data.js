import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { User } from '../models/user.js';
import { Department } from '../models/department.js';
import { Neighborhood } from '../models/neighborhood.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { ContentItem } from '../models/content-item.js';
import { OperationRecord } from '../models/operation-record.js';
import { NotificationCampaign } from '../models/notification-campaign.js';
import { AuditLog } from '../models/audit-log.js';

export const DEMO_DATABASE = 'akilli_bayat_demo_v270';
export const DEMO_COUNTS = { users: 40, departments: 15, applications: 150, requests: 200, incoming: 100, outgoing: 100,
  tasks: 120, announcements: 25, events: 20, surveys: 10, animals: 50, veterinary: 75, agriculture: 30, tourism: 30, notifications: 150, audit: 300 };
const oid = (group, index) => new mongoose.Types.ObjectId(crypto.createHash('sha256').update(`bayat-demo-v270:${group}:${index}`).digest('hex').slice(0, 24));
const labels = ['Fen İşleri', 'Temizlik İşleri', 'Park ve Bahçeler', 'Veteriner İşleri', 'Zabıta', 'Yazı İşleri', 'Mali Hizmetler', 'İnsan Kaynakları', 'Kültür ve Sosyal İşler', 'Tarım Hizmetleri', 'Turizm Hizmetleri', 'Su ve Kanalizasyon', 'İmar', 'Destek Hizmetleri', 'Bilgi İşlem'];
const neighborhoods = ['Merkez', 'Cumhuriyet', 'Yeni Mahalle', 'Yatukcu', 'Tepe Mahallesi'];
const dateFor = (index, anchor) => new Date(anchor.getTime() - (index % 180) * 86400000 - (index % 24) * 3600000);
export function assertDemoDatabase() {
  if (process.env.AKILLI_BAYAT_DEMO !== '1' || process.env.NODE_ENV === 'production' || mongoose.connection.name !== DEMO_DATABASE ||
      !['127.0.0.1', 'localhost', '::1'].includes(mongoose.connection.host))
    throw new Error('Demo seed yalnız açıkça etkin, yerel ve ayrı akilli_bayat_demo_v270 veritabanında çalışır.');
}
export function makeDemoAccounts() {
  const roles = ['superAdmin', 'president', 'vicePresident', ...Array(15).fill('manager'), ...Array(15).fill('staff'), 'registry', 'receptionist', 'auditor', 'readOnly', 'citizen', 'citizen', 'citizen'];
  return roles.map((role, index) => ({ index, role, email: `demo.${String(index + 1).padStart(2, '0')}@bayat.example.invalid`, password: crypto.randomBytes(24).toString('base64url') + 'Aa1!' }));
}
async function insertOnce(model, records) {
  if (!records.length) return;
  // No deleteMany/dropDatabase, no replacement of a presenter's edits on reseed.
  await model.bulkWrite(records.map(record => ({ updateOne: { filter: { _id: record._id }, update: { $setOnInsert: record }, upsert: true, timestamps: false } })), { ordered: true });
}
export async function seedDemo(accounts, anchor = new Date()) {
  assertDemoDatabase();
  if (accounts.length !== 40 || accounts.some(account => !account.password || !account.email.endsWith('@bayat.example.invalid'))) throw new Error('Demo hesap dosyası geçersiz.');
  const allModels = [User, Department, Neighborhood, MunicipalityRequest, ContentItem, OperationRecord, NotificationCampaign, AuditLog];
  await Promise.all(allModels.map(model => model.init()));
  const departments = labels.map((name, i) => ({ _id: oid('department', i), name: `${name} Müdürlüğü — Demo`, code: `DEMO_${i + 1}`, manager: oid('user', i + 3), isActive: true, deletedAt: null, createdAt: dateFor(180, anchor), updatedAt: anchor }));
  await insertOnce(Department, departments);
  const existingUsers = new Set((await User.find({ _id: { $in: accounts.map(a => oid('user', a.index)) } }).select('_id')).map(user => String(user._id)));
  const users = [];
  for (const account of accounts) {
    const i = account.index, departmentIndex = i >= 3 && i <= 17 ? i - 3 : i >= 18 && i <= 32 ? i - 18 : i === 33 ? 5 : 0;
    if (existingUsers.has(String(oid('user', i)))) continue;
    users.push({ _id: oid('user', i), firstName: 'Demo', lastName: `${account.role} ${String(i + 1).padStart(2, '0')}`, email: account.email,
      role: account.role, department: departments[departmentIndex]._id, managedDepartments: account.role === 'vicePresident' ? departments.slice(0, 6).map(d => d._id) : [],
      passwordHash: await User.hashPassword(account.password), isActive: true, mustChangePassword: account.role !== 'citizen',
      neighborhood: neighborhoods[i % 5], deletedAt: null, createdAt: dateFor(i, anchor), updatedAt: anchor });
  }
  await insertOnce(User, users);
  await insertOnce(Neighborhood, neighborhoods.map((name, i) => ({ _id: oid('neighborhood', i), name, city: 'Çorum', district: 'Bayat', isActive: true, deletedAt: null,
    center: { latitude: 40.642577 + i * .002, longitude: 34.258556 + i * .002 }, streets: [{ name: `Örnek Sokak ${i + 1}`, isActive: true }] })));
  const requests = [];
  const categories = ['roadDamage', 'garbageNotCollected', 'parks', 'injuredAnimal', 'other', 'waterFault'];
  const requestTitles = ['Yol yüzeyinde bakım talebi', 'Çöp konteyneri yenileme', 'Park aydınlatma ve bakım', 'Yaralı hayvan bildirimi', 'Kaldırım işgali bildirimi', 'İçme suyu hattı arızası'];
  const statuses = ['received', 'underReview', 'assigned', 'inProgress', 'completed', 'rejected'];
  for (let i = 0; i < 200; i++) {
    const createdAt = dateFor(i, anchor), status = statuses[i % statuses.length], d = i % 15;
    requests.push({ _id: oid('request', i), clientRequestId: `demo-${i}`, trackingNumber: `BYT-DEMO-${String(i + 1).padStart(5, '0')}`,
      citizen: oid('user', 37 + i % 3), category: categories[i % 6], title: requestTitles[i % 6], description: `DEMO — ÖRNEK VERİ. ${requestTitles[i % 6]}. Belediye sunumu için hazırlanmış kurgusal kayıt ${i + 1}.`,
      neighborhood: neighborhoods[i % 5], address: `Örnek Sokak No ${1 + i % 80} — gerçek adres değildir`,
      location: { type: 'Point', coordinates: [34.258556 + Math.sin(i * 2.4) * .018, 40.642577 + Math.cos(i * 1.8) * .012] },
      department: departments[d]._id, assignedStaff: oid('user', 18 + d), status, urgency: ['low', 'medium', 'high', 'critical'][i % 4],
      history: [{ status: 'received', changedBy: oid('user', 37 + i % 3), changedAt: createdAt, publicNote: 'Demo başvuru oluşturuldu.' }, { status, changedBy: oid('user', 3 + d), changedAt: new Date(createdAt.getTime() + 2 * 3600000), publicNote: 'Demo işlem durumu güncellendi.' }],
      completedAt: status === 'completed' ? new Date(createdAt.getTime() + (4 + i % 36) * 3600000) : null, deletedAt: null, createdAt, updatedAt: anchor });
  }
  await insertOnce(MunicipalityRequest, requests);
  const operations = [];
  const quantities = { application: 150, incoming: 100, outgoing: 100, task: 120, animal: 50, veterinary: 75, agriculture: 30, tourism: 30 };
  const titles = { application: 'Vatandaş hizmet başvurusu', incoming: 'Gelen kurum yazısı', outgoing: 'Giden cevap yazısı', task: 'Saha bakım görevi', animal: 'Sokak hayvanı takip kaydı', veterinary: 'Veterinerlik uygulaması', agriculture: 'Üretici destek hizmeti', tourism: 'Ziyaret noktası' };
  for (const [kind, amount] of Object.entries(quantities)) for (let i = 0; i < amount; i++) {
    const d = ['animal', 'veterinary'].includes(kind) ? 3 : kind === 'agriculture' ? 9 : kind === 'tourism' ? 10 : i % 15;
    const createdAt = dateFor(i, anchor), status = ['draft', 'pending', 'inProgress', 'completed', 'rejected'][i % 5];
    let details;
    if (kind === 'application') details = { applicant: String(oid('user', 37 + i % 3)), subject: ['Sosyal hizmet', 'Altyapı', 'Bilgi edinme'][i % 3], channel: ['desk', 'phone', 'online'][i % 3] };
    if (['incoming', 'outgoing'].includes(kind)) details = { correspondent: `Kurgusal Kurum ${i % 12 + 1}`, externalNumber: `DEMO-KRM-${i + 1}`, documentDate: createdAt.toISOString(), confidentiality: 'normal' };
    if (kind === 'task') details = { workType: ['Yol bakımı', 'Temizlik', 'Park düzenleme'][i % 3], requestId: String(oid('request', i)), estimatedHours: 2 + i % 12 };
    if (kind === 'animal') details = { species: i % 2 ? 'cat' : 'dog', sex: i % 2 ? 'female' : 'male', health: 'Demo muayene ve bakım takibi', tag: `DEMO-HAY-${i + 1}`, adoption: ['care', 'available', 'adopted', 'released'][i % 4] };
    if (kind === 'veterinary') details = { animalId: String(oid('animal', i % 50)), procedure: ['examination', 'vaccination', 'sterilization', 'treatment'][i % 4], performedAt: createdAt.toISOString(), outcome: 'Kurgusal uygulama — gerçek tedavi kaydı değildir.' };
    if (kind === 'agriculture') details = { serviceType: ['consultation', 'grant', 'irrigation', 'inspection'][i % 4], crop: ['Buğday', 'Arpa', 'Nohut'][i % 3], hectares: 1 + i / 10, supportAmount: i % 4 === 1 ? 1000 + i * 50 : 0 };
    if (kind === 'tourism') details = { category: ['nature', 'history', 'culture'][i % 3], latitude: 40.642577 + (i % 10) * .001, longitude: 34.258556 + (i % 6) * .001, visitingHours: '09.00–17.00 (demo)', accessible: i % 2 === 0 };
    operations.push({ _id: oid(kind, i), demoKey: `${kind}:${i}`, number: `DEMO-${kind.toUpperCase()}-${String(i + 1).padStart(4, '0')}`, kind,
      title: `${titles[kind]} ${i + 1}`, description: `DEMO — ÖRNEK VERİ. ${titles[kind]}; ${labels[d]} birimine bağlı kurgusal belediye iş süreci.`,
      department: departments[d]._id, assignedStaff: oid('user', 18 + d), createdBy: oid('user', 33), priority: ['normal', 'high', 'critical'][i % 3],
      neighborhood: neighborhoods[i % 5], status, dueAt: new Date(createdAt.getTime() + (3 + i % 10) * 86400000), details,
      approvals: ['pending', 'completed', 'rejected'].includes(status) ? [{ approver: oid('user', 3 + d), label: 'Müdür onayı', status: status === 'completed' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending', note: status === 'rejected' ? 'Demo: eksik belge nedeniyle iade.' : '', at: status === 'pending' ? undefined : anchor }] : [],
      history: [{ action: 'created', actor: oid('user', 33), note: 'Kurgusal demo kaydı oluşturuldu.', at: createdAt }, { action: status, actor: oid('user', 3 + d), note: 'Demo senaryosunun başlangıç durumu.', at: anchor }],
      revision: 0, completedAt: status === 'completed' ? new Date(createdAt.getTime() + 86400000) : null, createdAt, updatedAt: anchor });
  }
  await insertOnce(OperationRecord, operations);
  const contents = [];
  for (const [type, count] of [['announcement', 25], ['event', 20], ['survey', 10]]) for (let i = 0; i < count; i++) {
    const createdAt = dateFor(i, anchor);
    contents.push({ _id: oid(type, i), type, title: `Demo ${type === 'event' ? 'Etkinlik' : type === 'survey' ? 'Anket' : 'Duyuru'} ${i + 1}`, summary: 'Belediye sunumu için kurgusal içerik.',
      body: 'DEMO — ÖRNEK VERİ. Bu içerik vatandaşlara yayımlanmaz; gerçek belediye duyurusu değildir.', status: i % 5 === 0 ? 'draft' : 'published', targetAudience: 'all',
      publishAt: createdAt, startAt: new Date(anchor.getTime() + (i - 10) * 86400000), endAt: new Date(anchor.getTime() + (i - 9) * 86400000),
      details: type === 'event' ? { capacity: 20 + i * 5, registered: 0, venue: `Demo salon ${i + 1}` } : type === 'survey' ? { question: 'Hangi hizmete öncelik verilmeli?', options: ['Yol', 'Park', 'Temizlik'] } : {},
      createdBy: oid('user', 0), deletedAt: null, createdAt, updatedAt: anchor });
  }
  await insertOnce(ContentItem, contents);
  await insertOnce(NotificationCampaign, Array.from({ length: 150 }, (_, i) => ({ _id: oid('notification', i), title: `Demo iş bildirimi ${i + 1}`, message: 'DEMO — ÖRNEK VERİ. Harici SMS/e-posta/push gönderilmedi.', target: i % 2 ? 'users' : 'staff', users: [oid('user', 18 + i % 15)],
    status: 'queued', provider: 'demo-local-outbox', scheduledAt: dateFor(i, anchor), createdBy: oid('user', 0), deletedAt: null, createdAt: dateFor(i, anchor), updatedAt: anchor })));
  await insertOnce(AuditLog, Array.from({ length: 300 }, (_, i) => ({ _id: oid('audit', i), actor: oid('user', 3 + i % 30), action: ['demo.request.created', 'demo.operation.assigned', 'demo.operation.approved'][i % 3], resourceType: 'MunicipalityRequest', resourceId: oid('request', i % 200), after: { demo: true, explanation: 'Kurgusal başlangıç işlem geçmişi.' }, createdAt: dateFor(i, anchor), updatedAt: anchor })));
  return demoInventory();
}
export async function demoInventory() {
  assertDemoDatabase();
  const counts = { users: await User.countDocuments(), departments: await Department.countDocuments(), requests: await MunicipalityRequest.countDocuments(),
    notifications: await NotificationCampaign.countDocuments(), audit: await AuditLog.countDocuments() };
  for (const [key, kind] of Object.entries({ applications: 'application', incoming: 'incoming', outgoing: 'outgoing', tasks: 'task', animals: 'animal', veterinary: 'veterinary', agriculture: 'agriculture', tourism: 'tourism' })) counts[key] = await OperationRecord.countDocuments({ kind });
  for (const [key, type] of Object.entries({ announcements: 'announcement', events: 'event', surveys: 'survey' })) counts[key] = await ContentItem.countDocuments({ type });
  return { demo: true, database: DEMO_DATABASE, counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}
