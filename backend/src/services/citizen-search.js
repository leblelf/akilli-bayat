import { ContentItem } from '../models/content-item.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { BookingSlot } from '../models/citizen-platform.js';
import { visibleContentFilter } from '../utils/object-access.js';
import { env } from '../config/env.js';

// Literal, bounded matching. User input is never interpreted as a regular expression.
// Turkish dotted/dotless I and diacritics work consistently, including older records.
export function searchPattern(value) {
  const equivalents = { i: '[iIİı]', c: '[cCçÇ]', g: '[gGğĞ]', o: '[oOöÖ]', s: '[sSşŞ]', u: '[uUüÜ]' };
  return [...value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i')]
    .map(c => equivalents[c] || c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
}
export async function citizenSearch(user, { q, type, status, from, to, page, pageSize }) {
  const terms = q.trim().split(/\s+/).slice(0, 8).map(searchPattern);
  const matchText = fields => ({ $and: terms.map(term => ({ $or: fields.map(field => ({ [field]: { $regex: term, $options: 'i' } })) })) });
  const date = field => (!from && !to ? {} : { [field]: { ...(from && { $gte: from }), ...(to && { $lte: new Date(to.getTime() + (to.getUTCHours() === 0 && to.getUTCMinutes() === 0 ? 86399999 : 0)) }) } });
  const branches = [];
  if (['all', 'request'].includes(type)) branches.push({ model: MunicipalityRequest, pipeline: [
    { $match: { citizen: user._id, deletedAt: null, ...(status && { status }), ...date('createdAt'), ...matchText(['title', 'trackingNumber', 'description', 'neighborhood', 'address']) } },
    { $project: { _id: 0, id: '$_id', type: { $literal: 'request' }, title: 1, summary: '$trackingNumber', status: 1, date: '$createdAt' } },
  ] });
  if (['all', 'content'].includes(type)) branches.push({ model: ContentItem, pipeline: [
    { $match: { $and: [visibleContentFilter(user), matchText(['title', 'summary', 'body', 'category', 'neighborhood']), ...(status ? [{ status }] : []), date('publishAt')] } },
    { $project: { _id: 0, id: '$_id', type: { $literal: 'content' }, title: 1, summary: 1, status: 1, date: '$publishAt' } },
  ] });
  if (['all', 'booking'].includes(type)) branches.push({ model: BookingSlot, pipeline: [
    { $match: { 'reservations.citizen': user._id, ...date('startAt'), ...matchText(['title']) } },
    { $set: { ownStates: { $map: { input: { $filter: { input: '$reservations', as: 'r', cond: { $eq: ['$$r.citizen', user._id] } } }, as: 'r', in: '$$r.state' } } } },
    { $set: { status: { $switch: { branches: [{ case: { $in: ['booked', '$ownStates'] }, then: 'booked' }, { case: { $in: ['attended', '$ownStates'] }, then: 'attended' }], default: 'cancelled' } } } },
    ...(status ? [{ $match: { status } }] : []),
    { $project: { _id: 0, id: '$_id', type: { $literal: 'booking' }, title: 1, status: 1, date: '$startAt' } },
  ] });
  const first = branches.shift();
  const pipeline = [...first.pipeline, ...branches.map(b => ({ $unionWith: { coll: b.model.collection.name, pipeline: b.pipeline } })),
    { $facet: { count: [{ $count: 'total' }], results: [{ $sort: { date: -1, type: 1, id: -1 } }, { $skip: (page - 1) * pageSize }, { $limit: pageSize }] } }];
  const [data] = await first.model.aggregate(pipeline).option({ maxTimeMS: env.dbQueryTimeoutMs });
  const total = data.count[0]?.total || 0;
  return { results: data.results, total, page, pageSize, limit: pageSize, pages: Math.ceil(total / pageSize) };
}
