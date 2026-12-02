
import { useEffect, useRef, useState } from 'react';
import { PaddleOCR } from '@paddleocr/paddleocr-js';
import {
  reconstructTimetable,
  analyzeGrid,
  drawGridOverlay,
  getImageData,
} from '@/utils/timetableReconstruction';
import type { GridAnalysis } from '@/utils/timetableReconstruction';
import type { EditableTimetableData } from '@/app/components/TimetableEditablePreview';
import type { OcrResult } from '@paddleocr/paddleocr-js';

type PaddleEngine = Awaited<ReturnType<typeof PaddleOCR.create>>;

export default function PaddleOCRTest() {
  const engineRef = useRef<PaddleEngine | null>(null);
  const gridCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [grid, setGrid] = useState<GridAnalysis | null>(null);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Awaited<
    ReturnType<NonNullable<PaddleEngine>['predict']>
  > | null>(null);
  const [reconstructed, setReconstructed] =
  useState<EditableTimetableData | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [initializationTime, setInitializationTime] = useState<number | null>(null);
  const [initialization, setInitialization] = useState<unknown>(null);

  useEffect(() => {
    return () => {
      const engine = engineRef.current;
      engineRef.current = null;

      if (engine) {
        void engine.dispose();
      }
    };
  }, []);

  // Release the previous image URL when a new image is selected or
  // the component is unmounted.
  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);
    // Draw the detected grid (cells and spans) on top of the uploaded image.
  useEffect(() => {
    if (!grid || !imageUrl || !gridCanvasRef.current) return;

    const canvas = gridCanvasRef.current;
    const img = new Image();

    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      drawGridOverlay(ctx, grid);
    };

    img.src = imageUrl;
  }, [grid, imageUrl]);

  async function handleFile(file?: File) {
    if (!file) return;

    setBusy(true);
    setError('');
    setResult(null);
    setImageUrl(URL.createObjectURL(file));
    setProgress('Initializing PaddleOCR...');
    setReconstructed(null);
    setGrid(null);

    try {
      if (!engineRef.current) {
        const start = performance.now();

        const engine = await PaddleOCR.create({
          lang: 'en',
          ocrVersion: 'PP-OCRv5',
          worker: true,
          ortOptions: {
            backend: 'auto',
            numThreads: 2,
            simd: true,
          },
        });

        engineRef.current = engine;
        setInitializationTime(Math.round(performance.now() - start));
        setInitialization(engine.getInitializationSummary());
      }

      setProgress('Recognizing timetable text...');

      const output = await engineRef.current.predict(file);

      setResult(output);

      if (output.length > 0) {
        const image = await getImageData(file);
        setGrid(analyzeGrid(output[0], image));
        const timetable = reconstructTimetable(output[0], image);
        setReconstructed(timetable);
        console.log('[Timetable Reconstruction]', timetable);
      }

setProgress('OCR and timetable reconstruction completed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setProgress('');
    } finally {
      setBusy(false);
    }
  }

  const firstResult = result?.[0];

  return (
    <main style={{ maxWidth: 1000, margin: '30px auto', padding: 20 }}>
      <h1>PaddleOCR Browser Test</h1>

      <p>
        Runs PaddleOCR PP-OCRv5 English locally in your browser using
        ONNX Runtime Web and a Web Worker. No Gemini API or OCR server.
      </p>

      <p>
        First use downloads the OCR models. Later scans reuse the
        initialized engine.
      </p>

      <input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/bmp"
        disabled={busy}
        onChange={(event) => handleFile(event.target.files?.[0])}
      />

      <p>{progress}</p>

      {busy && <p>Please wait. Model loading or OCR may take some time.</p>}

      {error && (
        <pre style={{ color: 'red', whiteSpace: 'pre-wrap' }}>{error}</pre>
      )}

      {imageUrl && (
        <>
          <h2>OCR Visual Debugging</h2>
          <p>
            Green: confidence at least 0.75.
            Red: confidence below 0.75.
          </p>

          <div
            style={{
              position: 'relative',
              width: '100%',
              lineHeight: 0,
              border: '1px solid #888',
              background: '#eee',
            }}
          >
            <img
              src={imageUrl}
              alt="Uploaded timetable"
              style={{ display: 'block', width: '100%', height: 'auto' }}
            />

            {firstResult && (
              <svg
                viewBox={`0 0 ${firstResult.image.width} ${firstResult.image.height}`}
                preserveAspectRatio="none"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  overflow: 'visible',
                }}
              >
                {firstResult.items.map((item, index) => {
                  const lowConfidence = item.score < 0.75;
                  const color = lowConfidence ? '#ff3030' : '#00b050';
                  const points = item.poly
                    .map((point) => `${point[0]},${point[1]}`)
                    .join(' ');

                  const top = Math.min(...item.poly.map((point) => point[1]));
                  const left = Math.min(...item.poly.map((point) => point[0]));

                  return (
                    <g key={index}>
                      <polygon
                        points={points}
                        fill={color}
                        fillOpacity={0.12}
                        stroke={color}
                        strokeWidth={1.5}
                        vectorEffect="non-scaling-stroke"
                      >
                        <title>
                          {item.text} | Confidence: {(item.score * 100).toFixed(1)}%
                        </title>
                      </polygon>

                      <text
                        x={left}
                        y={Math.max(10, top - 3)}
                        fontSize={10}
                        fill={color}
                        stroke="white"
                        strokeWidth={2.5}
                        paintOrder="stroke"
                        fontWeight="bold"
                      >
                        {index + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>

          {firstResult && (
            <p>
              Overlay regions: {firstResult.items.length}.
              Select a polygon to inspect its text and confidence.
            </p>
          )}
        </>
      )}

      {initializationTime !== null && (
        <>
          <h2>Initialization</h2>
          <p>Initialization time: {initializationTime} ms</p>
          <pre style={{ whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
            {JSON.stringify(initialization, null, 2)}
          </pre>
        </>
      )}

      {firstResult && (
        <>
          <h2>OCR Results</h2>

          <p>
            Image dimensions: {firstResult.image.width} × {firstResult.image.height}
          </p>
          <p>Detected text regions: {firstResult.metrics.detectedBoxes}</p>
          <p>Recognized regions: {firstResult.metrics.recognizedCount}</p>
          <p>Detection time: {firstResult.metrics.detMs.toFixed(1)} ms</p>
          <p>Recognition time: {firstResult.metrics.recMs.toFixed(1)} ms</p>
          <p>Total OCR time: {firstResult.metrics.totalMs.toFixed(1)} ms</p>

          <h3>Runtime</h3>
          <pre style={{ whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
            {JSON.stringify(firstResult.runtime, null, 2)}
          </pre>

          <h3>Recognized Text</h3>
          <div style={{
            padding: 12,
            background: '#f3f4f6',
            color: '#111',
            borderRadius: 8,
            lineHeight: 1.8,
          }}>
            {firstResult.items.map((item, index) => (
              <span key={index}>
                {item.text}{' '}
              </span>
            ))}
          </div>

          {/* <h3>Detected regions and confidence</h3> 
          <pre style={{ whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
            {JSON.stringify(firstResult.items, null, 2)}
          </pre>*/}
        </>
      )}
            {grid && (
        <>
          <h2>Detected Grid</h2>
          <p>
            Green boxes are detected cells, labelled with their period span.
            Blue ticks on the header row are the detected columns.
          </p>
          <canvas
            ref={gridCanvasRef}
            style={{ width: '100%', height: 'auto', border: '1px solid #888' }}
          />
        </>
      )}
      {reconstructed && (
  <>
    <h2>Reconstructed Timetable</h2>

    <p>
      Detected subjects: {reconstructed.subjects.length}
    </p>

    <p>
      Total configured periods:{' '}
      {Object.values(reconstructed.days).reduce(
        (total, day) => total + day.totalPeriods,
        0
      )}
    </p>

    <h3>Subjects</h3>
    <pre style={{ whiteSpace: 'pre-wrap' }}>
      {reconstructed.subjects.join(', ')}
    </pre>

    <h3>Weekday and Period Mapping</h3>

    <div style={{ overflowX: 'auto' }}>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          minWidth: 650,
        }}
      >
        <thead>
          <tr>
            <th style={{ border: '1px solid #888', padding: 8 }}>Day</th>
            {Array.from(
              {
                length: Math.max(
                  ...Object.values(reconstructed.days).map(
                    (day) => day.totalPeriods
                  )
                ),
              },
              (_, index) => (
                <th
                  key={index}
                  style={{ border: '1px solid #888', padding: 8 }}
                >
                  P{index + 1}
                </th>
              )
            )}
          </tr>
        </thead>

        <tbody>
          {(
            ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
          ).map((day) => (
            <tr key={day}>
              <th style={{ border: '1px solid #888', padding: 8 }}>
                {day}
              </th>

              {reconstructed.timetable[day].map((subject, index) => (
                <td
                  key={index}
                  style={{
                    border: '1px solid #888',
                    padding: 8,
                    textAlign: 'center',
                    background: subject ? '#d9f2df' : 'transparent',
                    color: '#111',
                  }}
                >
                  {subject || '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    {/*<h3>Raw Reconstructed Data</h3>
    <pre style={{ whiteSpace: 'pre-wrap', overflowX: 'auto' }}>
      {JSON.stringify(reconstructed, null, 2)}
    </pre>*/}
  </>
)}
    </main>
  );
}
