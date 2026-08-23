import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Department } from '../models/department.js';

const departments = [
  ['Fen İşleri Müdürlüğü', 'FEN_ISLERI'],
  ['Su ve Kanalizasyon Birimi', 'SU_KANALIZASYON'],
  ['Temizlik İşleri', 'TEMIZLIK'],
  ['Park ve Bahçeler', 'PARK_BAHCELER'],
  ['Zabıta', 'ZABITA'],
  ['Veteriner İşleri', 'VETERINER'],
  ['Kültür ve Sosyal İşler', 'KULTUR_SOSYAL'],
  ['Yazı İşleri', 'YAZI_ISLERI'],
];

await connectDatabase();
try {
  for (const [name, code] of departments) {
    await Department.updateOne(
      { code },
      { $set: { name, isActive: true, deletedAt: null }, $setOnInsert: { code } },
      { upsert: true, runValidators: true },
    );
  }
  console.log(`${departments.length} müdürlük/birim hazırlandı.`);
} finally {
  await disconnectDatabase();
}
