// Ham veriyi yükler. Adres görelidir: statik kopyada da aynı şekilde çalışır.

import { buildModel } from './stats/model.js';

export async function loadModel() {
  const response = await fetch('api/data.json');
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail ?? `Veri alınamadı (${response.status}).`);
  }
  return buildModel(await response.json());
}
