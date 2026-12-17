// Compares the original image against the circulated (suspect) image.
// 1. Alignment: aligns the images using OpenCV.js feature matching (with a scale/translation fallback).
// 2. Block comparison: compares the images in 8x8 pixel blocks.
// 3. Noise filtering: removes small, isolated difference regions.
//
// TODO (Role 2): Replace the diff metric with SSIM for better resilience to WhatsApp compression.

import { makeCanvas, widthOf, heightOf } from './image.js';

const W = 640; // Working width
const BS = 8; // Block size

let cvPromise = null;

// Resolves when OpenCV.js (loaded with <script async> in index.html) is ready.
// Rejects after timeoutMs so the app can continue with the fallback alignment.
export function loadOpenCV(timeoutMs = 90000) {
  if (!cvPromise) {
    cvPromise = new Promise((resolve, reject) => {
      const t0 = performance.now();
      const check = () => {
                // Resolve without a value: cv has a .then() method, so resolving with it loops forever
        if (window.cv && typeof window.cv.ORB === 'function') return resolve();
        if (performance.now() - t0 > timeoutMs) return reject(new Error('OpenCV did not load in time'));
        setTimeout(check, 100);
      };
      check();
    });
  }
  return cvPromise;
}

// Draws an image onto a w x h canvas while preserving its original aspect ratio
// (important for screenshots, which often have a different aspect ratio than the original)
function drawInto(im, w, h, sc, dx, dy) {
  const c = makeCanvas(w, h);
  const dw = w * sc;
  const dh = (dw * heightOf(im)) / widthOf(im);
    // willReadFrequently: this canvas is later read with getImageData
  c.getContext('2d', { willReadFrequently: true }).drawImage(im, (w - dw) / 2 + dx, (h - dh) / 2 + dy, dw, dh);
  return c;
}

  
// Draws an image onto a canvas for OpenCV, downscaled so its longest side is at most maxSide.
// Phone photos can be 4000px+, which makes ORB slow. Never upscales (that would only add blur).
function toNativeCanvas(im, maxSide = 1000) {
  const s = Math.min(1, maxSide / Math.max(widthOf(im), heightOf(im)));
  const w = Math.round(widthOf(im) * s);
  const h = Math.round(heightOf(im) * s);
  const c = makeCanvas(w, h);
  // willReadFrequently: OpenCV reads this canvas with getImageData
  c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, w, h);
  return c;
}

// Runs a single ORB + RANSAC homography pass; caller takes ownership of returned HMat
function tryAlignPass(cv, grayOrig, grayFake, maxFeatures, ratioThresh, ransacThresh) {
  let emptyMask = null, orb = null, kpOrig = null, kpFake = null;
  let desOrig = null, desFake = null, bf = null, matches = null;
  let srcPts = null, dstPts = null, inlierMask = null, HMat = null;

  try {
    orb = new cv.ORB(maxFeatures);
    kpOrig = new cv.KeyPointVector();
    kpFake = new cv.KeyPointVector();
    desOrig = new cv.Mat();
    desFake = new cv.Mat();
    emptyMask = new cv.Mat();
    orb.detectAndCompute(grayOrig, emptyMask, kpOrig, desOrig);
    orb.detectAndCompute(grayFake, emptyMask, kpFake, desFake);

    if (desOrig.empty() || desFake.empty() || kpOrig.size() < 10 || kpFake.size() < 10) {
      return null;
    }

    bf = new cv.BFMatcher(cv.NORM_HAMMING, false);
    matches = new cv.DMatchVectorVector();
    bf.knnMatch(desFake, desOrig, matches, 2);

    const goodSrc = [];
    const goodDst = [];
    for (let i = 0; i < matches.size(); i++) {
      const pair = matches.get(i);
      if (pair.size() >= 2) {
        const m = pair.get(0);
        const n = pair.get(1);
        if (m.distance < ratioThresh * n.distance) {
          const ptFake = kpFake.get(m.queryIdx).pt;
          const ptOrig = kpOrig.get(m.trainIdx).pt;
          goodSrc.push(ptFake.x, ptFake.y);
          goodDst.push(ptOrig.x, ptOrig.y);
        }
      }
      pair.delete();
    }

    if (goodSrc.length / 2 < 10) {
      return null;
    }

    srcPts = cv.matFromArray(goodSrc.length / 2, 1, cv.CV_32FC2, goodSrc);
    dstPts = cv.matFromArray(goodDst.length / 2, 1, cv.CV_32FC2, goodDst);
    inlierMask = new cv.Mat();
    HMat = cv.findHomography(srcPts, dstPts, cv.RANSAC, ransacThresh, inlierMask);

    if (HMat.empty()) {
      return null;
    }

    let inliers = 0;
    for (let i = 0; i < inlierMask.rows; i++) {
      if (inlierMask.data[i]) inliers++;
    }
    if (inliers < 8) return null;

    const resultH = HMat;
    HMat = null; // Transferred to caller
    return { HMat: resultH, inliers };
  } finally {
    [emptyMask, orb, kpOrig, kpFake, desOrig, desFake, bf, matches, srcPts, dstPts, inlierMask, HMat]
      .forEach((obj) => { if (obj && typeof obj.delete === 'function') obj.delete(); });
  }
}

// Smart alignment using OpenCV.js: detects keypoints (ORB) and computes a perspective transform (Homography)
function alignWithOpenCV(original, fake, W, H) {
  const cv = window.cv;
  if (!cv || typeof cv.ORB !== 'function') {
    return null;
  }

  const cOrig = drawInto(original, W, H, 1, 0, 0);
  const cFakeNative = toNativeCanvas(fake);

  let matOrig = null, matFake = null;
  let grayOrig = null, grayFake = null, grayFakeBlur = null;
  let HMat = null, warpedFake = null, onesMask = null, warpedMask = null;

  try {
    matOrig = cv.imread(cOrig);
    matFake = cv.imread(cFakeNative);

    grayOrig = new cv.Mat();
    grayFake = new cv.Mat();
    cv.cvtColor(matOrig, grayOrig, cv.COLOR_RGBA2GRAY);
    cv.cvtColor(matFake, grayFake, cv.COLOR_RGBA2GRAY);

    // Pass 1: Fast standard alignment
    let aligned = tryAlignPass(cv, grayOrig, grayFake, 1200, 0.75, 5.0);

    // Pass 2: Sensitive fallback for low-res/upscaled originals, 4K suspect images, or screenshots with UI
    if (!aligned) {
      grayFakeBlur = new cv.Mat();
      cv.GaussianBlur(grayFake, grayFakeBlur, new cv.Size(3, 3), 0);
      aligned = tryAlignPass(cv, grayOrig, grayFakeBlur, 2500, 0.80, 6.0);
    }

    if (!aligned) {
      return null;
    }

    HMat = aligned.HMat;
    const inliers = aligned.inliers;

    // Warp the suspect image onto the original frame and generate a valid-region mask
    warpedFake = new cv.Mat();
    const dsize = new cv.Size(W, H);
    // Light gray (not black) where the suspect image doesn't reach, so it doesn't look like something was blacked out
    cv.warpPerspective(matFake, warpedFake, HMat, dsize, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar(225, 225, 225, 255));

    onesMask = cv.Mat.ones(matFake.rows, matFake.cols, cv.CV_8UC1);
    warpedMask = new cv.Mat();
    cv.warpPerspective(onesMask, warpedMask, HMat, dsize, cv.INTER_NEAREST, cv.BORDER_CONSTANT, new cv.Scalar(0));

    const cB = makeCanvas(W, H);
    // Must be the first getContext call on cB (imshow calls it without options)
    cB.getContext('2d', { willReadFrequently: true });
    cv.imshow(cB, warpedFake);

    const validPixels = new Uint8Array(warpedMask.data);

    return { cA: cOrig, cB, validPixels, inliers };
  } catch (err) {
    console.warn('OpenCV alignment fallback:', err);
    return null;
  } finally {
    [matOrig, matFake, grayOrig, grayFake, grayFakeBlur, HMat, warpedFake, onesMask, warpedMask]
      .forEach((obj) => { if (obj && typeof obj.delete === 'function') obj.delete(); });
  }
}

function gray(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const g = new Float32Array(c.width * c.height);
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return g;
}

// Two-stage fallback alignment: coarse (128px) followed by fine (320px)
function alignFallback(A, B, H) {
  const sw = 128;
  const sh = Math.round((H * sw) / W);
  const f = W / sw;
  const ga = gray(drawInto(A, sw, sh, 1, 0, 0));
  let best = { e: Infinity, sc: 1, dx: 0, dy: 0 };
  // Wide search range: a screenshot may be scaled up, scaled down, or shifted
  for (let sc = 0.7; sc <= 1.401; sc += 0.025) {
    const gb = gray(drawInto(B, sw, sh, sc, 0, 0));
    for (let dy = -20; dy <= 20; dy++) {
      for (let dx = -16; dx <= 16; dx++) {
        let e = 0;
        let n = 0;
        for (let y = Math.max(0, dy) + 4; y < Math.min(sh, sh + dy) - 4; y += 2) {
          for (let x = Math.max(0, dx) + 4; x < Math.min(sw, sw + dx) - 4; x += 2) {
            e += Math.abs(ga[y * sw + x] - gb[(y - dy) * sw + (x - dx)]);
            n++;
          }
        }
        e /= n;
        if (e < best.e) best = { e, sc, dx: dx * f, dy: dy * f };
      }
    }
  }
  const rw = 320;
  const rh = Math.round((H * rw) / W);
  const g2 = W / rw;
  const ra = gray(drawInto(A, rw, rh, 1, 0, 0));
  let fine = { ...best, e: Infinity };
  for (let sc = best.sc - 0.016; sc <= best.sc + 0.0161; sc += 0.004) {
    const rb = gray(drawInto(B, rw, rh, sc, best.dx / g2, best.dy / g2));
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        let e = 0;
        let n = 0;
        for (let y = 24; y < rh - 24; y += 3) {
          for (let x = 24; x < rw - 24; x += 3) {
            e += Math.abs(ra[y * rw + x] - rb[(y - dy) * rw + (x - dx)]);
            n++;
          }
        }
        e /= n;
        if (e < fine.e) fine = { e, sc, dx: best.dx + dx * g2, dy: best.dy + dy * g2 };
      }
    }
  }
  return fine;
}

function blur(d, w, h) {
  const o = new Float32Array(d.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let k = 0; k < 3; k++) {
        let s = 0;
        let n = 0;
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const xx = x + i;
            const yy = y + j;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            s += d[(yy * w + xx) * 4 + k];
            n++;
          }
        }
        o[(y * w + x) * 4 + k] = s / n;
      }
    }
  }
  return o;
}

// Structural Similarity (SSIM) constants for 8-bit luminance [0..255]
const SSIM_C1 = (0.01 * 255) ** 2; // 6.5025
const SSIM_C2 = (0.05 * 255) ** 2; // 162.5625 (tuned for social media compression)
const SSIM_SCALE = 75; // Maps (1 - ssim) onto the [0..75] dissimilarity scale used by findEdits

function blockSSIMScore(a, b, w, x0, y0, x1, y1) {
  let sumA = 0;
  let sumB = 0;
  let n = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      sumA += 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
      sumB += 0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2];
      n++;
    }
  }

  const muA = sumA / n;
  const muB = sumB / n;
  let varA = 0;
  let varB = 0;
  let cov = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      const dA = (0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]) - muA;
      const dB = (0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2]) - muB;
      varA += dA * dA;
      varB += dB * dB;
      cov += dA * dB;
    }
  }

  varA /= n;
  varB /= n;
  cov /= n;

  const num = (2 * muA * muB + SSIM_C1) * (2 * cov + SSIM_C2);
  const den = (muA * muA + muB * muB + SSIM_C1) * (varA + varB + SSIM_C2);
  const ssim = den > 0 ? num / den : 1;

  return (1 - Math.max(0, Math.min(1, ssim))) * SSIM_SCALE;
}

/** Compares the original image against the circulated image (fake). Returns a comparison object. */
export function compare(original, fake) {
  const H = Math.round((W * heightOf(original)) / widthOf(original));
  const gx = Math.ceil(W / BS);
  const gy = Math.ceil(H / BS);

  // Try smart OpenCV alignment first; fall back to grid search if it fails
  const cvAligned = alignWithOpenCV(original, fake, W, H);
  let cA, cB, validBlocks, match;

  if (cvAligned) {
    match = { method: 'opencv', inliers: cvAligned.inliers };
    cA = cvAligned.cA;
    cB = cvAligned.cB;
    validBlocks = new Uint8Array(gx * gy);
    for (let by = 0; by < gy; by++) {
      for (let bx = 0; bx < gx; bx++) {
        let allInside = 1;
        for (let y = by * BS; y < Math.min(H, by * BS + BS); y++) {
          for (let x = bx * BS; x < Math.min(W, bx * BS + BS); x++) {
            if (!cvAligned.validPixels[y * W + x]) {
              allInside = 0;
              break;
            }
          }
          if (!allInside) break;
        }
        validBlocks[by * gx + bx] = allInside;
      }
    }
  } else {
    match = { method: 'fallback', inliers: 0 };
    const p = alignFallback(original, fake, H);
    cA = drawInto(original, W, H, 1, 0, 0);
    cB = drawInto(fake, W, H, p.sc, p.dx, p.dy);

    // Exact rectangle where drawInto rendered `fake` (inset by 1px to avoid 3x3 blur edge bleed)
    const dw = W * p.sc;
    const dh = (dw * heightOf(fake)) / widthOf(fake);
    const rx0 = (W - dw) / 2 + p.dx + 1;
    const ry0 = (H - dh) / 2 + p.dy + 1;
    const rx1 = rx0 + dw - 2;
    const ry1 = ry0 + dh - 2;

    validBlocks = new Uint8Array(gx * gy);
    for (let by = 0; by < gy; by++) {
      const y0 = by * BS;
      const y1 = Math.min(H, y0 + BS);
      for (let bx = 0; bx < gx; bx++) {
        const x0 = bx * BS;
        const x1 = Math.min(W, x0 + BS);
        validBlocks[by * gx + bx] = x0 >= rx0 && x1 <= rx1 && y0 >= ry0 && y1 <= ry1 ? 1 : 0;
      }
    }
  }

  // Share of the original covered by the suspect image after alignment (0..1).
  // A small overlap means the comparison is based on a small piece and is weak evidence.
  let nValid = 0;
  for (let i = 0; i < validBlocks.length; i++) nValid += validBlocks[i];
  const coverage = nValid / validBlocks.length;
  const a = blur(cA.getContext('2d').getImageData(0, 0, W, H).data, W, H);
  const b = blur(cB.getContext('2d').getImageData(0, 0, W, H).data, W, H);
  const score = new Float32Array(gx * gy);
  for (let by = 0; by < gy; by++) {
    const y0 = by * BS;
    const y1 = Math.min(H, y0 + BS);
    for (let bx = 0; bx < gx; bx++) {
      const x0 = bx * BS;
      const x1 = Math.min(W, x0 + BS);
      score[by * gx + bx] = blockSSIMScore(a, b, W, x0, y0, x1, y1);
    }
  }
  return { cA, cB, W, H, gx, gy, score, validBlocks, match, coverage };
}



/** sensitivity: 10 (less sensitive) to 60 (more sensitive) */
export function findEdits(L, sensitivity = 40) {
  const t = 70 - sensitivity;
  const { gx, gy, score, validBlocks } = L;
  const raw = new Uint8Array(gx * gy);
  const m = new Uint8Array(gx * gy);
  const valid = validBlocks;
  const inside = (x, y) => x >= 0 && y >= 0 && x < gx && y < gy;
  for (let y = 0; y < gy; y++) {
    for (let x = 0; x < gx; x++) {
      const i = y * gx + x;
      raw[i] = valid[i] && score[i] > t ? 1 : 0;
    }
  }
  // Keep a block only if it has at least 2 flagged neighbors
  for (let y = 0; y < gy; y++) {
    for (let x = 0; x < gx; x++) {
      if (!raw[y * gx + x]) continue;
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && inside(x + i, y + j) && raw[(y + j) * gx + x + i]) n++;
      if (n >= 2) m[y * gx + x] = 1;
    }
  }
  // Connected regions smaller than 8 blocks are treated as noise
  const seen = new Uint8Array(gx * gy);
  for (let s0 = 0; s0 < m.length; s0++) {
    if (!m[s0] || seen[s0]) continue;
    const stack = [s0];
    const comp = [];
    seen[s0] = 1;
    while (stack.length) {
      const c = stack.pop();
      comp.push(c);
      const cx = c % gx;
      const cy = (c - cx) / gx;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          if (!inside(cx + i, cy + j)) continue;
          const k = (cy + j) * gx + cx + i;
          if (m[k] && !seen[k]) {
            seen[k] = 1;
            stack.push(k);
          }
        }
      }
    }
    if (comp.length < 8) for (const c of comp) m[c] = 0;
  }
  // Dilate by 1 block in every direction to cover borders
  const d = new Uint8Array(m);
  for (let y = 0; y < gy; y++) {
    for (let x = 0; x < gx; x++) {
      if (!m[y * gx + x]) continue;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (inside(x + i, y + j) && valid[(y + j) * gx + x + i]) d[(y + j) * gx + x + i] = 1;
    }
  }
  let nv = 0;
  let nc = 0;
  for (let i = 0; i < d.length; i++) {
    if (valid[i]) {
      nv++;
      if (d[i]) nc++;
    }
  }
  return {
    mask: d,
    samePercent: nv ? Math.round((100 * (nv - nc)) / nv) : 0,
    changedPercent: nv ? (100 * nc) / nv : 0,
  };
}

export const DEFAULT_SENSITIVITY = 40;
// An OpenCV match counts as the true source only with enough RANSAC inliers and enough overlap.
// An AI edit can replace most of the pixels (e.g. the background), so % identical alone is not enough.
const MIN_INLIERS = 30;
const MIN_COVERAGE = 0.2;

/** Decides whether the compared image is the source of the fake. Uses a fixed sensitivity, so the result doesn't move with the slider. */
export function assessMatch(L) {
  const { match, coverage } = L;
  const { samePercent, changedPercent } = findEdits(L, DEFAULT_SENSITIVITY);
  const isSource =
    match.method === 'opencv' ? match.inliers >= MIN_INLIERS && coverage >= MIN_COVERAGE : samePercent >= 60;
  return { isSource, inliers: match.inliers, coverage, samePercent, changedPercent };
}

/** Headline number for a confirmed source: % identical when most of it matches, otherwise % edited. Shared by Result and makeProof. */
export function headlineFor(samePercent) {
  return samePercent >= 60
    ? { value: samePercent, label: 'מהתמונה זהה למקור' }
    : { value: 100 - samePercent, label: 'מהתמונה נערך' };
}

/** Draws the edited regions. cover=true masks them completely (for the proof image). */
export function paintEdits(ctx, L, mask, cover, color = '#d1235f') {
  const { gx, gy } = L;
  const on = (x, y) => x >= 0 && y >= 0 && x < gx && y < gy && mask[y * gx + x];
  for (let y = 0; y < gy; y++) {
    for (let x = 0; x < gx; x++) {
      if (!mask[y * gx + x]) continue;
      ctx.fillStyle = color;
      ctx.globalAlpha = cover ? 1 : 0.28;
      ctx.fillRect(x * BS, y * BS, BS, BS);
      if (cover && (x + y) % 2 === 0) {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#fff';
        ctx.fillRect(x * BS, y * BS, BS, BS);
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let y = 0; y < gy; y++) {
    for (let x = 0; x < gx; x++) {
      if (!on(x, y)) continue;
      const X = x * BS;
      const Y = y * BS;
      if (!on(x, y - 1)) { ctx.moveTo(X, Y); ctx.lineTo(X + BS, Y); }
      if (!on(x, y + 1)) { ctx.moveTo(X, Y + BS); ctx.lineTo(X + BS, Y + BS); }
      if (!on(x - 1, y)) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + BS); }
      if (!on(x + 1, y)) { ctx.moveTo(X + BS, Y); ctx.lineTo(X + BS, Y + BS); }
    }
  }
  ctx.stroke();
}

/** Generates the proof image: masked fake on the left, original on the right, and a summary caption below. */
export function makeProof(L, edits) {
  const { cA, cB, W: w, H: h } = L;
  const gap = 16;
  const cap = 64;
  const P = makeCanvas(w * 2 + gap, h + cap);
  const x = P.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, P.width, P.height);
  x.drawImage(cA, w + gap, 0);
  const t = makeCanvas(w, h);
  const tx = t.getContext('2d');
  tx.drawImage(cB, 0, 0);
  paintEdits(tx, L, edits.mask, true);
  x.drawImage(t, 0, 0);
  x.fillStyle = '#1b1530';
  x.font = '700 20px Heebo, sans-serif';
  x.textAlign = 'right';
  x.direction = 'rtl';
  x.fillText('המקור', P.width - 12, h + 28);
  x.fillText('התמונה שהופצה – אזורים שנערכו מכוסים', w - 12, h + 28);
  x.font = '400 15px Heebo, sans-serif';
  x.fillStyle = '#5d566b';
  const head = headlineFor(edits.samePercent);
  x.fillText(`${head.value}% ${head.label} · הופק ב-${new Date().toLocaleDateString('he-IL')}`, P.width - 12, h + 52);
  return P.toDataURL('image/png');
}