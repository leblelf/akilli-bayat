// Fictional, reproducible presentation fixtures. Never loaded by the live entry point.
window.createBayatPrototypeData = function () {
  const now = new Date();
  const at = (days, hours = 10) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(hours, 0, 0, 0); return d.toISOString(); };
  const content = (id, type, title, summary, details = {}) => ({ _id:id, type, title, summary, body:summary + '\n\nBu içerik sunum için hazırlanmıştır. Gerçek bir belediye duyurusu veya hizmet taahhüdü değildir.', status:'published', publishAt:at(-2), neighborhood:'Merkez', address:'Örnek hizmet noktası · Bayat', location:{type:'Point',coordinates:[34.258556,40.642577]}, details });
  return {
    version:1, signedIn:false, user:{_id:'demo-citizen',firstName:'Deniz',lastName:'Yılmaz',email:'sunum@bayat.demo',phone:'',neighborhood:'Yeni Mahallesi',address:'Örnek Sokak No: 1',role:'citizen'},
    preferences:{requestUpdates:true,announcements:true,emergencies:true,agriculture:false,events:true}, favorites:[], surveyAnswers:{}, eventPlans:[], serviceDrafts:[], files:[], counter:3,
    requests:[
      {_id:'demo-r1',trackingNumber:'DEMO-BYT-001',title:'Sokak aydınlatması bakım talebi',description:'Örnek sokakta aydınlatma kontrolü talep ediliyor.',category:'streetlightFault',address:'Örnek Sokak, Yeni Mahallesi',neighborhood:'Yeni Mahallesi',urgency:'medium',status:'inProgress',createdAt:at(-3),updatedAt:at(-1),history:[{status:'received',changedAt:at(-3),note:'Sunum başvurusu oluşturuldu.'},{status:'assigned',changedAt:at(-2),note:'Örnek saha ekibine atandı.'},{status:'inProgress',changedAt:at(-1),note:'Ekip incelemesi sürüyor.'}]},
      {_id:'demo-r2',trackingNumber:'DEMO-BYT-002',title:'Park temizliği talebi',description:'Parktaki örnek temizlik talebi.',category:'parks',address:'Örnek Park, Merkez',neighborhood:'Merkez',urgency:'low',status:'completed',createdAt:at(-5),updatedAt:at(-1),history:[{status:'received',changedAt:at(-5),note:'Başvuru alındı.'},{status:'inProgress',changedAt:at(-3),note:'Temizlik programına alındı.'},{status:'completed',changedAt:at(-1),note:'Sunum senaryosunda işlem tamamlandı.'}]},
      {_id:'demo-r3',trackingNumber:'DEMO-BYT-003',title:'Yol yüzeyi kontrol talebi',description:'Örnek yol yüzeyi için kontrol talebi.',category:'roadDamage',address:'Örnek Cadde, Merkez',neighborhood:'Merkez',urgency:'high',status:'received',createdAt:at(0),updatedAt:at(0),history:[{status:'received',changedAt:at(0),note:'İnceleme bekliyor.'}]}
    ],
    contents:[
      content('d1','announcement','Birlikte daha güzel bir Bayat','Mahalle buluşmalarında fikirlerinizi paylaşın; geleceğin Bayat’ını birlikte konuşalım.'),
      content('d2','announcement','Hizmetler artık bir dokunuş uzağınızda','Talep oluşturun, fotoğraf ekleyin ve başvurunuzun her aşamasını takip edin.'),
      content('n1','news','Yeşil alanlarda yeni bir başlangıç','Örnek park iyileştirme projesinin sunum haberi.'),
      {...content('e1','event','Bayat Kültür Buluşması','Yerel kültür, müzik ve atölyelerle bir araya geliyoruz.',{capacity:120}),startAt:at(5,14),endAt:at(5,18),address:'Örnek kültür alanı'},
      {...content('e2','event','Doğa ve Yürüyüş Günü','Aileler için örnek doğa yürüyüşü etkinliği.',{capacity:50}),startAt:at(8,9),endAt:at(8,12)},
      content('a1','agriculture','Üretici destekleri bilgilendirmesi','Örnek destek programının koşullarını ve başvuru hazırlığını inceleyin.',{section:'Destekler'}),
      content('a2','agriculture','Mevsimsel tarım uyarısı','Sunum senaryosu: erken saatlerde don riskine karşı üreticiler bilgilendiriliyor.',{section:'Uyarılar'}),
      content('t1','tourism','Bayat’ı keşfet','İlçenin doğasını ve yerel kültürünü tanımak için örnek gezi rotası.',{section:'Doğa rotaları'}),
      content('t2','tourism','Yerel lezzetler ve kültür','Yerel üreticiler ve kültürel buluşmalar için örnek rehber.',{section:'Kültür'}),
      content('p1','pharmacy','Örnek Nöbetçi Eczane','Bu kayıt gerçek nöbet bilgisi değildir. Gerçek ihtiyaç için doğrulanmış güncel nöbet listesine başvurun.',{dutyDate:at(0).slice(0,10),demoOnly:true}),
      content('h1','streetAnimal','Yaralı hayvan bildirimi','Saha incelemesi bekleyen örnek hayvan bildirimi.',{section:'Bildirimler'}),
      content('h2','adoption','Yeni bir yuva arayan dostumuz','Sahiplendirme sürecini göstermek için oluşturulmuş kurgusal ilan.',{species:'Kedi',age:'1 yaş',section:'Sahiplendirme'}),
      content('h3','feedingPoint','Örnek mama ve su noktası','Haritada mama noktalarını görüntüleme senaryosu.',{section:'Mama noktaları'}),
      content('x1','emergency','Afet hazırlığı bilgilendirmesi','Bu bir tatbikat/sunum içeriğidir; gerçek acil durum uyarısı değildir.',{demoOnly:true}),
      content('x2','assemblyArea','Örnek toplanma alanı','Bu konum resmî toplanma alanı olarak doğrulanmamıştır; yalnız arayüz gösterimi içindir.',{demoOnly:true}),
      content('s1','survey','Mahallenizde öncelik hangi hizmet olmalı?','Görüşlerinizle hizmet önceliklerini birlikte belirleyelim.',{questions:[{id:'priority',title:'Öncelikli hizmeti seçin',options:['Yol ve kaldırım','Park ve yeşil alan','Temizlik','Aydınlatma']}]}),
      content('s2','survey','Dijital hizmet deneyiminiz','Mobil belediye hizmetlerini nasıl değerlendiriyorsunuz?',{questions:[{id:'experience',title:'Genel deneyiminiz',options:['Çok iyi','İyi','Geliştirilmeli']}]}),
    ],
    notifications:[{_id:'notice1',title:'Başvurunuz işlemde',message:'DEMO-BYT-001 için örnek saha incelemesi başladı.',linkedPage:'/requests/demo-r1',isRead:false,createdAt:at(0)},{_id:'notice2',title:'Yeni mahalle anketi',message:'Hizmet önceliklerinizi paylaşabilirsiniz.',linkedPage:'/content/s1',isRead:false,createdAt:at(-1)},{_id:'notice3',title:'Başvurunuz tamamlandı',message:'Park temizliği örnek başvurunuzu değerlendirebilirsiniz.',linkedPage:'/requests/demo-r2',isRead:true,createdAt:at(-1)}]
  };
};
