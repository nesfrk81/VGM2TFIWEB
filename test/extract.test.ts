import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { extractFromVgm } from '../src/core/extract.ts';
import { tfiEntryName, tfiEntryNameForTrack, zipFileName } from '../src/core/naming.ts';
import { serializeTfi } from '../src/core/tfi-writer.ts';
import { extractArchive, listVgmEntriesFromZip } from '../src/core/zip-builder.ts';
import { Ym2612Tracker } from '../src/core/ym2612-tracker.ts';
import { parseVgmCommands } from '../src/core/vgm-parser.ts';
import type { Instrument } from '../src/core/types.ts';

function ym2612Write(reg: number, val: number): Uint8Array {
  return Uint8Array.from([0x52, reg, val]);
}

function buildMinimalVgm(commands: Uint8Array): Uint8Array {
  const header = new Uint8Array(0x40);
  header[0] = 0x56;
  header[1] = 0x67;
  header[2] = 0x6d;
  header[3] = 0x20;
  header[8] = 0x01;
  header[9] = 0x01;

  const eof = Uint8Array.from([0x66]);
  const combined = new Uint8Array(header.length + commands.length + eof.length);
  combined.set(header, 0);
  combined.set(commands, header.length);
  combined.set(eof, header.length + commands.length);
  return combined;
}

function buildSampleInstrumentCommands(): Uint8Array {
  const chunks = [
    ym2612Write(0x30, 0x37),
    ym2612Write(0x40, 0x10),
    ym2612Write(0x50, 0x1f),
    ym2612Write(0x60, 0x08),
    ym2612Write(0x70, 0x04),
    ym2612Write(0x80, 0x88),
    ym2612Write(0x90, 0x00),
    ym2612Write(0x34, 0x22),
    ym2612Write(0x44, 0x7f),
    ym2612Write(0x54, 0x10),
    ym2612Write(0x64, 0x08),
    ym2612Write(0x74, 0x04),
    ym2612Write(0x84, 0x88),
    ym2612Write(0x94, 0x00),
    ym2612Write(0xb0, 0x07),
    ym2612Write(0x28, 0xf0),
  ];

  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const commands = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    commands.set(chunk, offset);
    offset += chunk.length;
  }
  return commands;
}

describe('tfi naming helpers', () => {
  it('builds zip and tfi names from source files', () => {
    expect(zipFileName('song.vgm')).toBe('song_TFI.zip');
    expect(zipFileName('folder/My Track.vgz')).toBe('My Track_TFI.zip');
    expect(zipFileName('Sonic Collection.zip')).toBe('Sonic Collection_TFI.zip');
    expect(tfiEntryName('My Track.vgm', 0)).toBe('My_Track_0.tfi');
    expect(tfiEntryName('folder/level1.vgm', 3)).toBe('level1_3.tfi');
    expect(tfiEntryNameForTrack(0, '01 - Title Theme.vgz', 0)).toBe('01_Title_Theme_0.tfi');
    expect(tfiEntryNameForTrack(0, '01 - Green Hill Zone.vgz', 2)).toBe('01_Green_Hill_Zone_2.tfi');
    expect(tfiEntryNameForTrack(9, '10 - Star Light Zone.vgz', 0)).toBe('10_Star_Light_Zone_0.tfi');
  });
});

describe('serializeTfi', () => {
  it('writes 42-byte TFI payloads', () => {
    const instrument: Instrument = {
      algo: 7,
      feedback: 0,
      id: 0,
      fileId: 0,
      op: [
        {
          multiple: 7,
          detune: 0,
          totalLevel: 16,
          rateScale: 0,
          envAttack: 31,
          envDecay: 8,
          envSustain: 4,
          envRelease: 8,
          envRelLevel: 8,
          envType: 0,
        },
        {
          multiple: 2,
          detune: 0,
          totalLevel: 127,
          rateScale: 0,
          envAttack: 16,
          envDecay: 8,
          envSustain: 4,
          envRelease: 8,
          envRelLevel: 8,
          envType: 0,
        },
        {
          multiple: 0,
          detune: 0,
          totalLevel: 127,
          rateScale: 0,
          envAttack: 0,
          envDecay: 0,
          envSustain: 0,
          envRelease: 0,
          envRelLevel: 0,
          envType: 0,
        },
        {
          multiple: 0,
          detune: 0,
          totalLevel: 127,
          rateScale: 0,
          envAttack: 0,
          envDecay: 0,
          envSustain: 0,
          envRelease: 0,
          envRelLevel: 0,
          envType: 0,
        },
      ],
    };

    const data = serializeTfi(instrument);
    expect(data.length).toBe(42);
    expect(data[0]).toBe(7);
    expect(data[1]).toBe(0);
    expect(data[2]).toBe(7);
    expect(data[3]).toBe(3);
    expect(data[4]).toBe(16);
    expect(data[6]).toBe(31);
  });
});

describe('extractFromVgm', () => {
  it('extracts a unique instrument from a minimal VGM stream', () => {
    const vgm = buildMinimalVgm(buildSampleInstrumentCommands());
    const result = extractFromVgm(vgm, 'sample.vgm');

    expect(result.versionMajor).toBe(1);
    expect(result.versionMinor).toBe(1);
    expect(result.patches).toHaveLength(1);
    expect(result.patches[0]?.name).toBe('sample_0.tfi');
    expect(result.patches[0]?.data.length).toBe(42);
    expect(result.patches[0]?.data[0]).toBe(7);
    expect(result.patches[0]?.data[6]).toBe(31);
  });

  it('deduplicates volume variants of the same patch', () => {
    const tracker = new Ym2612Tracker();
    tracker.reset();

    const commands = buildSampleInstrumentCommands();
    parseVgmCommands(buildMinimalVgm(commands), tracker, 0);

    const louderVariant = new Uint8Array(commands.length + 6);
    louderVariant.set(commands, 0);
    louderVariant.set(ym2612Write(0x40, 0x05), commands.length);
    louderVariant.set(ym2612Write(0x28, 0xf0), commands.length + 3);

    parseVgmCommands(buildMinimalVgm(louderVariant), tracker, 0);

    const deduped = tracker.deduplicateInstruments();
    expect(deduped).toHaveLength(1);
    expect(deduped[0]?.op[0].totalLevel).toBe(5);
  });
});

describe('zip archive extraction', () => {
  it('lists and sorts vgm entries from a zip archive', async () => {
    const firstTrack = buildMinimalVgm(buildSampleInstrumentCommands());
    const zip = new JSZip();
    zip.file('10 - Marble Zone.vgz', firstTrack);
    zip.file('02 - Green Hill Zone.vgz', firstTrack);
    zip.file('readme.txt', 'ignore me');

    const archiveBytes = await zip.generateAsync({ type: 'uint8array' });
    const entries = await listVgmEntriesFromZip(archiveBytes);

    expect(entries).toHaveLength(2);
    expect(entries[0]?.path).toBe('02 - Green Hill Zone.vgz');
    expect(entries[1]?.path).toBe('10 - Marble Zone.vgz');
  });

  it('extracts all tracks from a zip into numbered tfi names', async () => {
    const track = buildMinimalVgm(buildSampleInstrumentCommands());
    const zip = new JSZip();
    zip.file('02 - Green Hill Zone.vgz', track);
    zip.file('10 - Marble Zone.vgz', track);

    const archiveBytes = await zip.generateAsync({ type: 'uint8array' });
    const result = await extractArchive(archiveBytes);

    expect(result.sourceCount).toBe(2);
    expect(result.instrumentCount).toBe(2);
    expect(result.patches[0]?.name).toBe('01_Green_Hill_Zone_0.tfi');
    expect(result.patches[1]?.name).toBe('02_Marble_Zone_0.tfi');
  });
});
