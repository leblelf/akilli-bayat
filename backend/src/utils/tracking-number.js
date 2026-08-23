import { customAlphabet } from 'nanoid';
import { MunicipalityRequest } from '../models/municipality-request.js';

const createCode = customAlphabet('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 6);

export async function generateTrackingNumber() {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const trackingNumber = `BYT-${year}-${createCode()}`;
    if (!(await MunicipalityRequest.exists({ trackingNumber }))) {
      return trackingNumber;
    }
  }
  throw new Error('Benzersiz takip numarası üretilemedi');
}
