import { ungzip } from 'pako';
import type { LoadedVgm } from './types.ts';

const VGM_MAGIC = [0x56, 0x67, 0x6d, 0x20] as const;

function hasVgmMagic(data: Uint8Array): boolean {
  return (
    data.length >= 4 &&
    data[0] === VGM_MAGIC[0] &&
    data[1] === VGM_MAGIC[1] &&
    data[2] === VGM_MAGIC[2] &&
    data[3] === VGM_MAGIC[3]
  );
}

function readUint32LE(data: Uint8Array, offset: number): number {
  return data[offset]! | (data[offset + 1]! << 8) | (data[offset + 2]! << 16) | (data[offset + 3]! << 24);
}

export function loadVgm(input: Uint8Array): LoadedVgm {
  let data = input;

  if (!hasVgmMagic(data)) {
    if (data.length < 4) {
      throw new Error('File is too small to be a VGM or VGZ file.');
    }

    const expectedSize = readUint32LE(data, data.length - 4);
    try {
      data = ungzip(data);
    } catch {
      throw new Error('Could not decompress VGZ file.');
    }

    if (data.length !== expectedSize && expectedSize > 0 && expectedSize < data.length) {
      data = data.subarray(0, expectedSize);
    }
  }

  if (!hasVgmMagic(data)) {
    throw new Error('No VGM header found in file.');
  }

  return {
    data,
    versionMajor: data[0x09]!,
    versionMinor: data[0x08]!,
  };
}

export function getVgmDataOffset(data: Uint8Array): number {
  const versionMajor = data[0x09]!;
  const versionMinor = data[0x08]!;

  if (versionMajor <= 1 && versionMinor < 0x50) {
    return 0x40;
  }

  return readUint32LE(data, 0x34) + 0x34;
}
