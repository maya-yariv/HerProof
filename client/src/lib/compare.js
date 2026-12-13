// השוואה בין התמונה המקורית לתמונה שהופצה.
// 1. יישור: מחפשים הזזה והגדלה שבהן התמונות הכי מתאימות.
// 2. השוואה בריבועים של 8x8 פיקסלים.
// 3. סינון רעש: מוחקים אזורים קטנים ומבודדים.
//
// TODO (תפקיד 2): להחליף את מדד ההבדל ב-SSIM כדי לעמוד בדחיסה של וואטסאפ.
// TODO (תפקיד 2): יישור לפי נקודות זהות (OpenCV.js) כדי לטפל בחיתוך וסיבוב.

import { makeCanvas, widthOf, heightOf } from './image.js';

const W = 640; // רוחב העבודה
const BS = 8; // גודל ריבוע

// מצייר תמונה על canvas בגודל w x h, תוך שמירה על היחס המקורי שלה
// (חשוב לצילומי מסך, שהיחס שלהם שונה מהמקור)
function drawInto(im, w, h, sc, dx, dy) {
  const c = makeCanvas(w, h);
  const dw = w * sc;
  const dh = (dw * heightOf(im)) / widthOf(im);
  c.getContext('2d').drawImage(im, (w - dw) / 2 + dx, (h - dh) / 2 + dy, dw, dh);
  return c;
}

// מצייר תמונה לתוך canvas במידותיה המדויקות (לשימוש ב-OpenCV לפני היישור)
function toNativeCanvas(im) {
  const w = widthOf(im);
  const h = heightOf(im);
  const c = makeCanvas(w, h);
  c.getContext('2d').drawImage(im, 0, 0, w, h);
  return c;
}

function invertHomography(matrix) {
  const [a, b, c, d, e, f, g, h, i] = matrix;
  const A = e * i - f * h;
  const B = f * g - d * i;
  const C = d * h - e * g;
  const determinant = a * A + b * B + c * C;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-12) return null;
  return [
    A / determinant, (c * h - b * i) / determinant, (b * f - c * e) / determinant,
    B / determinant, (a * i - c * g) / determinant, (c * d - a * f) / determinant,
    C / determinant, (b * g - a * h) / determinant, (a * e - b * d) / determinant,
  ];
}

function projectPoint(matrix, x, y) {
  const denominator = matrix[6] * x + matrix[7] * y + matrix[8];
  if (!Number.isFinite(denominator) || Math.abs(denominator) < 1e-12) return null;
  const px = (matrix[0] * x + matrix[1] * y + matrix[2]) / denominator;
  const py = (matrix[3] * x + matrix[4] * y + matrix[5]) / denominator;
  return Number.isFinite(px) && Number.isFinite(py) ? [px, py] : null;
}

// יישור חכם בעזרת OpenCV.js: מוצא נקודות זהות (ORB) ומחשב התמרת פרספקטיבה (Homography)
function alignWithOpenCV(original, fake, W, H) {
  const cv = window.cv;
  if (!cv || typeof cv.ORB !== 'function') return null;

  const cOrig = drawInto(original, W, H, 1, 0, 0);
  const cFakeNative = toNativeCanvas(fake);

  let matOrig = null, matFake = null;
  let grayOrig = null, grayFake = null, emptyMask = null;
  let orb = null, kpOrig = null, kpFake = null;
  let desOrig = null, desFake = null;
  let bf = null, matches = null;
  let srcPts = null, dstPts = null, inlierMask = null, HMat = null;
  let warpedFake = null, onesMask = null, warpedMask = null;

  try {
    matOrig = cv.imread(cOrig);
    matFake = cv.imread(cFakeNative);

    grayOrig = new cv.Mat();
    grayFake = new cv.Mat();
    cv.cvtColor(matOrig, grayOrig, cv.COLOR_RGBA2GRAY);
    cv.cvtColor(matFake, grayFake, cv.COLOR_RGBA2GRAY);

    // שלב 1: איתור נקודות עוגן (ORB)
    orb = new cv.ORB(1200);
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

    // שלב 2: שידוך נקודות וסינון התאמות חלשות (Ratio Test)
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

    if (goodSrc.length / 2 < 10) return null;

    // שלב 3: חישוב מטריצת היישור (Homography) תוך התעלמות מאזורים שנערכו (RANSAC)
    srcPts = cv.matFromArray(goodSrc.length / 2, 1, cv.CV_32FC2, goodSrc);
    dstPts = cv.matFromArray(goodDst.length / 2, 1, cv.CV_32FC2, goodDst);
    inlierMask = new cv.Mat();
    HMat = cv.findHomography(srcPts, dstPts, cv.RANSAC, 5.0, inlierMask);

    if (HMat.empty()) return null;

    let inliers = 0;
    for (let i = 0; i < inlierMask.rows; i++) {
      if (inlierMask.data[i]) inliers++;
    }
    if (inliers < 8) return null;

    const sourceToAligned = Array.from(HMat.data64F || HMat.data32F);
    if (sourceToAligned.length !== 9 || !invertHomography(sourceToAligned)) return null;

    // שלב 4: עיוות התמונה החשודה כך שתתלבש על המקור + יצירת מסיכת אזורים קיימים
    warpedFake = new cv.Mat();
    const dsize = new cv.Size(W, H);
    cv.warpPerspective(matFake, warpedFake, HMat, dsize, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar(0, 0, 0, 255));

    onesMask = cv.Mat.ones(matFake.rows, matFake.cols, cv.CV_8UC1);
    warpedMask = new cv.Mat();
    cv.warpPerspective(onesMask, warpedMask, HMat, dsize, cv.INTER_NEAREST, cv.BORDER_CONSTANT, new cv.Scalar(0));

    const cB = makeCanvas(W, H);
    cv.imshow(cB, warpedFake);

    const validPixels = new Uint8Array(warpedMask.data);

    return { cA: cOrig, cB, validPixels, sourceToAligned };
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

// יישור בשני שלבים: גס (128 פיקסלים) ואז עדין (320 פיקסלים)
function alignFallback(A, B, H) {
  const sw = 128;
  const sh = Math.round((H * sw) / W);
  const f = W / sw;
  const ga = gray(drawInto(A, sw, sh, 1, 0, 0));
  let best = { e: Infinity, sc: 1, dx: 0, dy: 0 };
  // טווח רחב: צילום מסך יכול להיות מוגדל, מוקטן או מוזז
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

/** משווה בין המקור (original) לתמונה שהופצה (fake). מחזיר אובייקט השוואה. */
export function compare(original, fake) {
  const H = Math.round((W * heightOf(original)) / widthOf(original));
  const gx = Math.ceil(W / BS);
  const gy = Math.ceil(H / BS);

  // מנסים קודם יישור חכם עם OpenCV; אם נכשל, חוזרים לגיבוי
  const cvAligned = alignWithOpenCV(original, fake, W, H);
  let cA, cB, validBlocks, sourceToAligned;

  if (cvAligned) {
    cA = cvAligned.cA;
    cB = cvAligned.cB;
    sourceToAligned = cvAligned.sourceToAligned;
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
    const p = alignFallback(original, fake, H);
    cA = drawInto(original, W, H, 1, 0, 0);
    cB = drawInto(fake, W, H, p.sc, p.dx, p.dy);
    const scale = (W * p.sc) / widthOf(fake);
    sourceToAligned = [
      scale, 0, (W - W * p.sc) / 2 + p.dx,
      0, scale, (H - (W * p.sc * heightOf(fake)) / widthOf(fake)) / 2 + p.dy,
      0, 0, 1,
    ];
    const mx = Math.ceil((Math.abs(p.dx) + (W * Math.abs(1 - p.sc)) / 2) / BS) + 1;
    const my = Math.ceil((Math.abs(p.dy) + (H * Math.abs(1 - p.sc)) / 2) / BS) + 1;
    validBlocks = new Uint8Array(gx * gy);
    for (let y = 0; y < gy; y++) {
      for (let x = 0; x < gx; x++) {
        validBlocks[y * gx + x] = x >= mx && y >= my && x < gx - mx && y < gy - my ? 1 : 0;
      }
    }
  }

  const a = blur(cA.getContext('2d').getImageData(0, 0, W, H).data, W, H);
  const b = blur(cB.getContext('2d').getImageData(0, 0, W, H).data, W, H);
  const score = new Float32Array(gx * gy);
  for (let by = 0; by < gy; by++) {
    for (let bx = 0; bx < gx; bx++) {
      let s = 0;
      let n = 0;
      for (let y = by * BS; y < Math.min(H, by * BS + BS); y++) {
        for (let x = bx * BS; x < Math.min(W, bx * BS + BS); x++) {
          const i = (y * W + x) * 4;
          s += Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
          n++;
        }
      }
      score[by * gx + bx] = s / n;
    }
  }
  return { cA, cB, rawFake: toNativeCanvas(fake), sourceToAligned, W, H, gx, gy, score, validBlocks };
}

/** sensitivity: 10 (פחות רגיש) עד 60 (יותר רגיש) */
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
  // ריבוע נשאר רק אם יש לו לפחות 2 שכנים מסומנים
  for (let y = 0; y < gy; y++) {
    for (let x = 0; x < gx; x++) {
      if (!raw[y * gx + x]) continue;
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && inside(x + i, y + j) && raw[(y + j) * gx + x + i]) n++;
      if (n >= 2) m[y * gx + x] = 1;
    }
  }
  // אזורים קטנים מ-8 ריבועים הם רעש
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
  // הרחבה בריבוע אחד לכל כיוון, כדי לכסות את השוליים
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

/** מצייר את האזורים שנערכו. cover=true מכסה אותם בשכבת צבע אטומה. */
export function paintEdits(ctx, L, mask, cover, color = '#6850bd', overlayColor = color) {
  const { gx, gy } = L;
  const on = (x, y) => x >= 0 && y >= 0 && x < gx && y < gy && mask[y * gx + x];
  for (let y = 0; y < gy; y++) {
    for (let x = 0; x < gx; x++) {
      if (!mask[y * gx + x]) continue;
      ctx.fillStyle = cover ? overlayColor : color;
      ctx.globalAlpha = cover ? 1 : 0.28;
      ctx.fillRect(x * BS, y * BS, BS, BS);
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

/** תמונת ההשוואה: הזיוף משמאל, המקור מימין, ושורת פרטים למטה. */
export function makeProof(L, edits, cover = true, color = '#6850bd', overlayColor = color) {
  const { cA, rawFake, sourceToAligned, W: w, H: h } = L;
  const gap = 16;
  const cap = 64;
  const P = makeCanvas(w * 2 + gap, h + cap);
  const x = P.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, P.width, P.height);
  x.drawImage(cA, w + gap, 0);
  const t = makeCanvas(w, h);
  const tx = t.getContext('2d');
  tx.drawImage(drawInto(rawFake, w, h, 1, 0, 0), 0, 0);
  paintEditsOnSource(tx, L, edits.mask, cover, color, overlayColor, sourceToAligned);
  x.drawImage(t, 0, 0);
  x.fillStyle = '#1b1530';
  x.font = '700 20px Heebo, sans-serif';
  x.textAlign = 'right';
  x.direction = 'rtl';
  x.fillText('המקור', P.width - 12, h + 28);
  x.fillText('התמונה שהופצה – אזורים שנערכו מכוסים', w - 12, h + 28);
  x.font = '400 15px Heebo, sans-serif';
  x.fillStyle = '#5d566b';
  x.fillText(`${edits.samePercent}% מהתמונה זהה למקור · הופק ב-${new Date().toLocaleDateString('he-IL')}`, P.width - 12, h + 52);
  return P.toDataURL('image/png');
}

function paintEditsOnSource(ctx, L, mask, cover, color, overlayColor, sourceToAligned) {
  const inverse = invertHomography(sourceToAligned);
  if (!inverse) return;

  const sourceScale = L.W / widthOf(L.rawFake);
  const sourceOffsetY = (L.H - heightOf(L.rawFake) * sourceScale) / 2;
  const polygons = [];

  for (let y = 0; y < L.gy; y++) {
    for (let x = 0; x < L.gx; x++) {
      if (!mask[y * L.gx + x]) continue;
      const left = x * BS;
      const top = y * BS;
      const right = Math.min(L.W, left + BS);
      const bottom = Math.min(L.H, top + BS);
      const corners = [[left, top], [right, top], [right, bottom], [left, bottom]];
      const polygon = corners.map(([px, py]) => projectPoint(inverse, px, py));
      if (polygon.some((point) => !point)) continue;
      polygons.push(polygon.map(([px, py]) => [px * sourceScale, py * sourceScale + sourceOffsetY]));
    }
  }

  ctx.fillStyle = cover ? overlayColor : color;
  ctx.globalAlpha = cover ? 1 : 0.28;
  ctx.beginPath();
  for (const polygon of polygons) {
    ctx.moveTo(...polygon[0]);
    for (let i = 1; i < polygon.length; i++) ctx.lineTo(...polygon[i]);
    ctx.closePath();
  }
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const polygon of polygons) {
    for (let i = 0; i < polygon.length; i++) {
      const current = polygon[i];
      const next = polygon[(i + 1) % polygon.length];
      ctx.moveTo(...current);
      ctx.lineTo(...next);
    }
  }
  ctx.stroke();
}
