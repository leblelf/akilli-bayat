import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User } from '../models/user.js';
import { ContentItem } from '../models/content-item.js';
import { MunicipalitySite } from '../models/municipality-site.js';
import { collectWebsiteData, importWebsiteData } from '../services/municipality-website.js';

const data = await collectWebsiteData();
if (!process.argv.includes('--apply')) {
  console.log(JSON.stringify({ profile: data.profile, resources: data.resources.length,
    counts: Object.fromEntries([...new Set(data.items.map((item) => item.type))].map((type) =>
      [type, data.items.filter((item) => item.type === type).length])), warnings: data.warnings,
    dateSamples: data.items.slice(0, 3).map((item) => ({ title: item.title, date: item.publishAt, status: item.status })),
  }, null, 2));
} else {
  await connectDatabase();
  try {
    const actor = await User.findOne({ role: 'superAdmin', isActive: true, deletedAt: null });
    if (!actor) throw new Error('Etkin yönetici bulunamadı.');
    const backupDirectory = path.join(process.env.LOCALAPPDATA || process.cwd(), 'AkilliBayat', 'website-sync-backups');
    await mkdir(backupDirectory, { recursive: true });
    const backupPath = path.join(backupDirectory, new Date().toISOString().replace(/[:.]/gu, '-') + '.json');
    await writeFile(backupPath, JSON.stringify({
      info: await MunicipalitySite.findOne({ key: 'corumbayat' }).lean(),
      items: await ContentItem.find({ 'source.provider': 'municipalWebsite' }).lean(),
    }, null, 2), { flag: 'wx' });
    console.log(JSON.stringify({ backupPath, ...await importWebsiteData(data, actor.id) }, null, 2));
  } finally { await disconnectDatabase(); }
}
