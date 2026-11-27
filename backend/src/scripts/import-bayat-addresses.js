import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { addressKey, neighborhoodKey, fetchMunicipalAddressCatalog, validateCatalog } from '../services/address-catalog.js';

const args = process.argv.slice(2);
const catalogPath = new URL('../../data/bayat-address-catalog.json', import.meta.url);
if (args.includes('--fetch')) {
  console.log(JSON.stringify(await fetchMunicipalAddressCatalog(), null, 2));
} else {
  const catalog = validateCatalog(JSON.parse(await readFile(catalogPath, 'utf8')));
  const { connectDatabase, disconnectDatabase } = await import('../config/database.js');
  const { Neighborhood } = await import('../models/neighborhood.js');
  const { planAddressImport, applyAddressImport } = await import('../services/import-address-catalog.js');
  await connectDatabase();
  try {
    const plan = await planAddressImport(catalog);
    if (args.includes('--verify-api')) {
      const verificationToken = process.env.AKILLI_BAYAT_VERIFICATION_TOKEN;
      const endpoint = new URL(process.env.AKILLI_BAYAT_API_URL || 'http://127.0.0.1:4000/api/');
      const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname);
      if (!verificationToken) throw new Error('API doğrulaması için girişle alınmış AKILLI_BAYAT_VERIFICATION_TOKEN gerekli; betik yönetici taklidi yapmaz.');
      if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash ||
          (endpoint.protocol !== 'https:' && !(loopback && process.env.AKILLI_BAYAT_ENABLE_LOCAL_DEV === '1')))
        throw new Error('HTTPS API adresi veya açık yerel geliştirme izni gerekli.');
      const response = await fetch(new URL(endpoint.href.replace(/\/$/u, '') + '/admin/neighborhoods'), {
        headers: { Authorization: 'Bearer ' + verificationToken }, signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error('Adres API doğrulaması başarısız: HTTP ' + response.status);
      const payload = await response.json();
      const areas = catalog.neighborhoods.map((expected) => {
        const actual = payload.data.find((item) => neighborhoodKey(item.name) === neighborhoodKey(expected.name));
        if (!actual) throw new Error('API yanıtında mahalle eksik: ' + expected.name);
        const keys = new Set(actual.streets.map((street) => addressKey(street.name)));
        if (expected.streets.some((street) => !keys.has(addressKey(street.name))))
          throw new Error('API yanıtında cadde/sokak eksik: ' + expected.name);
        return { name: actual.name, streetCount: actual.streets.length };
      });
      console.log(JSON.stringify({ verified: true, areas }, null, 2));
    } else if (!args.includes('--apply')) {
      console.log(JSON.stringify({ dryRun: true, areas: plan.map((item) => ({
        name: item.source.name, existing: Boolean(item.current), skipped: item.skipped, streetsToAdd: item.added.length,
      })) }, null, 2));
    } else {
      const backupRoot = path.join(process.env.LOCALAPPDATA || process.cwd(), 'AkilliBayat', 'address-import-backups');
      await mkdir(backupRoot, { recursive: true });
      const backupPath = path.join(backupRoot, new Date().toISOString().replace(/[:.]/gu, '-') + '-' + randomUUID() + '.json');
      const before = await Neighborhood.find({ district: 'Bayat', city: 'Çorum' }).lean();
      await writeFile(backupPath, JSON.stringify({ createdAt: new Date().toISOString(), neighborhoods: before }, null, 2), { flag: 'wx' });
      console.log(JSON.stringify({ backupPath, ...await applyAddressImport(catalog, plan) }, null, 2));
    }
  } finally { await disconnectDatabase(); }
}
