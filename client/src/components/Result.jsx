// Comparison result: identity percentage, explanation, both images and the proof image
import { useEffect, useMemo, useRef, useState } from 'react';
import { findEdits, paintEdits, makeProof, DEFAULT_SENSITIVITY, headlineFor } from '../lib/compare.js';
import { getMessage } from '../lib/messages.js';

export default function Result({ comparison: L, assessment }) {
  const [sensitivity] = useState(DEFAULT_SENSITIVITY);
  const [cover, setCover] = useState(true);
  const refA = useRef(null);
  const refB = useRef(null);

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
}, [L, assessment?.isSource]);

  const edits = useMemo(() => {
    if (!L) return null;
    return findEdits(L, sensitivity);
  }, [L, sensitivity]);

  const proof = useMemo(() => {
    if (!L || !edits || !assessment?.isSource) return null;
    return makeProof(L, { ...edits, samePercent: assessment.samePercent });
  }, [L, edits, assessment]);

useEffect(() => {
    if (!L || !edits) return;
    for (const [ref, src, paint] of [[refA, L.cA, false], [refB, L.cB, true]]) {
      const c = ref.current;
      if (!c || !src) continue;
      c.width = L.W;
      c.height = L.H;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(src, 0, 0);
      // No overlay when this isn't the source: the marked areas would be meaningless
      if (paint && assessment?.isSource) paintEdits(ctx, L, edits.mask, cover);
    }
  }, [L, edits, cover, assessment]);

  if (!L || !assessment) {
    return (
      <section className="band">
        <p className="vt">אין נתוני השוואה להצגה</p>
        <p className="quiet">חזרי לשלב 2 ובחרי תמונה מקורית או סריקה להשוואה.</p>
      </section>
    );
  }

  const { title, body } = getMessage(assessment);
  const head = headlineFor(assessment.samePercent);
  const editedPercent = Math.max(0, 100 - (assessment?.samePercent ?? 0));
  // The fallback alignment is less precise than OpenCV, so the result is weaker evidence.
  const usedFallback = Boolean(L.match?.method) && L.match.method !== 'opencv';

  return (
    <section className="band report-printable">
      <div className="print-only-header">
        <h2>HerProof — דוח בדיקת אותנטיות והשוואת תמונות</h2>
        <p className="quiet small">
          מזהה דוח: <b>{reportMeta.id}</b> · מועד הפקה: {reportMeta.dateStr}, {reportMeta.timeStr}
        </p>
      </div>

      <h2 className="no-print" style={{ marginBottom: 14 }}>בדיקה והוכחה: ממצאי השוואה</h2>

    <div className={`verdict${assessment.isSource ? '' : ' verdict--no-source'}`}>
        {assessment.isSource && (
          <div className="big">
            {head.value}%
            <small>{head.label}</small>
          </div>
        )}
        <div className="verdict__copy">
          <p className="vt">{title}</p>
          {usedFallback && (
            <p className="quiet small">
              לא הצלחנו לטעון את כלי היישור המדויק, ולכן התוצאה פחות אמינה. כדאי לרענן את הדף ולנסות שוב.
            </p>
          )}
          <p className="quiet">{body}</p>
        </div>
      </div>

      <div className="pair">
        <figure>
          <figcaption style={{ marginBottom: 6, fontWeight: 700, color: 'var(--ink)' }}>
            המקור
          </figcaption>
          <canvas ref={refA} />
        </figure>
        <figure>
          <figcaption style={{ marginBottom: 6, fontWeight: 700, color: 'var(--ink)' }}>
            {assessment.isSource
              ? 'התמונה שהופצה, אחרי יישור (אזורים שנערכו מסומנים)'
              : 'התמונה שהופצה, אחרי ניסיון יישור'}
          </figcaption>
          <canvas ref={refB} />
        </figure>
      </div>

      {assessment.isSource && (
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
      )}

     {assessment.isSource && (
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
      )}
    </section>
  );
}