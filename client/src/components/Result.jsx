// Comparison result: identity percentage, explanation, both images and the proof image
import { useEffect, useMemo, useRef, useState } from 'react';
import { findEdits, paintEdits, makeProof } from '../lib/compare.js';
import { getMessage } from '../lib/messages.js';
import { heightOf, makeCanvas, widthOf } from '../lib/image.js';

function extractRgba(source) {
  const w = widthOf(source);
  const h = heightOf(source);
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.drawImage(source, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  return { buffer: data.buffer, width: w, height: h };
}

function bufferToCanvas(rgbaBuffer, width, height) {
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d');
  const imgData = new ImageData(new Uint8ClampedArray(rgbaBuffer), width, height);
  ctx.putImageData(imgData, 0, 0);
  return c;
}

export default function Result({ original, fake }) {
  const sensitivity = 40;
  const [cover, setCover] = useState(true);
  const refA = useRef(null);
  const refB = useRef(null);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [scanError, setScanError] = useState('');
  const [scanData, setScanData] = useState(null);

  const reportMeta = useMemo(() => {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
    const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return {
      id: `HP-${now.getFullYear()}-${randomNum}`,
      dateStr,
      timeStr,
    };
  }, [original, fake]);

  const edits = useMemo(
    () => (!scanData ? null : findEdits(scanData, sensitivity)),
    [scanData, sensitivity]
  );
  const proof = useMemo(
    () => (!scanData || !edits ? '' : makeProof(scanData, edits)),
    [scanData, edits]
  );

  useEffect(() => {
    if (!original || !fake) return;

    setScanData(null);
    setScanError('');
    setProgress(5);
    setStage('מכינה את התמונות לסריקה...');

    const worker = new Worker(new URL('../workers/scanWorker.js', import.meta.url), {
      type: 'module',
    });

    let cancelled = false;

    worker.onmessage = (e) => {
      if (cancelled || !e.data) return;
      const msg = e.data;

      if (msg.type === 'progress') {
        setProgress(msg.percent ?? 0);
        setStage(msg.stage || '');
      } else if (msg.type === 'done') {
        const { W, H, gx, gy, alignedABuffer, alignedBBuffer, scoreBuffer, validBlocksBuffer } = msg.payload;
        setScanData({
          cA: bufferToCanvas(alignedABuffer, W, H),
          cB: bufferToCanvas(alignedBBuffer, W, H),
          W,
          H,
          gx,
          gy,
          score: new Float32Array(scoreBuffer),
          validBlocks: new Uint8Array(validBlocksBuffer),
        });
        setProgress(100);
        setStage('הסריקה הושלמה');
      } else if (msg.type === 'error') {
        setScanError(msg.message || 'שגיאה בסריקת התמונות');
      }
    };
worker.onerror = (err) => {
  console.error('scanWorker error:', err);
  if (!cancelled) {
    setScanError(
      err?.message ||
        `שגיאה בהפעלת ה-Web Worker (${err?.filename || 'ללא נתיב'}:${err?.lineno || ''})`
    );
  }
};

worker.onmessageerror = (err) => {
  console.error('scanWorker messageerror:', err);
  if (!cancelled) setScanError('שגיאה בהעברת נתוני התמונות ל-Web Worker');
};

    try {
      const orig = extractRgba(original);
      const fakeImg = extractRgba(fake);
      worker.postMessage(
        {
          type: 'scan',
          origBuffer: orig.buffer,
          origW: orig.width,
          origH: orig.height,
          fakeBuffer: fakeImg.buffer,
          fakeW: fakeImg.width,
          fakeH: fakeImg.height,
        },
        [orig.buffer, fakeImg.buffer]
      );
    } catch (err) {
      setScanError(err?.message || 'לא ניתן לקרוא את נתוני התמונות');
    }

    return () => {
      cancelled = true;
      worker.terminate();
    };
  }, [original, fake]);

  useEffect(() => {
    if (!scanData || !edits) return;
    for (const [ref, src, paint] of [[refA, scanData.cA, false], [refB, scanData.cB, true]]) {
      const c = ref.current;
      if (!c) continue;
      c.width = scanData.W;
      c.height = scanData.H;
      const ctx = c.getContext('2d');
      ctx.drawImage(src, 0, 0);
      if (paint) paintEdits(ctx, scanData, edits.mask, cover);
    }
  }, [scanData, edits, cover]);

  if (scanError) {
    return (
      <section className="band">
        <p className="vt">לא ניתן להשלים את הסריקה</p>
        <p className="quiet">{scanError}</p>
      </section>
    );
  }

  if (!scanData || !edits) {
    return (
      <section className="band">
        <p className="vt">סורקת את התמונות ברקע...</p>
        <p className="quiet">{stage || `התקדמות: ${progress}%`}</p>
        <progress value={progress} max="100" />
      </section>
    );
  }

  const { title, body } = getMessage(edits);
  const editedPercent = Math.max(0, 100 - (edits.samePercent ?? 0));

  return (
    <section className="band report-printable">
      <div className="print-only-header">
        <h2>HerProof — דוח בדיקת אותנטיות והשוואת תמונות</h2>
        <p className="quiet small">
          מזהה דוח: <b>{reportMeta.id}</b> · מועד הפקה: {reportMeta.dateStr}, {reportMeta.timeStr}
        </p>
      </div>

      <h2 className="no-print" style={{ marginBottom: 14 }}>בדיקה והוכחה: ממצאי השוואה</h2>

      <div className="verdict">
        <div className="big">
          {edits.samePercent}% התאמה
          <small>מהתמונה זהה למקור</small>
        </div>
        <div>
          <p className="vt">{title}</p>
          <p className="quiet">{body}</p>
          <p className="quiet small" style={{ marginTop: 6 }}>
            פירוט אזור העריכה: זוהתה עריכה מקומית ב-<b>{editedPercent}%</b> משטח התמונה.
          </p>
        </div>
      </div>

      <div className="pair">
        <figure>
          <figcaption style={{ marginBottom: 6, fontWeight: 700, color: 'var(--ink)' }}>
            התמונה המקורית
          </figcaption>
          <canvas ref={refA} />
        </figure>
        <figure>
          <figcaption style={{ marginBottom: 6, fontWeight: 700, color: 'var(--ink)' }}>
            התמונה שהופצה (אזורים שנערכו מסומנים)
          </figcaption>
          <canvas ref={refB} />
        </figure>
      </div>

      <div className="ctl no-print" style={{ justifyContent: 'center' }}>
        <label style={{ cursor: 'pointer', fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={cover}
            onChange={(e) => setCover(e.target.checked)}
          />
          לכסות את האזורים שנערכו
        </label>
      </div>

      <div className="report-summary-card">
        {proof && (
          <img
            src={proof}
            alt="תמונת הוכחה"
            className="report-summary-thumb"
          />
        )}
        <div className="report-summary-body">
          <div className="report-summary-title">דוח בדיקה מס&apos; {reportMeta.id}</div>
          <div className="quiet small">
            מועד הפקה: {reportMeta.dateStr}, {reportMeta.timeStr} · עיבוד מקומי בדפדפן
          </div>
          <p className="report-disclaimer">
            הבהרה: דוח זה הופק באופן אוטומטי ואינו מהווה חוות דעת משפטית, מקצועית או עדות פורנזית מוסמכת, ואינו מחליף חוות דעת של בית משפט.
          </p>
          <div className="no-print" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => window.print()}
            >
              הורדת דוח מפורט (PDF)
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
