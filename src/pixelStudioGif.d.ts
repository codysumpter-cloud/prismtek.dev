export type GifExportFrame = {
  pixels: string[];
  durationMs: number;
};

export type ImportedGifFrame = {
  pixels: string[];
  durationMs: number;
  width: number;
  height: number;
};

export function collectGifExportColors(frames: GifExportFrame[]): string[];

export function createAnimatedGifBlob(options: {
  size: number;
  frames: GifExportFrame[];
  loopCount?: number;
}): Blob;

export function supportsGifFrameImport(): boolean;

export function decodeGifFileToPixelFrames(file: File, targetSize: number): Promise<ImportedGifFrame[]>;
