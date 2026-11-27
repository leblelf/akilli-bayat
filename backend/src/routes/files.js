import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import { writeFile, lstat } from 'node:fs/promises';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { assertRequestAccess, operationScope } from '../utils/object-access.js';
import { hasPermission } from '../middleware/permissions.js';
import { OperationRecord } from '../models/operation-record.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { FileRecord } from '../models/file.js';
import { MunicipalityRequest } from '../models/municipality-request.js';
import { AuditLog } from '../models/audit-log.js';
import { storagePath, scanFile, validateUpload } from '../services/private-files.js';

export const fileRouter = Router();
for (const name of ['requestId', 'operationId', 'fileId']) fileRouter.param(name, (_req, _res, next, value) =>
  /^[a-f0-9]{24}$/iu.test(value) ? next() : next(new ApiError(400, 'Kayıt kimliği geçersiz.', 'INVALID_ID')));
const uploadLimit = rateLimit({ windowMs: 60000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { success: false, message: 'Dosya işlemi sınırına ulaşıldı. Daha sonra tekrar deneyin.', code: 'RATE_LIMITED' } });
const upload = multer({ storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: 1, fields: 0, parts: 1 } }).single('file');
const dto = (file) => ({ _id: file.id, originalName: file.originalName, mimeType: file.mimeType,
  size: file.size, scanStatus: file.scanStatus, createdAt: file.createdAt });
const requestFor = async (user, id) => {
  const item = await MunicipalityRequest.findOne({ _id: id, deletedAt: null });
  if (!item) throw new ApiError(404, 'Başvuru bulunamadı.', 'REQUEST_NOT_FOUND');
  return assertRequestAccess(user, item);
};
const fileFor = async (user, id) => {
  const file = await FileRecord.findOne({ _id: id, deletedAt: null }).select('+storageKey');
  if (!file) throw new ApiError(404, 'Dosya bulunamadı.', 'FILE_NOT_FOUND');
  if (file.operation) await operationFor(user, file.operation); else await requestFor(user, file.request);
  return file;
};
const audit = (req, action, file) => AuditLog.create({ actor: req.user.id, action, resourceType: 'File',
  resourceId: file.id, after: { requestId: file.request, operationId: file.operation, scanStatus: file.scanStatus }, ipAddress: req.ip });
const operationFor = async (user, id, write = false) => {
  if (!hasPermission(user, write ? 'operations.update' : 'operations.read')) throw new ApiError(403, 'Evrak dosyası yetkiniz bulunmuyor.', 'FORBIDDEN');
  const item = await OperationRecord.findOne({ _id: id, ...operationScope(user) });
  if (!item) throw new ApiError(404, 'Kayıt bulunamadı.', 'RECORD_NOT_FOUND');
  if (write && !['draft', 'rejected', 'inProgress'].includes(item.status)) throw new ApiError(409, 'Onaydaki veya kapalı kaydın ekleri değiştirilemez.', 'INVALID_STATE');
  return item;
};
fileRouter.get('/admin/operations/records/:operationId/attachments', authenticate, requirePermission('operations.read'), asyncHandler(async (req, res) => {
  await operationFor(req.user, req.params.operationId);
  const files = await FileRecord.find({ operation: req.params.operationId, deletedAt: null }).sort({ createdAt: -1 }).limit(10);
  res.json({ success: true, data: files.map(dto) });
}));
fileRouter.post('/admin/operations/records/:operationId/attachments', authenticate, requirePermission('files.write'), uploadLimit,
  asyncHandler(async (req, _res, next) => { await operationFor(req.user, req.params.operationId, true); if (await FileRecord.countDocuments({ operation: req.params.operationId, deletedAt: null }) >= 10) throw new ApiError(409, 'En fazla 10 ek yüklenebilir.', 'ATTACHMENT_LIMIT'); next(); }), upload,
  asyncHandler(async (req, res) => {
    const metadata = validateUpload(req.file), key = crypto.randomUUID() + '.bin', filePath = await storagePath(key);
    await writeFile(filePath, req.file.buffer, { flag: 'wx', mode: 0o600 });
    const scanStatus = await scanFile(filePath);
    const file = await FileRecord.create({ ...metadata, storageKey: key, owner: req.user.id, operation: req.params.operationId, size: req.file.size, scanStatus, sha256: crypto.createHash('sha256').update(req.file.buffer).digest('hex') });
    await audit(req, 'operation.file.uploaded', file);
    res.status(201).json({ success: true, data: dto(file) });
  }));

fileRouter.get('/requests/:requestId/attachments', authenticate, requirePermission('files.read'), asyncHandler(async (req, res) => {
  await requestFor(req.user, req.params.requestId);
  const files = await FileRecord.find({ request: req.params.requestId, deletedAt: null }).sort({ createdAt: -1 }).limit(10);
  res.json({ success: true, data: files.map(dto) });
}));
fileRouter.post('/requests/:requestId/attachments', authenticate, requirePermission('files.write'), uploadLimit,
  asyncHandler(async (req, _res, next) => {
    req.uploadRequest = await requestFor(req.user, req.params.requestId);
    if (await FileRecord.countDocuments({ request: req.params.requestId, deletedAt: null }) >= 10)
      throw new ApiError(409, 'Bir başvuruya en fazla 10 dosya eklenebilir.', 'ATTACHMENT_LIMIT');
    next();
  }), upload, asyncHandler(async (req, res) => {
    const metadata = validateUpload(req.file);
    const key = crypto.randomUUID() + '.bin';
    const filePath = await storagePath(key);
    await writeFile(filePath, req.file.buffer, { flag: 'wx', mode: 0o600 });
    const scanStatus = await scanFile(filePath);
    const file = await FileRecord.create({ ...metadata, storageKey: key, owner: req.user.id, request: req.params.requestId,
      size: req.file.size, scanStatus, sha256: crypto.createHash('sha256').update(req.file.buffer).digest('hex') });
    await MunicipalityRequest.updateOne({ _id: req.params.requestId }, { $addToSet: { media: file.id } });
    await audit(req, 'file.uploaded', file);
    res.status(201).json({ success: true, data: dto(file), message:
      scanStatus === 'clean' ? 'Dosya kaydedildi ve tarandı.' : scanStatus === 'rejected' ? 'Dosya güvenlik taramasında reddedildi.' :
        'Dosya karantinaya kaydedildi. Güvenlik taraması tamamlanana kadar indirilemez.' });
  }));
fileRouter.get('/files/:fileId', authenticate, requirePermission('files.read'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: dto(await fileFor(req.user, req.params.fileId)) });
}));
fileRouter.get('/files/:fileId/download', authenticate, requirePermission('files.read'), asyncHandler(async (req, res) => {
  const file = await fileFor(req.user, req.params.fileId);
  if (file.scanStatus !== 'clean') throw new ApiError(423, 'Dosya güvenlik taraması tamamlanmadı veya dosya reddedildi.', 'FILE_QUARANTINED');
  const filePath = await storagePath(file.storageKey);
  const stat = await lstat(filePath).catch(() => null);
  if (!stat?.isFile() || stat.isSymbolicLink()) throw new ApiError(404, 'Dosya bulunamadı.', 'FILE_NOT_FOUND');
  await audit(req, 'file.downloaded', file);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.type(file.mimeType);
  res.download(filePath, file.originalName);
}));
fileRouter.delete('/files/:fileId', authenticate, requirePermission('files.write'), asyncHandler(async (req, res) => {
  const file = await fileFor(req.user, req.params.fileId);
  if (file.operation) await operationFor(req.user, file.operation, true);
  if (req.user.role === 'citizen' && String(file.owner) !== req.user.id)
    throw new ApiError(403, 'Bu dosyayı silemezsiniz.', 'FORBIDDEN');
  file.deletedAt = new Date(); await file.save();
  await audit(req, 'file.deleted', file);
  res.json({ success: true, data: { deleted: true } });
}));
