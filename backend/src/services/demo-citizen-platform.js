import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { assertDemoDatabase } from './demo-data.js';
import { User } from '../models/user.js';
import { Department } from '../models/department.js';
import { ContentItem } from '../models/content-item.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { BookingSlot, BookingClaim, CitizenDelivery, DemoPayment } from '../models/citizen-platform.js';
const oid=(group,index)=>new mongoose.Types.ObjectId(crypto.createHash('sha256').update(`bayat-citizen-platform:${group}:${index}`).digest('hex').slice(0,24));
export function makeCitizenDemoAccounts(){return Array.from({length:47},(_,i)=>({index:i,email:`citizen.platform.${i+1}@bayat.example.invalid`,password:crypto.randomBytes(24).toString('base64url')+'Aa1!'}));}
const insertOnce=(Model,rows)=>rows.length?Model.bulkWrite(rows.map(row=>({updateOne:{filter:{_id:row._id},update:{$setOnInsert:row},upsert:true,timestamps:false}}))):Promise.resolve();
export async function seedCitizenPlatform(accounts,anchor=new Date()){
  assertDemoDatabase();
  if(accounts.length!==47||accounts.some(a=>!a.password||!a.email.endsWith('@bayat.example.invalid')))throw new Error('Vatandaş demo hesap dosyası geçersiz.');
  const before={citizens:await User.countDocuments({role:'citizen'}),requests:await MunicipalityRequest.countDocuments(),slots:await BookingSlot.countDocuments()};
  await Promise.all([BookingSlot,BookingClaim,CitizenDelivery,DemoPayment].map(m=>m.init()));
  const admin=await User.findOne({role:'superAdmin',email:/@bayat\.example\.invalid$/}),departments=await Department.find({code:/^DEMO_/}).sort({code:1});
  if(!admin||!departments.length)throw new Error('Önce temel demo verisi kurulmalı.');
  const neighborhoods=['Merkez','Cumhuriyet','Yeni Mahalle','Yatukcu','Tepe Mahallesi'];
  for(const a of accounts)if(!await User.exists({_id:oid('citizen',a.index)}))await User.create({_id:oid('citizen',a.index),firstName:'Kurgusal',lastName:`Vatandaş ${a.index+1}`,email:a.email,passwordHash:await User.hashPassword(a.password),role:'citizen',language:'tr',neighborhood:neighborhoods[a.index%5],isActive:true});
  const citizens=await User.find({role:'citizen',email:/@bayat\.example\.invalid$/,deletedAt:null}).sort({_id:1});
  const future=(i)=>{const date=new Date(anchor);for(let day=0;day<=Math.floor(i/5);day++){do{date.setUTCDate(date.getUTCDate()+1);}while([0,6].includes(date.getUTCDay()));}date.setUTCHours(6+Math.floor((i%5)/2),(i%2)*30,0,0);return date;};
  const content=[];
  for(const [type,target] of [['announcement',40],['event',30],['survey',20]]){
    const existing=await ContentItem.countDocuments({type});
    for(let i=0;i<target;i++){if(i>=Math.max(0,target-existing))break;const key=`${type}:${existing+i}`;const starts=future(100+i);
      content.push({_id:oid('content',key),type,title:`Kurgusal ${type==='event'?'Etkinlik':type==='survey'?'Anket':'Duyuru'} ${existing+i+1}`,summary:'Sunum için üretilen kurgusal içerik.',body:'DEMO — Gerçek belediye duyurusu veya hizmet taahhüdü değildir.',status:'published',publishAt:anchor,startAt:starts,endAt:new Date(starts.getTime()+30*86400000),targetAudience:'all',createdBy:admin._id,location:{type:'Point',coordinates:[34.258556+i*.0001,40.642577+i*.0001]},details:type==='survey'?{anonymous:i%2===1,showResults:true,questions:[{id:'priority',title:'Öncelikli hizmetler hangileri?',type:'multiple',options:['Yol','Park','Temizlik']},{id:'rating',title:'Sunumu kaç puanla değerlendirirsiniz?',type:'rating',min:1,max:5},{id:'comment',title:'Öneriniz nedir?',type:'text'}]}:type==='event'?{capacity:30}: {},createdAt:anchor,updatedAt:anchor});
    }
  }
  await insertOnce(ContentItem,content);
  const complaints=[];
  for(let i=0;i<100;i++)complaints.push({_id:oid('complaint',i),clientRequestId:`platform-complaint-${i}`,trackingNumber:`BYT-${anchor.getUTCFullYear()}-C${String(i).padStart(5,'0')}`,citizen:citizens[i%citizens.length]._id,category:['roadDamage','cleaning','parks','waterFault'][i%4],subcategory:'Şikâyet',title:`Kurgusal hizmet şikâyeti ${i+1}`,description:'DEMO — ÖRNEK VERİ. Tamamen kurgusal şikâyet ve süreç takibi kaydı.',neighborhood:neighborhoods[i%5],address:`Örnek Sokak ${i%5+1}, kurgusal adres`,department:departments[i%departments.length]._id,status:['received','underReview','inProgress','completed','rejected'][i%5],location:{type:'Point',coordinates:[34.258556+(i%10)*.0002,40.642577+(i%10)*.0002]},history:[{status:'received',changedBy:citizens[i%citizens.length]._id,changedAt:anchor},{status:['received','underReview','inProgress','completed','rejected'][i%5],changedBy:admin._id,changedAt:anchor}],createdAt:anchor,updatedAt:anchor});
  await insertOnce(MunicipalityRequest,complaints);
  // Unique department per day/time prevents overlapping weekend-rollover slots.
  for(let i=0;i<50;i++){
    const id=oid('slot',i);if(await BookingSlot.exists({_id:id}))continue;
    const startAt=future(i),citizen=citizens[i%citizens.length],code=crypto.randomBytes(18).toString('base64url');
    const slot=await BookingSlot.create({_id:id,kind:'appointment',title:`Demo vatandaş görüşmesi ${i+1}`,department:departments[i%departments.length]._id,startAt,endAt:new Date(startAt.getTime()+1800000),capacity:5,demo:true,createdBy:admin._id,reservations:[{citizen:citizen._id,code,state:'booked'}]});
    await BookingClaim.updateOne({citizen:citizen._id,startAt},{$setOnInsert:{citizen:citizen._id,startAt,slot:slot._id,code}},{upsert:true});
  }
  const events=await ContentItem.find({type:'event',status:'published',startAt:{$gt:anchor}}).limit(30);
  for(const [i,event] of events.entries())if(!await BookingSlot.exists({content:event._id,kind:'event'}))await BookingSlot.create({_id:oid('event-slot',event.id),kind:'event',content:event._id,title:event.title,department:departments[i%departments.length]._id,startAt:event.startAt,endAt:new Date(event.startAt.getTime()+1800000),capacity:30,demo:true,createdBy:admin._id});
  await insertOnce(CitizenDelivery,Array.from({length:200},(_,i)=>({_id:oid('delivery',i),citizen:citizens[i%citizens.length]._id,title:`Kurgusal vatandaş bildirimi ${i+1}`,message:'Sunum kaydı — gerçek e-posta, SMS veya push gönderilmedi.',channel:'inApp',status:'delivered',provider:'demo-database',eventKey:`platform-demo:${i}`,createdAt:anchor,updatedAt:anchor,scheduledAt:anchor})));
  await insertOnce(DemoPayment,citizens.map((u,i)=>({_id:oid('payment',u.id),citizen:u._id,reference:`DEMO-TAHAKKUK-${i+1}`,label:'Kurgusal hizmet bedeli — gerçek borç değildir',amount:100+i*5,demo:true,status:'due',createdAt:anchor,updatedAt:anchor})));
  const after={citizens:await User.countDocuments({role:'citizen'}),requests:await MunicipalityRequest.countDocuments(),complaints:await MunicipalityRequest.countDocuments({subcategory:'Şikâyet'}),appointments:await BookingSlot.countDocuments({kind:'appointment'}),events:await ContentItem.countDocuments({type:'event'}),announcements:await ContentItem.countDocuments({type:'announcement'}),surveys:await ContentItem.countDocuments({type:'survey'}),citizenNotifications:await CitizenDelivery.countDocuments()};
  return {demo:true,before,after};
}
