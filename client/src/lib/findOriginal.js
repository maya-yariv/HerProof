// Search for the original image in the gallery.
// Stage 1 (AI): a MobileNetV2 model turns each image into a vector of 1,280 numbers,
//             and the images with the vectors closest to the fake are the candidates.
// Stage 2 (comparison): the top 5 candidates are run through compare and assessMatch. The likely
//             original is the candidate judged to be the source with the most RANSAC inliers.
//
// TODO (Role 1): move the scan to a Web Worker so the page doesn't freeze.
// TODO (Role 1): store vectors in IndexedDB so the next search is instant.
// TODO (Role 1): try stronger models (CLIP / DINOv2) and compare on the test set.
// TODO (Role 1): search inside the Instagram ZIP export (JSZip library).

import * as ort from 'onnxruntime-web/wasm'; // wasm build only, no WebGPU
import { decode, toCanvas } from './image.js';
import { compare, assessMatch } from './compare.js';

// Vite serves the ONNX Runtime wasm files directly from node_modules
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import mjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';

ort.env.wasm.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl };
ort.env.wasm.numThreads = 1;

let sessionPromise = null;

export function loadModel() {
  if (!sessionPromise) {
    sessionPromise = ort.InferenceSession.create('/model/feat_q.onnx', { executionProviders: ['wasm'] });
  }
  return sessionPromise;
}

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

/** Turns an image into a normalized vector of length 1,280 */
export async function embed(src) {
  const session = await loadModel();
  const size = 224;
  const d = toCanvas(src, size, size).getContext('2d').getImageData(0, 0, size, size).data;
  const input = new Float32Array(3 * size * size);
  for (let i = 0; i < size * size; i++) {
    for (let k = 0; k < 3; k++) input[k * size * size + i] = (d[i * 4 + k] / 255 - MEAN[k]) / STD[k];
  }
  const out = await session.run({ input: new ort.Tensor('float32', input, [1, 3, size, size]) });
  const v = out[Object.keys(out)[0]].data;
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  return Float32Array.from(v, (x) => x / n);
}

const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

/**
 * Searches for the original of fake within a list of files.
 * onProgress(done, total) is called after each image.
 * Returns { candidates, best, scanned, seconds }. best is null when no candidate is judged to be the source.
 */
export async function searchGallery(fake, files, onProgress = () => {}, topK = 5) {
  const t0 = performance.now();
  const q = await embed(fake);
  const items = [];
  for (let i = 0; i < files.length; i++) {
    try {
      const image = await decode(files[i]);
      const e = await embed(image);
      items.push({ image, name: files[i].name || `תמונה ${i + 1}`, similarity: dot(q, e) });
    } catch {
      // Skip files that fail to open
    }
    onProgress(i + 1, files.length);
    if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0));
  }
  items.sort((a, b) => b.similarity - a.similarity);
  const candidates = items.slice(0, topK);
  for (const c of candidates) {
    c.assessment = assessMatch(compare(c.image, fake));
    c.samePercent = c.assessment.samePercent;
  }
  let best = null;
  for (const c of candidates) {
    if (c.assessment.isSource && (!best || c.assessment.inliers > best.assessment.inliers)) best = c;
  }
  return { candidates, best, scanned: items.length, seconds: (performance.now() - t0) / 1000 };
}
