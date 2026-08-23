import { Router } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';

export const updateRouter = Router();

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const updatesDirectory = path.resolve(currentDirectory, '../../updates');
const manifestPath = path.join(updatesDirectory, 'latest.json');

updateRouter.get('/latest', async (request, response, next) => {
  try {
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
    response.json({
      success: true,
      data: {
        ...manifest,
        downloadUrl: `${request.protocol}://${request.get('host')}/api/updates/download`,
      },
    });
  } catch (error) {
    next(Object.assign(error, { status: 503, code: 'UPDATE_NOT_AVAILABLE' }));
  }
});

updateRouter.get('/download', async (_request, response, next) => {
  try {
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
    const installerPath = path.join(updatesDirectory, manifest.fileName);
    await fs.access(installerPath);
    response.download(installerPath, manifest.fileName);
  } catch (error) {
    next(Object.assign(error, { status: 404, code: 'UPDATE_FILE_NOT_FOUND' }));
  }
});
