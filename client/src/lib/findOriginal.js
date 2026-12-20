import { compareCandidates } from './compare.js';

// Keep the worker and pending request callbacks so searches can report progress and results.
let worker;
let modelReady;
let nextSearchId = 0;
const searches = new Map();

function startWorker() {
  if (worker) return;

  // Use a module worker so Vite can bundle its ONNX Runtime and WASM imports.
  worker = new Worker(new URL('./worker-for_searching.js', import.meta.url), { type: 'module' });
  modelReady = new Promise((resolve, reject) => {
    worker.addEventListener('message', ({ data }) => {
      // The worker sends this once the model is ready to accept a gallery scan.
      if (data.type === 'ready') {
        resolve();
        return;
      }
      if (data.type === 'init-error') {
        reject(new Error(data.message));
        worker.terminate();
        worker = null;
        modelReady = null;
        return;
      }

      const search = searches.get(data.id);
      if (!search) return;
      if (data.type === 'progress') {
        search.onProgress(data.done, data.total);
      } else if (data.type === 'result') {
        searches.delete(data.id);
        search.resolve(data);
      } else if (data.type === 'error') {
        searches.delete(data.id);
        search.reject(new Error(data.message));
      }
    });
    worker.addEventListener('error', (event) => {
      const error = new Error(event.message || 'Image search worker failed');
      reject(error);
      for (const search of searches.values()) search.reject(error);
      searches.clear();
      worker = null;
      modelReady = null;
    });
  });
}

/** Loads the image model in the background worker. */
export function loadModel() {
  startWorker();
  return modelReady;
}

function searchInWorker(fakeFile, files, onProgress, topK) {
  return new Promise((resolve, reject) => {
    if (!worker) {
      reject(new Error('Search worker is not initialized'));
      return;
    }
    const id = ++nextSearchId;
    searches.set(id, { resolve, reject, onProgress });
    try {
      // File objects are structured-cloned to the worker; image bytes stay on this device.
      worker.postMessage({ type: 'search', id, fakeFile, files, topK });
    } catch (error) {
      searches.delete(id);
      reject(error);
    }
  });
}

/**
 * Embeds gallery images in the search worker and compares the top candidates in the comparison worker.
 */
export async function searchGallery(fakeFile, files, {
  onScanProgress = () => {},
  onCompareProgress = () => {},
  topK = 5,
} = {}) {
  const t0 = performance.now();
  await loadModel();
  const { candidates, scanned } = await searchInWorker(fakeFile, files, onScanProgress, topK);
  const compared = await compareCandidates(fakeFile, candidates, onCompareProgress);

for (const summary of compared?.summaries || []) {
  const candidate = candidates?.[summary.index];
  if (!candidate) continue;
  candidate.assessment = summary.assessment;
  candidate.samePercent = summary.samePercent;
}

  const best = compared.bestIndex >= 0 ? candidates[compared.bestIndex] : null;
  if (best) best.comparison = compared.comparison;
  return { candidates, best, scanned, seconds: (performance.now() - t0) / 1000 };
}
