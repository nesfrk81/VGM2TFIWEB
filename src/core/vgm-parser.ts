import { getVgmDataOffset } from './vgm-loader.ts';
import { Ym2612Tracker } from './ym2612-tracker.ts';

export function parseVgmCommands(data: Uint8Array, tracker: Ym2612Tracker, fileId = 0): void {
  const size = data.length;
  let offset = getVgmDataOffset(data);
  tracker.resetChannels();

  while (offset < size) {
    const tag = data[offset]!;
    offset += 1;

    switch (tag) {
      case 0x4f:
      case 0x50:
      case 0x62:
      case 0x63:
        offset += 1;
        break;
      case 0x51:
      case 0x54:
      case 0x61:
        offset += 2;
        break;
      case 0x66:
        offset = size;
        break;
      case 0x67:
        offset += 2 + readUint32LE(data, offset + 2);
        break;
      case 0xe0:
        offset += 4;
        break;
      case 0x52:
      case 0x53:
        tracker.writeFm(tag - 0x52, data[offset]!, data[offset + 1]!, fileId);
        offset += 2;
        break;
      default:
        break;
    }

    if (tag >= 0x30 && tag <= 0x4e) offset += 1;
    if (tag >= 0x55 && tag <= 0x5f) offset += 2;
    if (tag >= 0xa0 && tag <= 0xbf) offset += 2;
    if (tag >= 0xc0 && tag <= 0xdf) offset += 3;
    if (tag >= 0xe1 && tag <= 0xff) offset += 4;
  }
}

function readUint32LE(data: Uint8Array, offset: number): number {
  return data[offset]! | (data[offset + 1]! << 8) | (data[offset + 2]! << 16) | (data[offset + 3]! << 24);
}
