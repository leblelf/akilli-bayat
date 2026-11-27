import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Desktop command and JSON contract checks run against a disposable database.
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'isolated-desktop-access-secret-for-tests';
process.env.JWT_REFRESH_SECRET = 'isolated-desktop-refresh-secret-for-tests';
process.env.JWT_REFRESH_TTL_DAYS = '30';
const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri();
const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
await connectDatabase(process.env.MONGODB_URI);
const { app } = await import('../app.js');
const { User } = await import('../models/user.js');
const { issueSession } = await import('../services/auth-service.js');
const admin = await User.create({ firstName: 'Test', lastName: 'Yönetici',
  email: 'admin@example.com', role: 'superAdmin', passwordHash: await User.hashPassword('IsolatedTest123!') });
const { importWebsiteData } = await import('../services/municipality-website.js');
await importWebsiteData({
  profile: { name: 'Çorum Bayat Belediyesi', website: 'https://www.corumbayat.bel.tr/', phone: '03643813008' },
  syncedAt: new Date().toISOString(), warnings: [],
  resources: [{ title: 'Meclis Kararları', category: 'Kurumsal', url: 'https://www.corumbayat.bel.tr/meclis-kararlari' }],
  items: [{ type: 'news', title: 'Resmî haber denemesi', summary: 'Kaynak bağlantılı kayıt', body: 'Ayrıntılar kaynağında.',
    category: 'Resmî Belediye Sitesi', status: 'published', publishAt: '2026-10-19T11:32:00.000Z',
    source: { provider: 'municipalWebsite', url: 'https://www.corumbayat.bel.tr/haber/test' } }],
}, admin.id);
const server = await new Promise((resolve) => {
  const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
});
try {
  const session = await issueSession(admin, { headers: {}, ip: '127.0.0.1' }, { clientType: 'admin' });
  const project = fileURLToPath(new URL('../../../verification/DesktopSmoke/DesktopSmoke.csproj', import.meta.url));
  const exitCode = await new Promise((resolve, reject) => {
    const child = spawn('dotnet', ['run', '--project', project, '-c', 'Release'], {
      stdio: 'inherit',
      env: { ...process.env, AKILLI_BAYAT_API_URL: `http://127.0.0.1:${server.address().port}/api/`,
        AKILLI_BAYAT_ENABLE_LOCAL_DEV: '1', BAYAT_TEST_TOKEN: session.accessToken },
    });
    child.on('error', reject);
    child.on('exit', resolve);
  });
  process.exitCode = exitCode || 0;
} finally {
  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
  await mongo.stop();
}
