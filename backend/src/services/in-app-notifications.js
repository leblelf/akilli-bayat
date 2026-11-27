import { NotificationCampaign } from '../models/notification-campaign.js';

const statusNames = { received: 'Başvuru alındı', underReview: 'İnceleniyor', forwarded: 'Müdürlüğe yönlendirildi', assigned: 'Personel atandı',
  inProgress: 'İşlemde', needsInfo:'Ek bilgi bekleniyor', resolved:'Çözüm sağlandı', completed: 'Tamamlandı', rejected: 'Reddedildi', cancelled: 'İptal edildi' };

// An in-app inbox record is not an external push-delivery receipt.
export async function queueRequestStatusNotification(request, actorId) {
  const eventKey = `request:${request._id}:${request.status}:${request.history?.at(-1)?._id || request.updatedAt?.toISOString()}`;
  try {
    return await NotificationCampaign.findOneAndUpdate({ eventKey }, { $setOnInsert: {
      eventKey, kind: 'requestUpdate', title: 'Başvurunuz güncellendi',
      message: `${request.trackingNumber}: ${statusNames[request.status] || request.status}`,
      linkedPage: `requests/${request._id}`, target: 'users', users: [request.citizen?._id || request.citizen],
      createdBy: actorId, scheduledAt: new Date(), status: 'queued', provider: 'local-outbox',
    } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  } catch (error) {
    if (error.code === 11000) return NotificationCampaign.findOne({ eventKey });
    throw error;
  }
}
