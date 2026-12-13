// תוצאת ההשוואה: אחוז זהות, הסבר ותמונות מסומנות
import { useEffect, useMemo, useState } from 'react';
import { compare, findEdits, makeProof } from '../lib/compare.js';

function verdict(edits, isMale) {
  if (edits.changedPercent < 1) return ['לא נמצאו הבדלים משמעותיים', `התמונות כמעט זהות. אם ${isMale ? 'אתה בטוח' : 'את בטוחה'} שנעשתה עריכה, ${isMale ? 'נסה' : 'נסי'} להעלות את הרגישות.`];
  if (edits.samePercent >= 60) return ['רוב התמונה זהה למקור, ורק חלק ממנה שונה', 'זה סימן חזק שהתמונה נוצרה מהתמונה המקורית ונערכה. האזורים שנערכו מסומנים.'];
  if (edits.samePercent >= 35) return ['יש הרבה הבדלים', 'ייתכן שהתמונה נערכה בהרבה מקומות, נחתכה או צולמה מחדש.'];
  return ['התמונות שונות מדי בשביל השוואה', 'ייתכן שזו לא התמונה שממנה נוצר הזיוף.'];
}

export default function Result({ original, fake, comparisonData, isMale }) {
  const [sensitivity, setSensitivity] = useState(40);
  const [cover, setCover] = useState(true);
  const [explanation, setExplanation] = useState('');
  const accentColor = isMale ? '#16745f' : '#6850bd';
  const overlayColor = isMale ? '#a8d8ca' : '#c8bce9';
  const L = useMemo(() => comparisonData?.comparison ?? compare(original, fake), [comparisonData, original, fake]);
  const edits = useMemo(() => sensitivity === 40 && comparisonData?.edits
    ? comparisonData.edits
    : findEdits(L, sensitivity), [L, sensitivity, comparisonData]);
  const proof = useMemo(() => makeProof(L, edits, cover, accentColor, overlayColor), [L, edits, cover, accentColor, overlayColor]);
  // הסבר מהשרת. נשלחים רק מספרים, אף פעם לא תמונה.
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ samePercent: edits.samePercent, changedPercent: Math.round(edits.changedPercent), isMale }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setExplanation(j?.text || ''))
      .catch(() => {});
    return () => ctrl.abort();
  }, [edits.samePercent, edits.changedPercent]);

  const [title, sub] = verdict(edits, isMale);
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
      <div className="proof">
        <h2>תוצאות ההשוואה</h2>
        <p className="quiet">האזורים שנערכו מסומנים בצבע. אפשר לשנות את רגישות הזיהוי ואת אופן הצגת הסימון.</p>
        <img src={proof} alt="תמונות ההשוואה עם האזורים שנערכו מסומנים" />
        <a className="button" href={proof} download="herproof-comparison.png">הורדת תוצאות ההשוואה</a>
      </div>
      <div className="ctl">
        <label>
          רגישות: <span className="quiet">פחות</span>
          <input type="range" min="10" max="60" value={sensitivity} onChange={(e) => setSensitivity(+e.target.value)} />
          <span className="quiet">יותר</span>
        </label>
        <label><input type="checkbox" checked={cover} onChange={(e) => setCover(e.target.checked)} /> לכסות את האזורים שנערכו</label>
      </div>
    </section>
  );
}
