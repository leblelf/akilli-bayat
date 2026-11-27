import {cp,mkdir,readFile,writeFile,open} from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {parse} from 'dotenv';
import mongoose from 'mongoose';

const [mode,installedBackend,privateRoot]=process.argv.slice(2);
if(!['stage','backup'].includes(mode)||!path.isAbsolute(installedBackend||'')||!path.isAbsolute(privateRoot||''))throw new Error('Explicit local paths required.');
const config=parse(await readFile(path.join(installedBackend,'.env')));
const uri=new URL(config.MONGODB_URI);
if(uri.protocol!=='mongodb:'||!['127.0.0.1','localhost','[::1]'].includes(uri.hostname))throw new Error('Only this computer’s local MongoDB may be updated by this helper.');
const stage=path.join(privateRoot,'server');
await mkdir(privateRoot,{recursive:true,mode:0o700});
if(mode==='stage'){
  if((config.NODE_ENV||'development')==='production')throw new Error('Production deployment requires its own HTTPS/operator rollout.');
  for(const key of ['JWT_ACCESS_SECRET','JWT_REFRESH_SECRET'])if(!config[key]||Buffer.byteLength(config[key])<32||/replace|example|change.?me/iu.test(config[key]))throw new Error('Existing key needs a separate secure rotation plan: '+key);
  await mkdir(stage,{recursive:false,mode:0o700});
  for(const name of ['src','data','package.json','package-lock.json'])await cp(path.resolve(name),path.join(stage,name),{recursive:true,errorOnExist:true,force:false});
  delete config.BOOTSTRAP_ADMIN_PASSWORD;
  Object.assign(config,{API_HOST:'127.0.0.1',PORT:'4000',JWT_ACCESS_TTL:'10m',JWT_REFRESH_TTL_DAYS:'30',
    PRIVATE_STORAGE_PATH:path.join(privateRoot,'private-files'),SECURITY_ENCRYPTION_KEY:config.SECURITY_ENCRYPTION_KEY||crypto.randomBytes(32).toString('base64')});
  const envText=Object.entries(config).map(([key,value])=>key+'='+JSON.stringify(value)).join('\n')+'\n';
  await writeFile(path.join(stage,'.env'),envText,{flag:'wx',mode:0o600});
  console.log(JSON.stringify({staged:true,server:stage,localOnly:true,refreshDays:30,secretsPrinted:false}));
}else{
  const backup=path.join(privateRoot,'database-backup');await mkdir(backup,{recursive:false,mode:0o700});
  const db=await mongoose.createConnection(config.MONGODB_URI,{autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:5000}).asPromise();
  try{
    const report=[];
    for(const collection of await db.db.listCollections({},{nameOnly:true}).toArray()){
      if(collection.name.startsWith('system.'))continue;
      if(!/^[A-Za-z0-9_-]{1,120}$/u.test(collection.name))throw new Error('Unsupported collection name.');
      const coll=db.db.collection(collection.name),file=await open(path.join(backup,collection.name+'.bson'),'wx',0o600);let count=0;
      try{for await(const item of coll.find({})){await file.writeFile(mongoose.mongo.BSON.serialize(item));count++;}}finally{await file.close();}
      await writeFile(path.join(backup,collection.name+'.metadata.json'),JSON.stringify({indexes:await coll.indexes()}),{flag:'wx',mode:0o600});
      report.push({collection:collection.name,count});
    }
    await writeFile(path.join(backup,'manifest.json'),JSON.stringify({createdAt:new Date(),collections:report}),{flag:'wx',mode:0o600});
    console.log(JSON.stringify({backupComplete:true,collectionCount:report.length,documentCount:report.reduce((n,item)=>n+item.count,0)}));
  }finally{await db.close();}
}
