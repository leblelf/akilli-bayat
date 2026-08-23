export const REQUEST_STATUSES = [
  'received',
  'underReview',
  'forwarded',
  'assigned',
  'inProgress',
  'completed',
  'rejected',
  'cancelled',
];

export const REQUEST_STATUS_LABELS = {
  received: 'Başvuru alındı',
  underReview: 'İnceleniyor',
  forwarded: 'İlgili müdürlüğe yönlendirildi',
  assigned: 'Personel atandı',
  inProgress: 'İşlem devam ediyor',
  completed: 'Tamamlandı',
  rejected: 'Reddedildi',
  cancelled: 'İptal edildi',
};

export const REQUEST_CATEGORIES = [
  'waterFault',
  'sewage',
  'roadDamage',
  'sidewalkIssue',
  'garbageNotCollected',
  'streetlightFault',
  'parks',
  'signage',
  'strayAnimal',
  'injuredAnimal',
  'snowRemoval',
  'cleaning',
  'other',
];

export const CATEGORY_DEPARTMENT = {
  waterFault: 'Su ve Kanalizasyon Birimi',
  sewage: 'Su ve Kanalizasyon Birimi',
  roadDamage: 'Fen İşleri Müdürlüğü',
  sidewalkIssue: 'Fen İşleri Müdürlüğü',
  garbageNotCollected: 'Temizlik İşleri',
  cleaning: 'Temizlik İşleri',
  streetlightFault: 'Fen İşleri Müdürlüğü',
  parks: 'Park ve Bahçeler',
  signage: 'Zabıta',
  strayAnimal: 'Veteriner İşleri',
  injuredAnimal: 'Veteriner İşleri',
  snowRemoval: 'Fen İşleri Müdürlüğü',
};
