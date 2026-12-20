import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import mjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';

// Load ONNX Runtime's WASM assets from Vite and keep inference single-threaded in this worker.
ort.env.wasm.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl };
ort.env.wasm.numThreads = 1;

const SIZE = 224;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const canvas = new OffscreenCanvas(SIZE, SIZE);
const context = canvas.getContext('2d', { willReadFrequently: true });
const sessionPromise = ort.InferenceSession.create('/model/feat_q.onnx', { executionProviders: ['wasm'] });

// Tell the page when model initialization finishes so it can update the ready state.
sessionPromise
  .then(() => self.postMessage({ type: 'ready' }))
  .catch((error) => self.postMessage({ type: 'init-error', message: error.message }));

async function embed(image) {
  const session = await sessionPromise;
  // Resize pixels to the model input size, normalize RGB channels, then run inference.
  context.drawImage(image, 0, 0, SIZE, SIZE);
  const pixels = context.getImageData(0, 0, SIZE, SIZE).data;
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    for (let channel = 0; channel < 3; channel++) {
      input[channel * SIZE * SIZE + i] = (pixels[i * 4 + channel] / 255 - MEAN[channel]) / STD[channel];
    }
  }

  const output = await session.run({ input: new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) });
const outputKey = Object.keys(output || {})[0];
const vector = outputKey ? output[outputKey]?.data : null;
if (!vector || !vector.length) {
  throw new Error('Model did not return a valid embedding vector');
}  let norm = 0;
  for (const value of vector) norm += value * value;
  norm = Math.sqrt(norm) || 1;
  return Float32Array.from(vector, (value) => value / norm);
}

function dot(a, b) {
  // Both embeddings are normalized, so their dot product is cosine similarity.
  let similarity = 0;
  for (let i = 0; i < a.length; i++) similarity += a[i] * b[i];
  return similarity;
}

async function search({ id, fakeFile, files, topK }) {
  const retained = [];
  let scanned = 0;
  let fakeImage;
  try {
    // Embed the circulated image once, then compare it with each selected gallery image.
    fakeImage = await createImageBitmap(fakeFile);
    const fakeVector = await embed(fakeImage);
    fakeImage.close();
    fakeImage = null;

const limit = Number.isFinite(topK) ? Math.max(1, Math.floor(topK)) : 5;    for (let i = 0; i < files.length; i++) {
      let image;
      try {
        image = await createImageBitmap(files[i]);
        const vector = await embed(image);
        scanned++;
        const candidate = {
          image,
          name: files[i].name || `Image ${i + 1}`,
          similarity: dot(fakeVector, vector),
        };
        retained.push(candidate);
        retained.sort((a, b) => b.similarity - a.similarity);
        // Keep only the best candidates in memory; close bitmaps that are no longer needed.
        if (retained.length > limit) retained.pop().image.close();
        if (!retained.includes(candidate)) image.close();
      } catch {
        // Ignore unreadable or unsupported gallery files and continue the scan.
        image?.close();
      }

      // Report every file, including ones that could not be decoded.
      self.postMessage({ type: 'progress', id, done: i + 1, total: files.length });
      // Yield periodically so the worker can process other messages between batches.
      if (i % 4 === 3) await new Promise((resolve) => setTimeout(resolve, 0));
    }

    // Transfer the retained bitmaps to the page instead of copying their pixel data.
    const transfer = retained.map((candidate) => candidate.image);
    self.postMessage({ type: 'result', id, candidates: retained, scanned }, transfer);
  } catch (error) {
    fakeImage?.close();
    for (const candidate of retained) candidate.image.close();
    self.postMessage({ type: 'error', id, message: error.message || 'Gallery search failed' });
  }
}

let searchQueue = Promise.resolve();

self.addEventListener('message', ({ data }) => {
  if (data.type !== 'search') return;
  // The worker shares one OffscreenCanvas, so handle search requests one at a time.
  searchQueue = searchQueue.then(() => search(data));
});
