import { downloadBlob, extractInputToZip } from '../core/zip-builder.ts';

export type FileJobStatus = 'pending' | 'processing' | 'done' | 'error';

export interface FileJob {
  id: string;
  file: File;
  status: FileJobStatus;
  message: string;
  version?: string;
  instrumentCount?: number;
  sourceCount?: number;
  zipBlob?: Blob;
  zipName?: string;
}

const SUPPORTED_FILE_PATTERN = /\.(vgm|vgz|zip)$/i;

export class App {
  private readonly root: HTMLElement;
  private readonly dropZone: HTMLElement;
  private readonly fileInput: HTMLInputElement;
  private readonly folderInput: HTMLInputElement;
  private readonly fileList: HTMLElement;
  private readonly installBtn: HTMLButtonElement;
  private jobs: FileJob[] = [];
  private installPrompt: BeforeInstallPromptEvent | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.dropZone = this.require('#drop-zone');
    this.fileInput = this.require('#file-input');
    this.folderInput = this.require('#folder-input');
    this.fileList = this.require('#file-list');
    this.installBtn = this.require('#install-btn');

    this.bindEvents();
  }

  private require<T extends HTMLElement>(selector: string): T {
    const element = this.root.querySelector(selector);
    if (!element) {
      throw new Error(`Missing element: ${selector}`);
    }
    return element as T;
  }

  private bindEvents(): void {
    this.dropZone.addEventListener('click', () => this.fileInput.click());
    this.dropZone.addEventListener('dragover', (event) => {
      event.preventDefault();
      this.dropZone.classList.add('drop-zone--active');
    });
    this.dropZone.addEventListener('dragleave', () => {
      this.dropZone.classList.remove('drop-zone--active');
    });
    this.dropZone.addEventListener('drop', (event) => {
      event.preventDefault();
      this.dropZone.classList.remove('drop-zone--active');
      void this.handleFiles(event.dataTransfer?.files ?? null);
    });

    this.fileInput.addEventListener('change', () => {
      void this.handleFiles(this.fileInput.files);
      this.fileInput.value = '';
    });

    this.folderInput.addEventListener('change', () => {
      void this.handleFiles(this.folderInput.files);
      this.folderInput.value = '';
    });

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.installPrompt = event;
      this.installBtn.hidden = false;
    });

    this.installBtn.addEventListener('click', async () => {
      if (!this.installPrompt) return;
      await this.installPrompt.prompt();
      this.installPrompt = null;
      this.installBtn.hidden = true;
    });
  }

  private async handleFiles(fileList: FileList | null): Promise<void> {
    if (!fileList || fileList.length === 0) return;

    const files = [...fileList].filter((file) => SUPPORTED_FILE_PATTERN.test(file.name));
    if (files.length === 0) {
      this.showBanner('No .vgm, .vgz, or .zip files were found in the selection.');
      return;
    }

    for (const file of files) {
      const job: FileJob = {
        id: crypto.randomUUID(),
        file,
        status: 'pending',
        message: 'Waiting…',
      };
      this.jobs.unshift(job);
      void this.processJob(job);
    }

    this.render();
  }

  private async processJob(job: FileJob): Promise<void> {
    job.status = 'processing';
    job.message = /\.zip$/i.test(job.file.name) ? 'Reading archive and extracting instruments…' : 'Extracting instruments…';
    this.render();

    try {
      const bytes = new Uint8Array(await job.file.arrayBuffer());
      const { zipBlob, zipName, message, version, instrumentCount, sourceCount } = await extractInputToZip(
        bytes,
        job.file.name,
      );

      job.status = 'done';
      job.version = version;
      job.instrumentCount = instrumentCount;
      job.sourceCount = sourceCount;
      job.zipBlob = zipBlob;
      job.zipName = zipName;
      job.message = message;

      if (this.jobs.filter((item) => item.status === 'done').length === 1 && this.jobs.length === 1) {
        downloadBlob(zipBlob, zipName);
      }
    } catch (error) {
      job.status = 'error';
      job.message = error instanceof Error ? error.message : 'Failed to process file.';
    }

    this.render();
  }

  private render(): void {
    this.fileList.replaceChildren();

    if (this.jobs.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'file-list__empty';
      empty.textContent = 'Processed files will appear here.';
      this.fileList.append(empty);
      return;
    }

    for (const job of this.jobs) {
      this.fileList.append(this.renderJob(job));
    }
  }

  private renderJob(job: FileJob): HTMLElement {
    const item = document.createElement('article');
    item.className = `file-item file-item--${job.status}`;

    const title = document.createElement('h2');
    title.className = 'file-item__title';
    title.textContent = job.file.name;

    const meta = document.createElement('p');
    meta.className = 'file-item__meta';
    meta.textContent = this.formatJobMeta(job);

    item.append(title, meta);

    if (job.status === 'done' && job.zipBlob && job.zipName) {
      const actions = document.createElement('div');
      actions.className = 'file-item__actions';

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn--primary';
      button.textContent = `Download ${job.zipName}`;
      button.addEventListener('click', () => downloadBlob(job.zipBlob!, job.zipName!));

      actions.append(button);
      item.append(actions);
    }

    return item;
  }

  private formatJobMeta(job: FileJob): string {
    if (job.sourceCount !== undefined) {
      return job.message;
    }

    if (job.version !== undefined && job.instrumentCount !== undefined) {
      return `VGM v${job.version} · ${job.message}`;
    }

    return job.message;
  }

  private showBanner(message: string): void {
    const banner = this.require<HTMLElement>('#banner');
    banner.hidden = false;
    banner.textContent = message;
    window.setTimeout(() => {
      banner.hidden = true;
    }, 4000);
  }
}

export function mountApp(root: HTMLElement): App {
  return new App(root);
}
