import crypto from 'node:crypto';
import { CitizenDelivery } from '../models/citizen-platform.js';
import { User } from '../models/user.js';

// Security notices never contain passwords, tokens, IPs, full device strings or
// request details. They are durable inbox records, not claims of external delivery.
const languages = ['tr', 'en', 'de', 'ru', 'ar', 'fr'];
const messages = {
  device: {
    title: ['Yeni cihazda oturum açıldı', 'Sign-in from a new device', 'Anmeldung auf neuem Gerät', 'Вход с нового устройства', 'تسجيل دخول من جهاز جديد', 'Connexion sur un nouvel appareil'],
    body: ['Hesabınızda daha önce görülmeyen bir tarayıcı veya cihazla oturum açıldı. Bu siz değilseniz Hesap güvenliği bölümünden oturumlarınızı kapatın ve parolanızı değiştirin. Bu uyarı tarayıcı bilgisine dayanır; kimlik veya konum doğrulaması değildir.', 'Your account was signed in from a previously unseen browser or device. If this was not you, revoke sessions in Account security and change your password. This notice uses browser information, not verified identity or location.', 'Anmeldung mit einem bisher unbekannten Browser oder Gerät. Wenn Sie das nicht waren, beenden Sie Ihre Sitzungen unter Kontosicherheit und ändern Sie Ihr Passwort. Der Hinweis basiert auf Browserdaten, nicht auf bestätigter Identität oder Position.', 'Выполнен вход через ранее неизвестный браузер или устройство. Если это не вы, завершите сеансы в разделе безопасности и смените пароль. Уведомление основано на данных браузера, а не на проверке личности или местоположения.', 'تم الدخول من متصفح أو جهاز غير معروف سابقاً. إن لم تكن أنت، أنهِ الجلسات من أمان الحساب وغيّر كلمة المرور. يعتمد التنبيه على معلومات المتصفح وليس إثبات الهوية أو الموقع.', 'Connexion depuis un navigateur ou appareil inconnu. Si ce n’était pas vous, révoquez les sessions dans Sécurité du compte et changez le mot de passe. Cet avis repose sur le navigateur, pas sur une identité ou localisation vérifiée.'],
  },
  locked: {
    title: ['Tekrarlanan başarısız girişler', 'Repeated failed sign-ins', 'Wiederholte fehlgeschlagene Anmeldungen', 'Повторные неудачные попытки входа', 'محاولات دخول فاشلة متكررة', 'Échecs de connexion répétés'],
    body: ['Tekrarlanan hatalı parola denemeleri nedeniyle yeni girişler geçici olarak sınırlandı. Bu siz değilseniz mevcut oturumunuzdan parolanızı değiştirin ve oturumlarınızı inceleyin. Giriş ekranındaki Şifremi unuttum seçeneğini de kullanabilirsiniz.', 'New sign-ins were temporarily restricted after repeated incorrect passwords. If this was not you, change your password and review sessions from your existing session. You can also use Forgot password on the sign-in screen.', 'Neue Anmeldungen wurden nach wiederholten falschen Passwörtern vorübergehend begrenzt. Ändern Sie bei unbekannten Versuchen Ihr Passwort und prüfen Sie Ihre Sitzungen. Alternativ nutzen Sie Passwort vergessen.', 'После повторного ввода неверного пароля новые входы временно ограничены. Если это не вы, смените пароль и проверьте сеансы. Также доступно восстановление пароля на экране входа.', 'تم تقييد الدخول مؤقتاً بعد تكرار كلمات مرور غير صحيحة. إن لم تكن أنت، غيّر كلمة المرور وراجع الجلسات من جلستك الحالية. يمكنك أيضاً استخدام نسيت كلمة المرور.', 'Les nouvelles connexions ont été temporairement limitées après plusieurs mots de passe incorrects. Si ce n’était pas vous, changez le mot de passe et vérifiez vos sessions. Vous pouvez aussi utiliser Mot de passe oublié.'],
  },
  replay: {
    title: ['Oturum güvenlik nedeniyle kapatıldı', 'Session ended for security', 'Sitzung aus Sicherheitsgründen beendet', 'Сеанс завершён для безопасности', 'أُغلقت الجلسة لأسباب أمنية', 'Session fermée pour sécurité'],
    body: ['Daha önce kullanılmış bir oturum yenileme anahtarı yeniden kullanıldığı için ilgili oturum kapatıldı. Bu durum eski bir sekmeden de kaynaklanabilir. Hesap güvenliği bölümünden oturumlarınızı inceleyin; tanımadığınız giriş varsa parolanızı değiştirin.', 'A session was revoked because a previously used refresh token was reused. An older tab may also cause this. Review Account security and change your password if you see unfamiliar sign-ins.', 'Eine Sitzung wurde wegen Wiederverwendung eines alten Erneuerungstokens beendet. Auch ein älterer Tab kann dies verursachen. Prüfen Sie Ihre Sitzungen und ändern Sie bei unbekannten Anmeldungen Ihr Passwort.', 'Сеанс отозван из-за повторного использования токена обновления. Это может произойти в старой вкладке. Проверьте сеансы и смените пароль при неизвестных входах.', 'أُلغيت جلسة بسبب إعادة استخدام رمز تحديث سابق. قد تتسبب علامة تبويب قديمة بذلك أيضاً. راجع أمان الحساب وغيّر كلمة المرور عند وجود دخول غير معروف.', 'Une session a été révoquée après réutilisation d’un jeton de renouvellement. Un ancien onglet peut aussi en être la cause. Vérifiez les sessions et changez le mot de passe si une connexion est inconnue.'],
  },
};

export async function notifyAccountSecurity(userOrId, kind, eventId) {
  const user = typeof userOrId === 'object' && userOrId.role ? userOrId : await User.findById(userOrId);
  if (!user || user.role !== 'citizen' || !user.isActive || user.deletedAt) return;
  const template = messages[kind];
  if (!template) throw new Error('Unknown security notice');
  const index = Math.max(0, languages.indexOf(user.language));
  const key = crypto.createHash('sha256').update(`${user.id}:${kind}:${eventId}`).digest('hex');
  const payload = { citizen: user.id, title: template.title[index], message: template.body[index] };
  const channels = ['inApp', ...['email', 'push'].filter(channel => user.notificationChannels?.[channel] === true)];
  for (const channel of channels) {
    const eventKey = `security:${key}:${channel}`;
    try {
      await CitizenDelivery.updateOne({ eventKey }, { $setOnInsert: { ...payload, eventKey, channel,
        status: channel === 'inApp' ? 'delivered' : 'queued', provider: channel === 'inApp' ? 'database' : undefined,
        scheduledAt: new Date() } }, { upsert: true });
    } catch (error) { if (error.code !== 11000) throw error; }
  }
}
