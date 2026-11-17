import { CONFIG } from '../config';

/**
 * Validação e compressão de fotos no cliente — RNF02 (≤ 1 min) e RNF03 (integridade).
 * O re-encode via canvas também remove metadados EXIF (ESPECIFICACAO.md §20).
 */
export interface ProcessedPhoto {
  blob: Blob;
  width: number;
  height: number;
  bytes: number;
  originalBytes: number;
  ms: number;
}

export class PhotoError extends Error {}

export function validateImageFile(file: File): string | null {
  if (!(CONFIG.PHOTO_TYPES as readonly string[]).includes(file.type))
    return `${file.name}: formato não suportado (use JPEG, PNG ou WebP).`;
  if (file.size > CONFIG.PHOTO_MAX_BYTES) return `${file.name}: arquivo maior que 15 MB.`;
  return null;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function processPhoto(file: File): Promise<ProcessedPhoto> {
  const t0 = performance.now();
  const typeErr = validateImageFile(file);
  if (typeErr) throw new PhotoError(typeErr);

  const bmp = await createImageBitmap(file);
  const { width: w0, height: h0 } = bmp;
  if (Math.min(w0, h0) < CONFIG.PHOTO_MIN_DIMENSION) {
    bmp.close();
    throw new PhotoError(
      `${file.name}: resolução ${w0}×${h0} abaixo do mínimo de ${CONFIG.PHOTO_MIN_DIMENSION}×${CONFIG.PHOTO_MIN_DIMENSION} px.`,
    );
  }
  const scale = Math.min(1, CONFIG.PHOTO_MAX_DIMENSION / Math.max(w0, h0));
  const width = Math.round(w0 * scale);
  const height = Math.round(h0 * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoError('Não foi possível processar a imagem neste navegador.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, width, height);
  bmp.close();

  const blob =
    (await canvasToBlob(canvas, 'image/webp', CONFIG.PHOTO_QUALITY)) ??
    (await canvasToBlob(canvas, 'image/jpeg', CONFIG.PHOTO_QUALITY));
  if (!blob) throw new PhotoError(`${file.name}: falha na compressão.`);
  return { blob, width, height, bytes: blob.size, originalBytes: file.size, ms: performance.now() - t0 };
}

/** Processa um lote respeitando o limite de 60 s do RNF02. */
export async function processPhotos(
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ ok: ProcessedPhoto[]; errors: string[]; ms: number }> {
  const t0 = performance.now();
  const ok: ProcessedPhoto[] = [];
  const errors: string[] = [];
  const deadline = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), CONFIG.PHOTO_TIMEOUT_MS));
  let done = 0;
  const work = Promise.all(
    files.map(async (f) => {
      try {
        ok.push(await processPhoto(f));
      } catch (e) {
        errors.push(e instanceof Error ? e.message : String(e));
      } finally {
        onProgress?.(++done, files.length);
      }
    }),
  );
  const res = await Promise.race([work, deadline]);
  if (res === 'timeout') errors.push('Tempo limite de 1 minuto excedido no processamento das fotos.');
  return { ok, errors, ms: performance.now() - t0 };
}
