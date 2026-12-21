// Shared comparison engine used by the page and the local comparison worker.
(function (root) {
function makeCanvas(width, height) {
  const canvas = typeof document === 'undefined'
    ? new OffscreenCanvas(width, height)
    : document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
const widthOf = (image) => image.naturalWidth || image.width;
const heightOf = (image) => image.naturalHeight || image.height;
// Compares the original image against the circulated (suspect) image.
// 1. Alignment: aligns the images using OpenCV.js feature matching (with a scale/translation fallback).
// 2. Block comparison: compares the images in 8x8 pixel blocks.
// 3. Noise filtering: removes small, isolated difference regions.

const W = 640; // Working width
const BS = 8; // Block size

let cvPromise = null;

// Resolves once OpenCV.js has initialized in the current browser context.
// Rejects after timeoutMs so the app can continue with the fallback alignment.
function loadOpenCV(timeoutMs = 90000) {
  if (!cvPromise) {
    cvPromise = new Promise((resolve, reject) => {
      const t0 = performance.now();
      const check = () => {
        // Resolve without a value: cv has a .then() method, so resolving with it loops forever
        if (root.cv && typeof root.cv.ORB === 'function') return resolve();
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
function drawInto(im, w, h, sc, dx, dy, createCanvas = makeCanvas) {
  const c = createCanvas(w, h);
  const dw = w * sc;
  const dh = (dw * heightOf(im)) / widthOf(im);
  // willReadFrequently: this canvas is later read with getImageData
  c.getContext('2d', { willReadFrequently: true }).drawImage(im, (w - dw) / 2 + dx, (h - dh) / 2 + dy, dw, dh);
  return c;
}

// Draws an image onto a canvas for OpenCV, downscaled so its longest side is at most maxSide.
// Phone photos can be 4000px+, which makes ORB slow. Never upscales (that would only add blur).
function toNativeCanvas(im, maxSide = 1000, createCanvas = makeCanvas) {
  const s = Math.min(1, maxSide / Math.max(widthOf(im), heightOf(im)));
  const w = Math.round(widthOf(im) * s);
  const h = Math.round(heightOf(im) * s);
  const c = createCanvas(w, h);
  // willReadFrequently: OpenCV reads this canvas with getImageData
  c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, w, h);
  return c;
}

// Read pixels through Canvas so the same comparison core works with HTML and Offscreen canvases.
function canvasToMat(cv, canvas) {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  return cv.matFromImageData(pixels);
}

// Smart alignment using OpenCV.js: detects keypoints (ORB) and computes a perspective transform (Homography)
function alignWithOpenCV(original, fake, W, H, cv, createCanvas = makeCanvas) {
  if (!cv || typeof cv.ORB !== 'function') {
    return null;
  }

  const cOrig = drawInto(original, W, H, 1, 0, 0, createCanvas);
  const cFakeNative = toNativeCanvas(fake, 1000, createCanvas);

  let matOrig = null, matFake = null;
  let grayOrig = null, grayFake = null, emptyMask = null;
  let orb = null, kpOrig = null, kpFake = null;
  let desOrig = null, desFake = null;
  let bf = null, matches = null;
  let srcPts = null, dstPts = null, inlierMask = null, HMat = null;
  let warpedFake = null, onesMask = null, warpedMask = null;

  try {
    matOrig = canvasToMat(cv, cOrig);
    matFake = canvasToMat(cv, cFakeNative);

    grayOrig = new cv.Mat();
    grayFake = new cv.Mat();
    cv.cvtColor(matOrig, grayOrig, cv.COLOR_RGBA2GRAY);
    cv.cvtColor(matFake, grayFake, cv.COLOR_RGBA2GRAY);

    // Step 1: Detect keypoints and compute descriptors (ORB)
    orb = new cv.ORB(2000);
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

    // Step 2: Match descriptors and filter weak matches (Lowe's Ratio Test)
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
        if (m.distance < 0.75 * n.distance) {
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

    // Step 3: Compute alignment matrix (Homography) while ignoring edited regions (RANSAC)
    srcPts = cv.matFromArray(goodSrc.length / 2, 1, cv.CV_32FC2, goodSrc);
    dstPts = cv.matFromArray(goodDst.length / 2, 1, cv.CV_32FC2, goodDst);
    inlierMask = new cv.Mat();
    HMat = cv.findHomography(srcPts, dstPts, cv.RANSAC, 5.0, inlierMask);

    if (HMat.empty()) {
      return null;
    }

    let inliers = 0;
    for (let i = 0; i < inlierMask.rows; i++) {
      if (inlierMask.data[i]) inliers++;
    }
    if (inliers < 8) return null;

    // Step 4: Warp the suspect image onto the original frame and generate a valid-region mask
    warpedFake = new cv.Mat();
    const dsize = new cv.Size(W, H);
    // Light gray (not black) where the suspect image doesn't reach, so it doesn't look like something was blacked out
    cv.warpPerspective(matFake, warpedFake, HMat, dsize, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar(225, 225, 225, 255));

    onesMask = cv.Mat.ones(matFake.rows, matFake.cols, cv.CV_8UC1);
    warpedMask = new cv.Mat();
    cv.warpPerspective(onesMask, warpedMask, HMat, dsize, cv.INTER_NEAREST, cv.BORDER_CONSTANT, new cv.Scalar(0));

    const cB = createCanvas(W, H);
    const context = cB.getContext('2d', { willReadFrequently: true });
    const pixels = new Uint8ClampedArray(warpedFake.data);
    context.putImageData(new ImageData(pixels, warpedFake.cols, warpedFake.rows), 0, 0);

    const validPixels = new Uint8Array(warpedMask.data);

    return { cA: cOrig, cB, validPixels, inliers };
  } catch (err) {
    console.warn('OpenCV alignment fallback:', err);
    return null;
  } finally {
    [matOrig, matFake, grayOrig, grayFake, emptyMask, orb, kpOrig, kpFake, desOrig, desFake, bf, matches, srcPts, dstPts, inlierMask, HMat, warpedFake, onesMask, warpedMask]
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
function alignFallback(A, B, H, createCanvas = makeCanvas) {
  const sw = 128;
  const sh = Math.round((H * sw) / W);
  const f = W / sw;
  const ga = gray(drawInto(A, sw, sh, 1, 0, 0, createCanvas));
  let best = { e: Infinity, sc: 1, dx: 0, dy: 0 };
  // Wide search range: a screenshot may be scaled up, scaled down, or shifted
  for (let sc = 0.7; sc <= 1.401; sc += 0.025) {
    const gb = gray(drawInto(B, sw, sh, sc, 0, 0, createCanvas));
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
  const ra = gray(drawInto(A, rw, rh, 1, 0, 0, createCanvas));
  let fine = { ...best, e: Infinity };
  for (let sc = best.sc - 0.016; sc <= best.sc + 0.0161; sc += 0.004) {
    const rb = gray(drawInto(B, rw, rh, sc, best.dx / g2, best.dy / g2, createCanvas));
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

/** Compares the original image against the circulated image (fake). Returns a comparison object. */
function compare(original, fake, { cv = globalThis.cv, createCanvas = makeCanvas } = {}) {
  const H = Math.round((W * heightOf(original)) / widthOf(original));
  const gx = Math.ceil(W / BS);
  const gy = Math.ceil(H / BS);

  // Try smart OpenCV alignment first; fall back to grid search if it fails
  const cvAligned = alignWithOpenCV(original, fake, W, H, cv, createCanvas);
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
    const p = alignFallback(original, fake, H, createCanvas);
    cA = drawInto(original, W, H, 1, 0, 0, createCanvas);
    cB = drawInto(fake, W, H, p.sc, p.dx, p.dy, createCanvas);
    const mx = Math.ceil((Math.abs(p.dx) + (W * Math.abs(1 - p.sc)) / 2) / BS) + 1;
    const my = Math.ceil((Math.abs(p.dy) + (H * Math.abs(1 - p.sc)) / 2) / BS) + 1;
    validBlocks = new Uint8Array(gx * gy);
    for (let y = 0; y < gy; y++) {
      for (let x = 0; x < gx; x++) {
        validBlocks[y * gx + x] = x >= mx && y >= my && x < gx - mx && y < gy - my ? 1 : 0;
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

  // Use exact pixel diff when full-frame OpenCV alignment is strong (so subtle face swaps aren't smeared),
  // and allow a 2px neighborhood tolerance only for cropped/low-inlier alignments with corner drift.
  const tol =
    match.method === 'opencv' && match.inliers >= 40 && coverage >= 0.7 ? 0 : 2;

  const score = new Float32Array(gx * gy);
  for (let by = 0; by < gy; by++) {
    for (let bx = 0; bx < gx; bx++) {
      let s = 0;
      let n = 0;
      for (let y = by * BS; y < Math.min(H, by * BS + BS); y++) {
        for (let x = bx * BS; x < Math.min(W, bx * BS + BS); x++) {
          const i = (y * W + x) * 4;
          let minDiff = Infinity;
          for (let dy = -tol; dy <= tol; dy++) {
            const yy = y + dy;
            if (yy < 0 || yy >= H) continue;
            for (let dx = -tol; dx <= tol; dx++) {
              const xx = x + dx;
              if (xx < 0 || xx >= W) continue;
              const j = (yy * W + xx) * 4;
              const diff = Math.max(
                Math.abs(a[i] - b[j]),
                Math.abs(a[i + 1] - b[j + 1]),
                Math.abs(a[i + 2] - b[j + 2])
              );
              if (diff < minDiff) minDiff = diff;
            }
          }
          s += minDiff;
          n++;
        }
      }
      score[by * gx + bx] = s / n;
    }
  }
  return { cA, cB, W, H, gx, gy, score, validBlocks, match, coverage };
}

const DEFAULT_SENSITIVITY = 55;

/** sensitivity: 10 (less sensitive) to 60 (more sensitive) */
function findEdits(L, sensitivity = DEFAULT_SENSITIVITY) {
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
  const samePercent = nv
    ? nc > 0
      ? Math.min(99, Math.round((100 * (nv - nc)) / nv))
      : 100
    : 0;

  return {
    mask: d,
    samePercent,
    changedPercent: nv ? (100 * nc) / nv : 0,
  };
}

// An OpenCV match counts as the true source under three complementary regimes:
// 1. Strong geometric support (even if an AI edit replaced much of the frame).
// 2. Cropped image (~25%+ overlap) with solid RANSAC support and >= 45% unedited pixels.
// 3. Very tight crop (~12%+ overlap) where the overlapping pixels closely match (>= 70%).
const MIN_INLIERS = 25;
const MIN_COVERAGE = 0.15;

/** Decides whether the compared image is the source of the fake. Uses a fixed sensitivity, so the result doesn't move with the slider. */
function assessMatch(L) {
  const { match, coverage } = L;
  const { samePercent, changedPercent } = findEdits(L, DEFAULT_SENSITIVITY);

  const strongGeometry = match.inliers >= MIN_INLIERS && coverage >= MIN_COVERAGE;
  const croppedModerateEdit =
    match.inliers >= 12 && coverage >= 0.25 && samePercent >= 45;
  const tightCropHighMatch =
    match.inliers >= 10 && coverage >= 0.12 && samePercent >= 70;

  const isSource =
    match.method === 'opencv'
      ? strongGeometry || croppedModerateEdit || tightCropHighMatch
      : samePercent >= 60;

  return { isSource, inliers: match.inliers, coverage, samePercent, changedPercent };
}

/** Headline number for a confirmed source: % identical when most of it matches, otherwise % edited. Shared by Result and makeProof. */
function headlineFor(samePercent) {
  return samePercent >= 60
    ? { value: samePercent, label: 'מהתמונה זהה למקור' }
    : { value: 100 - samePercent, label: 'מהתמונה נערך' };
}

/** Draws the edited regions. cover=true masks them completely (for the proof image). */
function paintEdits(ctx, L, mask, cover, color = '#d1235f') {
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
function makeProof(L, edits) {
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

root.HerProofCompareCore = {
  loadOpenCV,
  compare,
  findEdits,
  DEFAULT_SENSITIVITY,
  assessMatch,
  headlineFor,
  paintEdits,
  makeProof,
};
})(globalThis);