export const REQUEST_STATUSES = [
  'received',
  'underReview',
  'forwarded',
  'assigned',
  'inProgress',
  'needsInfo',
  'resolved',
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
  needsInfo: 'Ek bilgi bekleniyor',
  resolved: 'Çözüm sağlandı',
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
  'noise',
  'municipalPolice',
  'environment',
  'socialAid',
  'other',
];

export const REQUEST_CATEGORY_LABELS = {
  waterFault: 'Su arızası', sewage: 'Kanalizasyon', roadDamage: 'Yol bozukluğu',
  sidewalkIssue: 'Kaldırım sorunu', garbageNotCollected: 'Çöp toplanmadı', streetlightFault: 'Sokak aydınlatması',
  parks: 'Park ve bahçeler', signage: 'Tabela sorunu', strayAnimal: 'Sahipsiz hayvan', injuredAnimal: 'Yaralı hayvan',
  snowRemoval: 'Karla mücadele', cleaning: 'Temizlik', noise: 'Gürültü şikâyeti', municipalPolice: 'Zabıta talebi',
  environment: 'Çevre kirliliği', socialAid: 'Sosyal yardım', other: 'Diğer',
};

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
  noise: 'Zabıta',
  municipalPolice: 'Zabıta',
  environment: 'Temizlik İşleri',
  socialAid: 'Kültür ve Sosyal İşler',
};
