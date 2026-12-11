// Comparison result: identity percentage, explanation, both images and the proof image
import { useEffect, useMemo, useRef, useState } from 'react';
import { compare, findEdits, paintEdits, makeProof } from '../lib/compare.js';

function verdict(edits) {
  if (edits.changedPercent < 1) return ['לא נמצאו הבדלים משמעותיים', 'התמונות כמעט זהות. אם את בטוחה שנעשתה עריכה, נסי להעלות את הרגישות.'];
  if (edits.samePercent >= 60) return ['רוב התמונה זהה למקור, ורק חלק ממנה שונה', 'זה סימן חזק שהתמונה נוצרה מהתמונה המקורית ונערכה. האזורים שנערכו מסומנים.'];
  if (edits.samePercent >= 35) return ['יש הרבה הבדלים', 'ייתכן שהתמונה נערכה בהרבה מקומות, נחתכה או צולמה מחדש.'];
  return ['התמונות שונות מדי בשביל השוואה', 'ייתכן שזו לא התמונה שממנה נוצר הזיוף.'];
}

export default function Result({ original, fake }) {
  const [sensitivity, setSensitivity] = useState(40);
  const [cover, setCover] = useState(true);
  const [explanation, setExplanation] = useState('');
  const L = useMemo(() => compare(original, fake), [original, fake]);
  const edits = useMemo(() => findEdits(L, sensitivity), [L, sensitivity]);
  const proof = useMemo(() => makeProof(L, edits), [L, edits]);
  const refA = useRef(null);
  const refB = useRef(null);

  useEffect(() => {
    for (const [ref, src, paint] of [[refA, L.cA, false], [refB, L.cB, true]]) {
      const c = ref.current;
      c.width = L.W;
      c.height = L.H;
      const ctx = c.getContext('2d');
      ctx.drawImage(src, 0, 0);
      if (paint) paintEdits(ctx, L, edits.mask, cover);
    }
  }, [L, edits, cover]);

  // Explanation from the server. Only numbers are sent, never an image.
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ samePercent: edits.samePercent, changedPercent: Math.round(edits.changedPercent) }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setExplanation(j?.text || ''))
      .catch(() => {});
    return () => ctrl.abort();
  }, [edits.samePercent, edits.changedPercent]);

  const [title, sub] = verdict(edits);
  return (
    <section className="band">
      <div className="verdict">
        <div className="big">{edits.samePercent}%<small>מהתמונה זהה למקור</small></div>
        <div>
          <p className="vt">{title}</p>
          <p className="quiet">{sub}</p>
          {explanation && <p className="explain">{explanation}</p>}
        </div>
      </div>
      <div className="pair">
        <figure><canvas ref={refA} /><figcaption>המקור</figcaption></figure>
        <figure><canvas ref={refB} /><figcaption>התמונה שהופצה, אחרי יישור. אזורים שנערכו מסומנים.</figcaption></figure>
      </div>
      <div className="ctl">
        <label>
          רגישות: <span className="quiet">פחות</span>
          <input type="range" min="10" max="60" value={sensitivity} onChange={(e) => setSensitivity(+e.target.value)} />
          <span className="quiet">יותר</span>
        </label>
        <label><input type="checkbox" checked={cover} onChange={(e) => setCover(e.target.checked)} /> לכסות את האזורים שנערכו</label>
      </div>
      <div className="proof">
        <h2>תמונת הוכחה</h2>
        <p className="quiet">האזורים שנערכו מכוסים. נשארים גלויים רק החלקים שמוכיחים שהתמונה נוצרה מהמקור.</p>
        <img src={proof} alt="תמונת הוכחה" />
        <a className="button" href={proof} download="herproof.png">הורדת תמונת ההוכחה</a>
      </div>
    </section>
  );
}
