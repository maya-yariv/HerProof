importScripts('/opencv.js', '/compare-core.js');

const { assessMatch, compare } = self.HerProofCompareCore;

const createCanvas = (width, height) => new OffscreenCanvas(width, height);

function waitForOpenCV(timeoutMs = 90000) {
  return new Promise((resolve) => {
    const started = performance.now();
    const check = () => {
      if (self.cv && typeof self.cv.ORB === 'function') {
        resolve(true);
      } else if (performance.now() - started >= timeoutMs) {
        resolve(false);
      } else {
        setTimeout(check, 100);
      }
    };
    check();
  });
}

function releaseComparison(result) {
  if (!result) return;
  result.cA.width = 0;
  result.cA.height = 0;
  result.cB.width = 0;
  result.cB.height = 0;
}

async function serializeComparison(result) {
  const [cA, cB] = await Promise.all([createImageBitmap(result.cA), createImageBitmap(result.cB)]);
  return {
    value: {
      cA,
      cB,
      W: result.W,
      H: result.H,
      gx: result.gx,
      gy: result.gy,
      score: result.score,
      validBlocks: result.validBlocks,
      match: result.match,
      coverage: result.coverage,
    },
    transfer: [cA, cB, result.score.buffer, result.validBlocks.buffer],
  };
}

async function compareAll({ id, fakeFile, candidates }) {
  let fakeImage;
  let bestResult = null;
  let bestIndex = -1;
  let bestAssessment = null;
  const summaries = [];

  try {
    fakeImage = await createImageBitmap(fakeFile);
    for (let index = 0; index < candidates.length; index++) {
      const candidate = candidates[index];
      let result;
      try {
        result = compare(candidate.image, fakeImage, { cv: self.cv, createCanvas });
        const assessment = assessMatch(result);
        summaries.push({ index, assessment, samePercent: assessment.samePercent });

        if (assessment.isSource && (!bestAssessment || assessment.inliers > bestAssessment.inliers)) {
          releaseComparison(bestResult);
          bestResult = result;
          bestIndex = index;
          bestAssessment = assessment;
        } else {
          releaseComparison(result);
        }
      } finally {
        candidate.image.close();
      }

      self.postMessage({ type: 'compare-progress', id, done: index + 1, total: candidates.length });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    let comparison = null;
    let transfer = [];
    if (bestResult) {
      const serialized = await serializeComparison(bestResult);
      comparison = serialized.value;
      transfer = serialized.transfer;
      releaseComparison(bestResult);
    }
    self.postMessage({ type: 'all-compared', id, summaries, bestIndex, comparison }, transfer);
} catch (error) {
  releaseComparison(bestResult);
  for (const candidate of candidates) {
    try {
      candidate.image?.close?.();
    } catch {
      // כבר נסגר או לא זמין
    }
  }
  self.postMessage({ type: 'compare-error', id, message: error.message || 'Image comparison failed' });
}finally {
    fakeImage?.close();
  }
}

async function compareOne({ id, fakeFile, image }) {
  let fakeImage;
  let result;
  try {
    self.postMessage({ type: 'compare-progress', id, done: 0, total: 1 });
    fakeImage = await createImageBitmap(fakeFile);
    result = compare(image, fakeImage, { cv: self.cv, createCanvas });
    const assessment = assessMatch(result);
    const serialized = await serializeComparison(result);
    self.postMessage({ type: 'compare-progress', id, done: 1, total: 1 });
    self.postMessage({
      type: 'one-compared',
      id,
      assessment,
      comparison: serialized.value,
    }, serialized.transfer);
  } catch (error) {
    self.postMessage({ type: 'compare-error', id, message: error.message || 'Image comparison failed' });
  } finally {
    fakeImage?.close();
    image.close();
    releaseComparison(result);
  }
}

let queue = Promise.resolve();
waitForOpenCV().then((cvAvailable) => self.postMessage({ type: 'ready', cvAvailable }));

self.addEventListener('message', ({ data }) => {
  if (data.type === 'compare-all') queue = queue.then(() => compareAll(data));
  if (data.type === 'compare-one') queue = queue.then(() => compareOne(data));
});
