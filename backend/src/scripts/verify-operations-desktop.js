import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
Object.assign(process.env, { NODE_ENV: 'test', DOTENV_CONFIG_PATH: '__no_real_environment__', AKILLI_BAYAT_DEMO: '1', JWT_ACCESS_SECRET: 'isolated-desktop-operation-access-123456', JWT_REFRESH_SECRET: 'isolated-desktop-operation-refresh-123456', MFA_REQUIRED_ROLES: '', MONGODB_TLS: '0' });
const mongo = await MongoMemoryServer.create(); process.env.MONGODB_URI = mongo.getUri('akilli_bayat_demo_v270');
const { connectDatabase, disconnectDatabase } = await import('../config/database.js'); await connectDatabase();
let server;
try {
  const { seedDemo, makeDemoAccounts } = await import('../services/demo-data.js'); const accounts = makeDemoAccounts(); await seedDemo(accounts);
  const { app } = await import('../app.js'); server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  const project = fileURLToPath(new URL('../../../verification/OperationsSmoke/OperationsSmoke.csproj', import.meta.url));
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.env.BAYAT_TEST_DOTNET || 'dotnet', ['run', '--project', project, '-c', 'Release'], { windowsHide: true, stdio: 'inherit', env: { ...process.env, AKILLI_BAYAT_DEMO: '0', AKILLI_BAYAT_API_URL: `http://127.0.0.1:${server.address().port}/api/v1/`, AKILLI_BAYAT_ENABLE_LOCAL_DEV: '1', BAYAT_OPERATION_TEST_ACCOUNTS: JSON.stringify(accounts) } }); child.once('error', reject); child.once('exit', resolve);
  }); process.exitCode = code || 0;
} finally { if (server) await new Promise(resolve => server.close(resolve)); await disconnectDatabase(); await mongo.stop(); }
