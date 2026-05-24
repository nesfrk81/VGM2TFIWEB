import JSZip from 'jszip';
import { extractFromVgm } from './extract.ts';
import { isZipArchiveName, tfiEntryNameForTrack, zipFileName } from './naming.ts';
import type { ExtractResult, TfiPatch } from './types.ts';

export interface VgmArchiveEntry {
  path: string;
  data: Uint8Array;
}

export interface ArchiveExtractResult {
  sourceCount: number;
  instrumentCount: number;
  patches: TfiPatch[];
  sources: Array<{ name: string; patchCount: number; version: string }>;
}

export async function listVgmEntriesFromZip(input: Uint8Array): Promise<VgmArchiveEntry[]> {
  const zip = await JSZip.loadAsync(input);
  const entries: VgmArchiveEntry[] = [];

  for (const [path, file] of Object.entries(zip.files)) {
    if (file.dir || !/\.(vgm|vgz)$/i.test(path)) {
      continue;
    }

    entries.push({
      path,
      data: await file.async('uint8array'),
    });
  }

  entries.sort((left, right) =>
    left.path.localeCompare(right.path, undefined, { numeric: true, sensitivity: 'base' }),
  );

  return entries;
}

export async function extractArchive(input: Uint8Array): Promise<ArchiveExtractResult> {
  const entries = await listVgmEntriesFromZip(input);
  if (entries.length === 0) {
    throw new Error('No .vgm or .vgz files found in ZIP archive.');
  }

  const patches: TfiPatch[] = [];
  const sources: ArchiveExtractResult['sources'] = [];

  for (let trackIndex = 0; trackIndex < entries.length; trackIndex += 1) {
    const entry = entries[trackIndex]!;
    const result = extractFromVgm(entry.data, entry.path);
    const trackPatches = result.patches.map((patch, instrumentIndex) => ({
      index: patches.length + instrumentIndex,
      name: tfiEntryNameForTrack(trackIndex, entry.path, instrumentIndex),
      data: patch.data,
    }));

    patches.push(...trackPatches);
    sources.push({
      name: entry.path,
      patchCount: trackPatches.length,
      version: `${result.versionMajor}.${result.versionMinor}`,
    });
  }

  return {
    sourceCount: entries.length,
    instrumentCount: patches.length,
    patches,
    sources,
  };
}

export async function buildZipFromPatches(patches: TfiPatch[]): Promise<Blob> {
  const zip = new JSZip();

  for (const patch of patches) {
    zip.file(patch.name, patch.data);
  }

  return zip.generateAsync({ type: 'blob' });
}

export function getZipDownloadName(sourceName: string): string {
  return zipFileName(sourceName);
}

export function shouldProcessAsArchive(sourceName: string): boolean {
  return isZipArchiveName(sourceName);
}

export async function extractArchiveToZip(
  input: Uint8Array,
  archiveName: string,
): Promise<{ result: ArchiveExtractResult; zipBlob: Blob; zipName: string }> {
  const result = await extractArchive(input);
  const zipBlob = await buildZipFromPatches(result.patches);

  return {
    result,
    zipBlob,
    zipName: getZipDownloadName(archiveName),
  };
}

export async function extractSingleToZip(
  input: Uint8Array,
  sourceName: string,
): Promise<{ result: ExtractResult; zipBlob: Blob; zipName: string }> {
  const result = extractFromVgm(input, sourceName);
  const zipBlob = await buildZipFromPatches(result.patches);

  return {
    result,
    zipBlob,
    zipName: getZipDownloadName(sourceName),
  };
}

export async function extractInputToZip(
  input: Uint8Array,
  sourceName: string,
): Promise<{
  zipBlob: Blob;
  zipName: string;
  message: string;
  version?: string;
  instrumentCount: number;
  sourceCount?: number;
}> {
  if (shouldProcessAsArchive(sourceName)) {
    const { result, zipBlob, zipName } = await extractArchiveToZip(input, sourceName);
    const trackLabel = result.sourceCount === 1 ? 'track' : 'tracks';
    const instrumentLabel = result.instrumentCount === 1 ? 'instrument' : 'instruments';

    return {
      zipBlob,
      zipName,
      sourceCount: result.sourceCount,
      instrumentCount: result.instrumentCount,
      message:
        result.instrumentCount === 0
          ? `Processed ${result.sourceCount} ${trackLabel}, but no YM2612 instruments were found.`
          : `Processed ${result.sourceCount} ${trackLabel}, found ${result.instrumentCount} ${instrumentLabel}.`,
    };
  }

  const { result, zipBlob, zipName } = await extractSingleToZip(input, sourceName);

  return {
    zipBlob,
    zipName,
    version: `${result.versionMajor}.${result.versionMinor}`,
    instrumentCount: result.patches.length,
    message:
      result.patches.length === 0
        ? 'No YM2612 instruments found.'
        : `Found ${result.patches.length} instrument${result.patches.length === 1 ? '' : 's'}.`,
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
