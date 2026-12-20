// ESM facade for the shared comparison engine loaded by the page and its worker.
function engine() {
  if (!globalThis.HerProofCompareCore) {
    throw new Error('The comparison engine was not loaded');
  }
  return globalThis.HerProofCompareCore;
}

export const loadOpenCV = (...args) => engine().loadOpenCV(...args);
export const compare = (...args) => engine().compare(...args);
export const findEdits = (...args) => engine().findEdits(...args);
export const assessMatch = (...args) => engine().assessMatch(...args);
export const headlineFor = (...args) => engine().headlineFor(...args);
export const paintEdits = (...args) => engine().paintEdits(...args);
export const makeProof = (...args) => engine().makeProof(...args);
export const DEFAULT_SENSITIVITY = 40;

// Manage the comparison worker and match each response to its originating request.
let worker;
let readyPromise;
let nextId = 0;
const pending = new Map();

function startWorker() {
  if (worker) return;

  // Vite bundles this classic worker with its imported comparison code.
  worker = new Worker(new URL('./worker-for_comparing.js', import.meta.url), { type: 'classic' });
  readyPromise = new Promise((resolve, reject) => {
    worker.addEventListener('message', ({ data }) => {
      if (data.type === 'ready') {
        resolve({ cvAvailable: data.cvAvailable });
        return;
      }

      const request = pending.get(data.id);
      if (!request) return;
      if (data.type === 'compare-progress') {
        request.onProgress(data.done, data.total);
      } else if (data.type === 'all-compared' || data.type === 'one-compared') {
        pending.delete(data.id);
        request.resolve(data);
      } else if (data.type === 'compare-error') {
        pending.delete(data.id);
        request.reject(new Error(data.message));
      }
    });

    worker.addEventListener('error', (event) => {
      const error = new Error(event.message || 'Comparison worker failed to start');
      reject(error);
      for (const request of pending.values()) request.reject(error);
      pending.clear();
      worker = null;
      readyPromise = null;
    });
  });
}

export function loadComparisonWorker() {
  startWorker();
  return readyPromise;
}

function send(type, payload, images, onProgress) {
  return new Promise((resolve, reject) => {
    if (!worker) {
      images.forEach((image) => {
        try {
          image?.close?.();
        } catch {
          // כבר נסגר
        }
      });
      reject(new Error('Comparison worker is not initialized'));
      return;
    }
    const id = ++nextId;
    pending.set(id, { resolve, reject, onProgress });
    try {
      worker.postMessage({ type, id, ...payload }, images);
    } catch (error) {
      pending.delete(id);
      images.forEach((image) => {
        try {
          image?.close?.();
        } catch {
          // כבר נסגר
        }
      });
      reject(error);
    }
  });
}

async function copyImages(images) {
  const copies = [];
  try {
    for (const image of images) copies.push(await createImageBitmap(image));
    return copies;
  } catch (error) {
    copies.forEach((image) => image.close());
    throw error;
  }
}

export async function compareCandidates(fakeFile, candidates, onProgress = () => {}) {
  if (!candidates.length) return { summaries: [], bestIndex: -1, comparison: null };
  await loadComparisonWorker();

  const copies = await copyImages(candidates.map((candidate) => candidate.image));
  const workerCandidates = copies.map((image) => ({ image }));
  return send('compare-all', { fakeFile, candidates: workerCandidates }, copies, onProgress);
}

export async function compareOne(fakeFile, image, onProgress = () => {}) {
  await loadComparisonWorker();
  const [copy] = await copyImages([image]);
  const result = await send('compare-one', { fakeFile, image: copy }, [copy], onProgress);
  return { assessment: result.assessment, comparison: result.comparison };
}
