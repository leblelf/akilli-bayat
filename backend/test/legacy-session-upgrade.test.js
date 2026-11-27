import assert from 'node:assert/strict';
import {before,after,it} from 'node:test';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import {MongoMemoryServer} from 'mongodb-memory-server';
Object.assign(process.env,{NODE_ENV:'test',DOTENV_CONFIG_PATH:'__isolated_no_env__',JWT_ACCESS_SECRET:'legacy-upgrade-access-secret-for-fixtures',JWT_REFRESH_SECRET:'legacy-upgrade-refresh-secret-for-fixtures',JWT_ACCESS_TTL:'10m',JWT_REFRESH_TTL_DAYS:'30',MFA_REQUIRED_ROLES:''});
let mongo,disconnect,User,RefreshToken,AuthSession,inspect,upgrade;
before(async()=>{mongo=await MongoMemoryServer.create();process.env.MONGODB_URI=mongo.getUri();const db=await import('../src/config/database.js');await db.connectDatabase();disconnect=db.disconnectDatabase;
  ({User}=await import('../src/models/user.js'));({RefreshToken}=await import('../src/models/refresh-token.js'));({AuthSession}=await import('../src/models/auth-session.js'));
  ({inspectLegacySession:inspect,upgradeLegacySession:upgrade}=await import('../src/services/legacy-session-upgrade.js'));
});
after(async()=>{if(disconnect)await disconnect();if(mongo)await mongo.stop();});
async function fixture(values={},options={}){
 const user=await User.create({firstName:'Local',lastName:'Fixture',passwordHash:'not-used-for-login',role:'superAdmin',...values});const id=crypto.randomUUID();
 const token=jwt.sign({sub:user.id,jti:id,type:'refresh'},process.env.JWT_REFRESH_SECRET,{algorithm:'HS256',issuer:'akilli-bayat-api',expiresIn:options.expired?'-1s':'1d'});
 await RefreshToken.collection.insertOne({_id:id,user:user._id,tokenHash:crypto.createHash('sha256').update(token).digest('hex'),expiresAt:new Date(Date.now()+86400000),revokedAt:options.revoked?new Date():null});return{user,token};
}
it('inspect verifies a live signed record without creating sessions',async()=>{const f=await fixture();assert.equal((await inspect(f.token)).user.id,f.user.id);assert.equal(await AuthSession.countDocuments(),0);});
it('invalid, expired, revoked and disabled credentials cannot migrate',async()=>{await assert.rejects(inspect('not-a-token'));for(const [user,options]of [[{}, {expired:true}],[{}, {revoked:true}],[{isActive:false},{}]]){const f=await fixture(user,options);await assert.rejects(upgrade(f.token));}});
it('MFA cannot be bypassed by local upgrade',async()=>{const f=await fixture({mfaEnabled:true});await assert.rejects(upgrade(f.token),error=>error.code==='MFA_REAUTH_REQUIRED');});
it('one-time concurrent upgrade preserves account and password-change policy',async()=>{const f=await fixture({mustChangePassword:true});const results=await Promise.allSettled([upgrade(f.token),upgrade(f.token)]);assert.equal(results.filter(item=>item.status==='fulfilled').length,1);const tokens=results.find(item=>item.status==='fulfilled').value;assert.equal(tokens.user.mustChangePassword,true);assert.ok(tokens.accessToken);assert.equal(await AuthSession.countDocuments({user:f.user.id}),1);await assert.rejects(upgrade(f.token));});
