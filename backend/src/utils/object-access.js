import mongoose from 'mongoose';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { ApiError } from './api-error.js';
import { hasPermission, isGlobalAdmin } from '../middleware/permissions.js';

const id = (value) => String(value?._id || value || '');
const deniedScope = () => { throw new ApiError(403, 'Hesabınızın görev alanı tanımlı değil. Sistem yöneticisine başvurun.', 'SCOPE_REQUIRED'); };
export function requireDepartment(user) {
  if (!mongoose.isValidObjectId(user?.department?._id || user?.department)) deniedScope();
  return user.department?._id || user.department;
}
export function requireNeighborhood(user) {
  if (typeof user?.neighborhood !== 'string' || !user.neighborhood.trim()) deniedScope();
  return user.neighborhood.trim();
}
export function departmentScope(user) {
  if (isGlobalAdmin(user)) return {};
  if (user?.role === 'vicePresident') {
    const departments = user.managedDepartments || [];
    if (!departments.length) deniedScope();
    return { department: { $in: departments } };
  }
  return { department: requireDepartment(user) };
}
export function requestScope(user) {
  if (isGlobalAdmin(user)) return {};
  if (user?.role === 'citizen') return { citizen: user._id || user.id };
  if (user?.role === 'manager') return { department: requireDepartment(user) };
  if (['vicePresident', 'readOnly', 'auditor', 'registry', 'receptionist'].includes(user?.role)) return departmentScope(user);
  if (user?.role === 'staff') return { department: requireDepartment(user), assignedStaff: user._id || user.id };
  if (user?.role === 'mukhtar') return { neighborhood: requireNeighborhood(user) };
  throw new ApiError(403, 'Bu kayda erişim yetkiniz bulunmuyor.', 'FORBIDDEN');
}
export function operationScope(user) {
  if (isGlobalAdmin(user)) return {};
  const scope = departmentScope(user);
  return user.role === 'staff' ? { ...scope, assignedStaff: user._id || user.id }
    : user.role === 'receptionist' ? { ...scope, createdBy: user._id || user.id, kind: 'application' } : scope;
}
export function canAccessRequest(user, item) {
  if (!item || item.deletedAt) return false;
  if (isGlobalAdmin(user)) return true;
  if (user?.role === 'citizen') return id(item.citizen) === id(user._id || user.id);
  if (user?.role === 'manager') return Boolean(user.department) && id(item.department) === id(user.department);
  if (user?.role === 'vicePresident') return (user.managedDepartments || []).some(value => id(value) === id(item.department));
  if (['readOnly', 'auditor'].includes(user?.role)) return Boolean(user.department) && id(item.department) === id(user.department);
  if (user?.role === 'staff') return Boolean(user.department) && id(item.department) === id(user.department) && id(item.assignedStaff) === id(user._id || user.id);
  if (user?.role === 'mukhtar') return Boolean(user.neighborhood?.trim()) && item.neighborhood === user.neighborhood.trim();
  return false;
}
export function assertRequestAccess(user, item) {
  if (!canAccessRequest(user, item)) throw new ApiError(404, 'Başvuru bulunamadı.', 'REQUEST_NOT_FOUND');
  return item;
}
export async function citizenScope(user) {
  if (isGlobalAdmin(user)) return {};
  if (user?.role === 'mukhtar') return { neighborhood: requireNeighborhood(user) };
  if (['manager', 'vicePresident'].includes(user?.role)) {
    const citizens = await MunicipalityRequest.distinct('citizen', { deletedAt: null, ...requestScope(user) });
    return { _id: { $in: citizens } };
  }
  throw new ApiError(403, 'Vatandaş kayıtlarını görüntüleme yetkiniz bulunmuyor.', 'FORBIDDEN');
}
export function publicationFilter(now = new Date()) {
  return { deletedAt: null, status: 'published', publishAt: { $lte: now },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] };
}
export function publicContentFilter(now = new Date()) {
  return { ...publicationFilter(now), targetAudience: 'all' };
}
export function visibleContentFilter(user, now = new Date()) {
  const audiences = [{ targetAudience: 'all' }];
  if (user?.role === 'citizen') {
    audiences.push({ targetAudience: 'citizens' });
    if (user.neighborhood) audiences.push({ targetAudience: 'neighborhood', neighborhood: user.neighborhood });
    if (user.notificationPreferences?.agriculture) audiences.push({ targetAudience: 'agricultureSubscribers' });
  } else if (hasPermission(user, 'content.read')) audiences.push({ targetAudience: 'staff' });
  return { $and: [publicationFilter(now), { $or: audiences }] };
}
export function contentScope(user, { write = false } = {}) {
  if (isGlobalAdmin(user)) return {};
  if (['manager', 'vicePresident'].includes(user?.role)) {
    departmentScope(user);
    return write ? { createdBy: user._id || user.id } : { $or: [
      { createdBy: user._id || user.id }, visibleContentFilter(user),
    ] };
  }
  if (!write && ['staff', 'mukhtar', 'readOnly', 'auditor'].includes(user?.role)) {
    if (user.role !== 'mukhtar') requireDepartment(user); else requireNeighborhood(user);
    return visibleContentFilter(user);
  }
  throw new ApiError(403, 'Bu içeriği yönetme yetkiniz bulunmuyor.', 'FORBIDDEN');
}
export const USER_DIRECTORY_FIELDS = 'firstName lastName email phone role department managedDepartments neighborhood isActive mustChangePassword createdAt lastLoginAt';
export const STAFF_SUMMARY_FIELDS = 'firstName lastName role department isActive';
export const CITIZEN_LIST_FIELDS = 'firstName lastName neighborhood createdAt isActive lastLoginAt';
export const CITIZEN_DETAIL_FIELDS = 'firstName lastName email phone address neighborhood isActive createdAt lastLoginAt';
export const PUBLIC_CONTENT_FIELDS = 'type title summary body category status isCritical coverImageUrl gallery attachments neighborhood address location startAt endAt publishAt expiresAt targetAudience details viewCount source.provider source.url source.fetchedAt createdAt updatedAt';
export function userDirectoryDto(document) {
  const item = document?.toObject ? document.toObject() : document;
  if (!item) return item;
  const dto = {};
  for (const field of ['_id', 'firstName', 'lastName', 'email', 'phone', 'role', 'department', 'neighborhood',
    'managedDepartments', 'address', 'isActive', 'mustChangePassword', 'createdAt', 'lastLoginAt']) {
    if (item[field] !== undefined) dto[field] = item[field];
  }
  return dto;
}

export function citizenRequestDto(document) {
  const item = document?.toObject ? document.toObject() : document;
  if (!item) return item;
  const value = {};
  for (const field of ['_id', 'trackingNumber', 'category', 'subcategory', 'title', 'description', 'neighborhood',
    'address', 'neighborhoodId', 'streetId', 'street', 'location', 'urgency', 'status', 'createdAt', 'updatedAt', 'completedAt', 'rating', 'ratingComment', 'media', 'completionFiles']) {
    if (item[field] !== undefined) value[field] = item[field];
  }
  if (item.department && typeof item.department === 'object' && item.department.name)
    value.department = { _id: item.department._id, name: item.department.name };
  value.history = (item.history || []).map((entry) => ({ status: entry.status, changedAt: entry.changedAt,
    ...(entry.publicNote && { note: entry.publicNote }) }));
  value.citizenNotes = (item.citizenNotes || []).map((entry) => ({ text: entry.text, origin: entry.origin || 'staff', createdAt: entry.createdAt }));
  return value;
}
export function adminRequestDto(user, document) {
  if (user?.role !== 'mukhtar') return document;
  const value = citizenRequestDto(document);
  const citizen = document.citizen;
  if (citizen?.firstName) value.citizen = { _id: citizen._id, firstName: citizen.firstName, lastName: citizen.lastName };
  return value;
}
export function notificationInboxDto(item) {
  const dto = {};
  for (const field of ['_id', 'title', 'message', 'imageUrl', 'linkedPage', 'isCritical', 'scheduledAt', 'createdAt']) {
    if (item[field] !== undefined) dto[field] = item[field];
  }
  return dto;
}
export function citizenNotificationFilter(user, now = new Date()) {
  const targets = [{ target: 'all' }, { target: 'users', users: user._id || user.id }];
  if (user.neighborhood) targets.push({ target: 'neighborhood', neighborhoods: user.neighborhood });
  if (user.notificationPreferences?.agriculture) targets.push({ target: 'agricultureSubscribers' });
  if (user.notificationPreferences?.events) targets.push({ target: 'eventSubscribers' });
  const preferences = user.notificationPreferences || {};
  const normalKinds = [];
  if (preferences.requestUpdates !== false) normalKinds.push({ kind: 'requestUpdate' });
  if (preferences.announcements !== false) normalKinds.push({ kind: 'announcement' }, { kind: { $exists: false } });
  if (preferences.agriculture) normalKinds.push({ target: 'agricultureSubscribers' });
  if (preferences.events) normalKinds.push({ target: 'eventSubscribers' });
  const channels = [];
  if (preferences.emergencies !== false) channels.push({ isCritical: true });
  if (normalKinds.length) channels.push({ isCritical: false, $or: normalKinds });
  return { deletedAt: null, status: { $in: ['queued', 'sent'] }, scheduledAt: { $lte: now },
    $and: [{ $or: targets }, { $or: channels.length ? channels : [{ _id: null }] }] };
}
