import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User } from '../models/user.js';
import { strongPasswordSchema } from '../services/password-policy.js';

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const firstName = process.env.BOOTSTRAP_ADMIN_FIRST_NAME || 'Sistem';
const lastName = process.env.BOOTSTRAP_ADMIN_LAST_NAME || 'Yöneticisi';

if (!email || strongPasswordSchema.required().validate(password).error) {
  throw new Error(
    'BOOTSTRAP_ADMIN_EMAIL ve en az 12 karakterli '
    + 'BOOTSTRAP_ADMIN_PASSWORD tanımlanmalıdır.',
  );
}

await connectDatabase();
try {
  const existing = await User.findOne({ email, deletedAt: null });
  if (existing) {
    if (existing.role !== 'superAdmin') {
      throw new Error('Bu e-posta başka bir role ait; otomatik yükseltme yapılmadı.');
    }
    console.log(`Süper admin zaten mevcut: ${email}`);
  } else {
    await User.create({
      firstName,
      lastName,
      email,
      passwordHash: await User.hashPassword(password),
      role: 'superAdmin',
      mustChangePassword: true,
      emailVerifiedAt: new Date(),
    });
    console.log(`Süper admin oluşturuldu: ${email}`);
    console.log('İlk girişte şifre değişikliği zorunludur.');
  }
} finally {
  await disconnectDatabase();
}
