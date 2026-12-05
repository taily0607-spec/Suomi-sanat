// Bộ dữ liệu cố định cho kiểm thử: chỉ gồm 30 từ mẫu, độc lập với các pack thật.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
export const sampleFetcher = (root) => async (u) => {
  if (u.endsWith('data/index.json')) {
    const idx = JSON.parse(await readFile(path.join(root, u), 'utf8'));
    return { ...idx, packs: ['packs/sample-30.json'] };
  }
  return JSON.parse(await readFile(path.join(root, u), 'utf8'));
};
