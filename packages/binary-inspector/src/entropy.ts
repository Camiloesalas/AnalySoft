import type { PeSectionInfo } from '@analysoft/types';

export function computeShannonEntropy(data: Buffer): number {
  const len = data.length;
  if (len === 0) return 0;

  const freq = new Uint32Array(256);
  for (let i = 0; i < len; i++) {
    freq[data[i]]++;
  }

  let entropy = 0;
  for (let b = 0; b < 256; b++) {
    const count = freq[b];
    if (count === 0) continue;
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return Math.round(entropy * 100) / 100;
}

export function averageSectionEntropy(sections: PeSectionInfo[]): number {
  if (sections.length === 0) return 0;
  const total = sections.reduce((sum, s) => sum + s.entropy, 0);
  return Math.round((total / sections.length) * 100) / 100;
}

