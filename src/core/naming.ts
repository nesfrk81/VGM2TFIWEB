export function sanitizeBaseName(sourceName: string): string {
  return sourceName
    .replace(/^.*[/\\]/, '')
    .replace(/\.[^.]+$/, '')
    .replace(/\s*-\s*/g, '_')
    .replace(/ /g, '_')
    .replace(/[^\w.-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

export function stripLeadingTrackNumber(baseName: string): string {
  return baseName.replace(/^\d+_/, '');
}

export function tfiEntryName(sourceName: string, index: number): string {
  return `${tfiEntryPrefix(sourceName)}${index}.tfi`;
}

export function tfiEntryPrefix(sourceName: string): string {
  return `${sanitizeBaseName(sourceName)}_`;
}

export function tfiEntryNameForTrack(trackIndex: number, sourceName: string, instrumentIndex: number): string {
  const trackNumber = String(trackIndex + 1).padStart(2, '0');
  const baseName = stripLeadingTrackNumber(sanitizeBaseName(sourceName));
  return `${trackNumber}_${baseName}_${instrumentIndex}.tfi`;
}

export function zipFileName(sourceName: string): string {
  const baseName = sourceName.replace(/^.*[/\\]/, '');
  const stem = /\.zip$/i.test(baseName)
    ? baseName.replace(/\.zip$/i, '')
    : baseName.replace(/\.(vgm|vgz)$/i, '');
  return `${stem}_TFI.zip`;
}

export function isZipArchiveName(sourceName: string): boolean {
  return /\.zip$/i.test(sourceName.replace(/^.*[/\\]/, ''));
}
