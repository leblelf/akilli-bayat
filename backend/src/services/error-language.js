const languages = ['tr','en','de','ru','ar','fr'];
const messages = {
  validation: ['Bilgilerinizi kontrol ederek tekrar deneyin.','Check your information and try again.','Prüfen Sie Ihre Angaben und versuchen Sie es erneut.','Проверьте данные и повторите попытку.','تحقق من المعلومات وحاول مجدداً.','Vérifiez vos informations et réessayez.'],
  session: ['Oturum doğrulanamadı. Yeniden giriş yapın.','Your session could not be verified. Sign in again.','Die Sitzung konnte nicht geprüft werden. Melden Sie sich erneut an.','Сеанс не подтверждён. Войдите снова.','تعذر التحقق من الجلسة. سجّل الدخول مجدداً.','Session non vérifiée. Reconnectez-vous.'],
  forbidden: ['Bu işlem için yetkiniz bulunmuyor.','You do not have permission for this operation.','Sie haben keine Berechtigung für diesen Vorgang.','Недостаточно прав для этой операции.','ليست لديك صلاحية لهذا الإجراء.','Vous n’avez pas l’autorisation nécessaire.'],
  missing: ['Kayıt bulunamadı veya erişim izniniz yok.','The record was not found or is not accessible.','Datensatz nicht gefunden oder nicht zugänglich.','Запись не найдена или недоступна.','السجل غير موجود أو غير متاح.','Enregistrement introuvable ou inaccessible.'],
  conflict: ['Kayıt değişmiş olabilir. Yenileyip tekrar deneyin.','The record may have changed. Refresh and try again.','Der Datensatz wurde möglicherweise geändert. Aktualisieren Sie die Seite.','Запись могла измениться. Обновите и повторите.','قد يكون السجل تغيّر. حدّث الصفحة وحاول مجدداً.','L’enregistrement a pu changer. Actualisez et réessayez.'],
  limit: ['Çok fazla deneme yapıldı. Daha sonra tekrar deneyin.','Too many attempts. Try again later.','Zu viele Versuche. Versuchen Sie es später erneut.','Слишком много попыток. Повторите позже.','محاولات كثيرة. حاول لاحقاً.','Trop de tentatives. Réessayez plus tard.'],
  large: ['Dosya veya istek boyutu sınırı aşıldı.','The file or request exceeds the size limit.','Datei oder Anfrage überschreitet die Größenbegrenzung.','Размер файла или запроса превышен.','حجم الملف أو الطلب يتجاوز الحد.','Le fichier ou la requête dépasse la taille autorisée.'],
  unavailable: ['Şu anda hizmete ulaşılamıyor.','The service is currently unavailable.','Der Dienst ist derzeit nicht verfügbar.','Сервис временно недоступен.','الخدمة غير متاحة حالياً.','Le service est actuellement indisponible.'],
  passkey: ['Geçiş anahtarı doğrulanamadı. İşlemi yeniden başlatın.','Passkey verification failed. Start again.','Passkey-Prüfung fehlgeschlagen. Starten Sie erneut.','Ключ доступа не подтверждён. Начните заново.','فشل التحقق من مفتاح المرور. ابدأ مجدداً.','Échec de vérification de la clé d’accès. Recommencez.'],
  reauth: ['Devam etmek için parolanızı yeniden doğrulayın.','Verify your password again to continue.','Bestätigen Sie Ihr Passwort erneut.','Для продолжения подтвердите пароль.','أكّد كلمة المرور مجدداً للمتابعة.','Confirmez à nouveau votre mot de passe.'],
  photo: ['Geçerli bir JPEG veya PNG fotoğraf seçin. En fazla 3 MB.','Choose a valid JPEG or PNG photo, up to 3 MB.','Wählen Sie ein gültiges JPEG- oder PNG-Foto bis 3 MB.','Выберите JPEG или PNG до 3 МБ.','اختر صورة JPEG أو PNG صالحة حتى 3 ميغابايت.','Choisissez une photo JPEG ou PNG valide de 3 Mo maximum.'],
};
export function responseLanguage(req) {
  const account = req.user?.language;
  if (languages.includes(account)) return account;
  for (const part of String(req.get('Accept-Language') || '').split(',').slice(0, 10)) {
    const code = part.trim().split(/[;-]/)[0].toLowerCase(); if (languages.includes(code)) return code;
  }
  return 'tr';
}
export function localizedError(req, code, status, original) {
  const language = responseLanguage(req), index = languages.indexOf(language);
  if (!index) return { language, message: original, fieldMessage: messages.validation[0] };
  const key = code === 'PASSKEY_INVALID' ? 'passkey' : code === 'REAUTH_REQUIRED' ? 'reauth' : code === 'AVATAR_INVALID' ? 'photo'
    : status === 401 ? 'session' : status === 403 ? 'forbidden' : status === 404 ? 'missing' : status === 409 ? 'conflict' : status === 429 ? 'limit'
    : status === 413 ? 'large' : status >= 500 ? 'unavailable' : 'validation';
  return { language, message: messages[key][index], fieldMessage: messages.validation[index] };
}
