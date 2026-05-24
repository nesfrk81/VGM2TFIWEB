# VGM2TFI Web

Extract **YM2612 FM instrument patches** from Sega Mega Drive / Genesis **VGM**, **VGZ**, and **ZIP** archives — entirely in your browser.

[**Live demo**](https://nesfrk81.github.io/VGM2TFIWEB/)

Based on [vgm2tfi](https://gitlab.com/consolethinks/vgm2tfi) by Shiru / Consolethinks. Output is the [TFI format](https://vgmrips.net/wiki/TFI_File_Format) used by TFM Music Maker, FMDrive, and other compatible tools.

All processing happens locally. Files are never uploaded to a server.

## Features

- Drop or browse `.vgm`, `.vgz`, and `.zip` files
- ZIP archives with many rips (e.g. full-game VGM packs) are unpacked and processed in one go
- Optional folder upload for batch processing
- One download ZIP per upload, suffixed with `_TFI` so it never collides with the source file
- Installable PWA — works offline after the first visit
- Deployed as a static site on GitHub Pages

## Usage

1. Open the [live app](https://nesfrk81.github.io/VGM2TFIWEB/) or run it locally (`npm run dev`).
2. Drop a VGM/VGZ file, a ZIP of rips, or choose files/folder.
3. Download the generated `{name}_TFI.zip`.

If you upload a single file, the download starts automatically when extraction finishes.

## Output naming

### Download ZIP

| Upload | Download |
|--------|----------|
| `song.vgm` | `song_TFI.zip` |
| `Sonic the Hedgehog.zip` | `Sonic the Hedgehog_TFI.zip` |

### TFI files inside

**Single track** (`song.vgm`):

```
song_0.tfi
song_1.tfi
…
```

**Multi-track archive** (tracks sorted naturally by filename):

```
01_Title_Theme_0.tfi
01_Title_Theme_1.tfi
02_Green_Hill_Zone_0.tfi
02_Green_Hill_Zone_1.tfi
…
```

The two-digit prefix is the track order inside the archive. Leading track numbers from source filenames (e.g. `01 - Title Theme.vgz`) are not repeated in the name.

## Development

```bash
npm install
npm run dev      # local dev server
npm test         # unit tests
npm run build    # production build
npm run preview  # preview production build
```

## GitHub Pages

This repo deploys automatically on push to `main` via GitHub Actions.

1. Fork or clone this repository.
2. Go to **Settings → Pages** and set the source to **GitHub Actions**.
3. Push to `main`. The workflow builds, tests, and publishes to Pages.

The app is served from `/VGM2TFIWEB/`. If you fork under a different repo name, update `base` in [`vite.config.ts`](vite.config.ts).

## Credits

- Original **VGM2TFI** by [Shiru](https://shiru.untergrund.net/)
- POSIX port by [Consolethinks](https://gitlab.com/consolethinks/vgm2tfi)
- TypeScript web port references [nezvers/VGM2TFI-Windows](https://github.com/nezvers/VGM2TFI-Windows)
- [TFI file format](https://vgmrips.net/wiki/TFI_File_Format) — VGMRips wiki

## License

This web port is provided as-is for use with VGM rips and TFI-compatible tools. Respect the licensing of the original vgm2tfi project when redistributing derived work.
