// Image helpers: opening a file, drawing on a canvas, image size

export async function decode(file) {
  try {
    return await createImageBitmap(file);
  } catch {
    return await new Promise((resolve, reject) => {
      const im = new Image();
      const url = URL.createObjectURL(file);
      const cleanup = () => URL.revokeObjectURL(url);
      im.onload = () => {
        cleanup();
        resolve(im);
      };
      im.onerror = () => {
        cleanup();
        reject(new Error(`לא ניתן לפענח את קובץ התמונה "${file?.name || 'ללא שם'}".`));
      };
      im.src = url;
    });
  }
}

export const widthOf = (im) => im.naturalWidth || im.width;
export const heightOf = (im) => im.naturalHeight || im.height;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function toCanvas(src, w, h) {
  const c = makeCanvas(w, h);
  c.getContext('2d').drawImage(src, 0, 0, w, h);
  return c;
}

// Downscaled image for display (data URL)
export function thumbnail(src, w = 300) {
const srcW = widthOf(src) || w;
const srcH = heightOf(src) || w;
const h = Math.max(1, Math.round((w * srcH) / srcW));
return toCanvas(src, w, h).toDataURL('image/jpeg', 0.82);
}
