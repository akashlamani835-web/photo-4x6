// Core steps, kept apart from the page so they can be tested on their own.

export const MAX_BYTES = 2_000_000;   // "under 2 MB", read strictly (2 MiB would be 2,097,152)
export const MAX_WIDTH = 2400;        // 4 x 6 inches at 600 dpi is 2400 x 3600
export const MAX_INPUT = 50 * 1024 * 1024;
const HEIC_LIB = 'https://cdn.jsdelivr.net/npm/heic-to@1.6.7/dist/heic-to.js';

/** Largest 4:6 portrait box inside a w x h image. `pos` (0..1) slides it along the side that gets cut. */
export function cropBox(w, h, pos = 0.5) {
  const wide = w * 3 > h * 2;
  const cw = wide ? (h * 2) / 3 : w;
  const ch = wide ? h : (w * 3) / 2;
  return { x: (w - cw) * pos, y: (h - ch) * pos, w: cw, h: ch };
}

/** Output size: exactly 2:3, never larger than the crop itself, never wider than MAX_WIDTH. */
export function outputSize(cropWidth, scale = 1) {
  const k = Math.max(1, Math.floor((Math.min(cropWidth, MAX_WIDTH) * scale) / 2 + 1e-6));
  return { w: k * 2, h: k * 3 };
}

/** Look at the bytes, not the name: phones often send HEIC files called .jpg or with no type. */
export async function isHeic(file) {
  const b = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const text = String.fromCharCode(...b);
  if (text.slice(4, 8) !== 'ftyp') return false;
  const size = Math.min(64, new DataView(b.buffer).getUint32(0));
  return /hei[cxms]|hev[cxms]|mif1|msf1/.test(text.slice(8, size)) && !/avi[fs]/.test(text.slice(8, size));
}

/** Decode to an upright bitmap. JPEG rotation (EXIF) is applied by the browser. */
export async function decode(file) {
  if (!file.size) throw new Error('This file is empty.');
  if (file.size > MAX_INPUT) throw new Error('This file is over 50 MB. Please choose a smaller photo.');
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    if (!(await isHeic(file))) throw new Error('This file could not be read as a photo.');
  }
  // Safari reads HEIC itself; other browsers need a decoder, loaded only when it is needed.
  let lib;
  try { lib = await import(HEIC_LIB); }
  catch { throw new Error('The HEIC reader could not be loaded. Check your connection and try again.'); }
  try { return await lib.heicTo({ blob: file, type: 'bitmap' }); }
  catch { throw new Error('This HEIC photo could not be read. Try exporting it as a JPEG.'); }
}

const toJpeg = (canvas, q) => new Promise((ok, no) =>
  canvas.toBlob(b => (b ? ok(b) : no(new Error('The photo could not be saved.'))), 'image/jpeg', q));

/** Crop, resize, then lower quality (and only after that the size) until it fits under maxBytes. */
export async function render(bitmap, { pos = 0.5, maxBytes = MAX_BYTES } = {}) {
  const box = cropBox(bitmap.width, bitmap.height, pos);
  const canvas = document.createElement('canvas');
  for (let scale = 1; scale > 0.02; scale *= 0.8) {
    const size = outputSize(box.w, scale);
    canvas.width = size.w;
    canvas.height = size.h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';             // JPEG has no transparency
    ctx.fillRect(0, 0, size.w, size.h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, box.x, box.y, box.w, box.h, 0, 0, size.w, size.h);
    for (const quality of [0.92, 0.85, 0.78, 0.7]) {
      const blob = await toJpeg(canvas, quality);
      if (blob.size < maxBytes) return { blob, width: size.w, height: size.h, quality };
    }
  }
  throw new Error('This photo could not be made small enough.');
}
