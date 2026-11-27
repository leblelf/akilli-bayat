import assert from 'node:assert/strict';
import { before, after, describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
let mongo, connection, fixtureEnv;
const script = fileURLToPath(new URL('../src/scripts/migrate-security-indexes.js', import.meta.url));
function migrate(args = [], extra = {}) {
  return spawnSync(process.execPath, [script, ...args], { env: { ...fixtureEnv, ...extra }, encoding:'utf8', timeout:30000, windowsHide:true });
}
before(async()=>{
  mongo=await MongoMemoryServer.create();
  connection=await mongoose.createConnection(mongo.getUri(),{autoIndex:false,autoCreate:false}).asPromise();
  fixtureEnv={...process.env,NODE_ENV:'test',DOTENV_CONFIG_PATH:'__isolated_no_env__',MONGODB_URI:mongo.getUri(),
    JWT_ACCESS_SECRET:'migration-test-access-secret-not-production',JWT_REFRESH_SECRET:'migration-test-refresh-secret-not-production',
    JWT_ACCESS_TTL:'10m',JWT_REFRESH_TTL_DAYS:'30',TRUSTED_PROXY_IPS:'',TRUST_PROXY:'0',MFA_REQUIRED_ROLES:'',
    CONFIRM_SECURITY_INDEX_MIGRATION:''};
});
after(async()=>{if(connection)await connection.close();if(mongo)await mongo.stop();});
describe('Güvenlik migration güvenliği (yalnız geçici veritabanı)',()=>{
  it('preview boş veritabanında koleksiyon veya index oluşturmaz',async()=>{
    assert.equal((await connection.db.listCollections().toArray()).length,0);
    const result=migrate();assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).dryRun,true);
    assert.equal((await connection.db.listCollections().toArray()).length,0);
  });
  it('apply açık operatör onayı olmadan başlamaz',async()=>{
    const result=migrate(['--apply']);assert.notEqual(result.status,0);
    assert.equal((await connection.db.listCollections().toArray()).length,0);
  });
  it('onaylı additive index kurulumu kayıt oluşturmadan çalışır ve yinelenebilir',async()=>{
    for(let attempt=0;attempt<2;attempt++){
      const result=migrate(['--apply'],{CONFIRM_SECURITY_INDEX_MIGRATION:'yes'});assert.equal(result.status,0,result.stderr);
      const report=JSON.parse(result.stdout);assert.equal(report.dryRun,false);assert.equal(report.report.length,7);
    }
    const names=(await connection.db.listCollections().toArray()).map(item=>item.name);
    assert.ok(names.includes('authsessions'));assert.ok(names.includes('notificationreceipts'));
    for(const name of names)assert.equal(await connection.db.collection(name).countDocuments(),0);
  });
});
