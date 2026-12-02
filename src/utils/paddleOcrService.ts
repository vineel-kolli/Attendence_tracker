import { PaddleOCR } from '@paddleocr/paddleocr-js';

type PaddleEngine = Awaited<ReturnType<typeof PaddleOCR.create>>;
type PaddleResult = Awaited<ReturnType<PaddleEngine['predict']>>[number];

let engine: PaddleEngine | null = null;
let initializationPromise: Promise<PaddleEngine> | null = null;

async function getEngine(): Promise<PaddleEngine> {
  if (engine) return engine;

  if (!initializationPromise) {
    initializationPromise = PaddleOCR.create({
      lang: 'en',
      ocrVersion: 'PP-OCRv5',
      worker: true,
      ortOptions: {
        backend: 'auto',
        numThreads: 2,
        simd: true,
      },
    }).then((createdEngine) => {
      engine = createdEngine;
      return createdEngine;
    }).catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  return initializationPromise;
}

export async function recognizeTimetableImage(
  image: File | Blob,
): Promise<PaddleResult> {
  if (!image || image.size === 0) {
    throw new Error('The selected image is empty.');
  }

  const ocr = await getEngine();
  const results = await ocr.predict(image);

  if (!results.length || !results[0].items.length) {
    throw new Error(
      'No text was detected. Try uploading a clearer timetable image.',
    );
  }

  return results[0];
}

export async function disposePaddleOCR(): Promise<void> {
  const currentEngine = engine;
  engine = null;
  initializationPromise = null;

  if (currentEngine) {
    await currentEngine.dispose();
  }
}
