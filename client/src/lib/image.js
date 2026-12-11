// Image helpers: opening a file, drawing on a canvas, image size

export async function decode(file) {
  try {
    return await createImageBitmap(file);
  } catch {
    return await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = URL.createObjectURL(file);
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
  const h = Math.round((w * heightOf(src)) / widthOf(src));
  return toCanvas(src, w, h).toDataURL('image/jpeg', 0.82);
}
