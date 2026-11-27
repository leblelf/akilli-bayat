import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { CitizenDelivery } from '../models/citizen-platform.js';
import { User } from '../models/user.js';
import { sendCitizenPush } from './web-push.js';

async function dispatch(item) {
  if (item.channel === 'inApp') return { status:'delivered', provider:'database' };
  const user = await User.findOne({ _id:item.citizen, isActive:true, deletedAt:null });
  if (!user || user.notificationChannels?.[item.channel] !== true)
    return { status:'blocked', provider:'preferences', error:'Hesap sahibi bu bildirim kanalına izin vermedi.' };
  if (env.demo) return { status:'demo', provider:'demo-outbox', error:'Test kaydı; gerçek e-posta, SMS veya push gönderilmedi.' };
  if (item.channel === 'push') return sendCitizenPush(item, user.language);
  if (item.channel !== 'email' || env.mailProvider !== 'smtp' || !env.smtp.host || !env.smtp.from)
    return { status:'blocked', provider:'not-configured', error:'Kanal sağlayıcısı yapılandırılmadı; ileti gönderilmedi.' };
  if (!user?.emailVerifiedAt || !user.email) return { status:'blocked', provider:'smtp', error:'Doğrulanmış e-posta adresi gerekli.' };
  const transport = nodemailer.createTransport({ host:env.smtp.host, port:env.smtp.port, secure:env.smtp.secure,
    auth:env.smtp.user?{user:env.smtp.user,pass:env.smtp.password}:undefined, requireTLS:true,
    tls:{rejectUnauthorized:true,minVersion:'TLSv1.2'},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000 });
  try {
    const response = await transport.sendMail({ from:env.smtp.from,to:user.email,subject:item.title,text:item.message,
      messageId:`<bayat-${item.id}@notifications.invalid>` });
    if (!response.accepted?.length || response.rejected?.length) throw new Error('SMTP rejected');
    // SMTP accepted is not proof that the recipient received/read the message.
    return {status:'submitted',provider:'smtp',submittedAt:new Date(),error:''};
  } finally { transport.close(); }
}
export async function processDeliveryQueue({limit=25,send,now=new Date()}={}) {
  if (send && env.nodeEnv !== 'test') throw new Error('Test delivery adapter is unavailable.');
  // A crashed/expired lease may have sent externally. Never auto-resend it.
  await CitizenDelivery.updateMany({status:'processing',leaseUntil:{$lte:now}},{$set:{status:'failed',error:'Teslim sonucu belirsiz. Yetkili incelemesi gerekir; yeniden deneme çift iletiye neden olabilir.'},$unset:{lease:1,leaseUntil:1}});
  let count=0;
  while(count<Math.min(limit,100)) {
    const lease=crypto.randomUUID();
    const item=await CitizenDelivery.findOneAndUpdate({status:'queued',scheduledAt:{$lte:now},attempts:{$lt:5}},
      {$set:{status:'processing',lease,leaseUntil:new Date(Date.now()+90000)},$inc:{attempts:1}},{new:true,sort:{scheduledAt:1}});
    if(!item)break;count++;
    let outcome;
    try {outcome=await (send||dispatch)(item);}catch {outcome={status:'failed',error:'Gönderim tamamlanamadı. Teslim durumunu inceleyin; tekrar deneme çift iletiye neden olabilir.'};}
    await CitizenDelivery.updateOne({_id:item.id,status:'processing',lease},{$set:outcome,$unset:{lease:1,leaseUntil:1}});
  }
  return count;
}
export function startDeliveryQueue() {
  let running=false,stopped=false;
  const tick=async()=>{if(running||stopped)return;running=true;try{await processDeliveryQueue();}catch{console.error('Vatandaş bildirim kuyruğu işlenemedi; sonraki kontrol beklenecek.');}finally{running=false;}};
  const timer=setInterval(()=>void tick(),15000);timer.unref();void tick();
  return ()=>{stopped=true;clearInterval(timer);};
}
