# Veritabanı şeması

User → Department; başkan yardımcısında managedDepartments[]. AuthSession/RefreshToken → User. MunicipalityRequest → vatandaş, müdürlük, personel; location GeoJSON Point, history, completedAt.

OperationRecord: number (benzersiz), kind, title, description, department, assignedStaff, createdBy, priority, status, neighborhood, dueAt, details, approvals[], history[], revision, completedAt, demoKey. Türler: application, incoming, outgoing, task, animal, veterinary, agriculture, tourism. Tür alanları Joi ile ayrı doğrulanır. OperationCounter numaralandırma sayacıdır.

File: owner + tek bir request veya operation ilişkisi; storageKey, sha256 gizlidir. scanStatus pending/clean/rejected. Dosya özel dizinde saklanır; HTTP statik dizini değildir.

RolePolicy: role, permissions, approvedBy, reason. MapRegion: name, coordinates, createdBy, deletedAt. NotificationCampaign/Receipt, AuditLog, ContentItem, SurveyResponse, Neighborhood, SystemSettings ve mevcut modeller korunur.

NotificationCampaign: operationUpdate türünde operation → OperationRecord ve linkedPage ilişkisi vardır. target/users/scheduledAt dizini hedeflenen kutu sorgularına yardımcı olur. NotificationReceipt: user + notification benzersiz bileşik anahtarı, readAt ilk okunma zamanı. Okundu işlemi kampanyayı değiştirmez; diğer alıcıların durumunu etkilemez.

İlk demo iş kaydı toplamı 1.415'tir. Mahalleler, sayaçlar, oturumlar, politika ve bölge tanımları bu başlangıç toplamına dahil değildir. Giriş/işlem sonrasında yeni denetim kayıtları oluşacağı için toplam artması normaldir.
