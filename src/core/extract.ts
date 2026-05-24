import { loadVgm } from './vgm-loader.ts';
import { tfiEntryName } from './naming.ts';
import { parseVgmCommands } from './vgm-parser.ts';
import { serializeTfi } from './tfi-writer.ts';
import { Ym2612Tracker } from './ym2612-tracker.ts';
import type { ExtractResult, TfiPatch } from './types.ts';

export function extractFromVgm(input: Uint8Array, sourceName: string): ExtractResult {
  const loaded = loadVgm(input);
  const tracker = new Ym2612Tracker();

  tracker.reset();
  parseVgmCommands(loaded.data, tracker, 0);

  const uniqueInstruments = tracker.deduplicateInstruments();
  const patches: TfiPatch[] = uniqueInstruments.map((instrument, index) => ({
    index,
    name: tfiEntryName(sourceName, index),
    data: serializeTfi(instrument),
  }));

  return {
    versionMajor: loaded.versionMajor,
    versionMinor: loaded.versionMinor,
    patches,
  };
}

export { extractFromVgm as extractFromBytes };
