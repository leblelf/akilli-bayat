import { Neighborhood } from '../models/neighborhood.js';
import { AuditLog } from '../models/audit-log.js';
import { addressKey, neighborhoodKey, validateCatalog } from './address-catalog.js';

export async function planAddressImport(catalog) {
  validateCatalog(catalog);
  const existing = await Neighborhood.find({ district: 'Bayat', city: 'Çorum' });
  return catalog.neighborhoods.map((source) => {
    const matches = existing.filter((item) => neighborhoodKey(item.name) === neighborhoodKey(source.name));
    if (matches.length > 1) throw new Error('Birden fazla mahalle aynı ada karşılık geliyor: ' + source.name);
    const current = matches[0];
    // Silinen/pasif mahalleleri kullanıcı tercihi olmadan yeniden etkinleştirme.
    if (current?.deletedAt || current?.isActive === false) return { source, current, skipped: true, added: [] };
    const streetKeys = new Set(current?.streets.map((street) => addressKey(street.name)) || []);
    const added = source.streets.filter((street) => !streetKeys.has(addressKey(street.name)));
    return { source, current, skipped: false, added };
  });
}

export async function applyAddressImport(catalog, plan) {
  const result = { neighborhoodsCreated: 0, streetsAdded: 0, skippedNeighborhoods: [], areas: [] };
  for (const entry of plan) {
    if (entry.skipped) { result.skippedNeighborhoods.push(entry.source.name); continue; }
    const neighborhood = entry.current || new Neighborhood({ name: entry.source.name, district: 'Bayat', city: 'Çorum' });
    const before = { name: neighborhood.name, streetCount: neighborhood.streets.length };
    if (!entry.current) result.neighborhoodsCreated++;
    for (const street of entry.added) neighborhood.streets.push({
      name: street.name, sourceName: entry.source.sourceName, sourceUrl: catalog.sourceUrl,
      importedAt: new Date(catalog.fetchedAt), isActive: true,
    });
    if (!entry.current || entry.added.length > 0 || !neighborhood.addressSource?.url) {
      neighborhood.addressSource = { url: catalog.sourceUrl, label: catalog.sourceLabel,
        fetchedAt: new Date(catalog.fetchedAt), note: catalog.note };
      await neighborhood.save();
      await AuditLog.create({ action: 'address.catalog.imported', resourceType: 'Neighborhood',
        resourceId: neighborhood.id, before,
        after: { name: neighborhood.name, streetCount: neighborhood.streets.length, streetsAdded: entry.added.length, sourceUrl: catalog.sourceUrl } });
    }
    result.streetsAdded += entry.added.length;
    result.areas.push({ name: neighborhood.name, streetsAdded: entry.added.length, totalStreets: neighborhood.streets.length });
  }
  return result;
}
