// Comparison result: identity percentage, explanation, both images and the proof image
import { useEffect, useMemo, useRef, useState } from 'react';
import { compare, findEdits, paintEdits, makeProof, assessMatch, DEFAULT_SENSITIVITY, headlineFor } from '../lib/compare.js';
import { getMessage } from '../lib/messages.js';

export default function Result({ original, fake }) {
  const [sensitivity, setSensitivity] = useState(DEFAULT_SENSITIVITY);
  const [cover, setCover] = useState(true);
  const L = useMemo(() => compare(original, fake), [original, fake]);
  // Fixed-sensitivity verdict: the headline % and message don't move with the slider
  const assessment = useMemo(() => assessMatch(L), [L]);
  // The slider only changes the overlay mask
  const edits = useMemo(() => findEdits(L, sensitivity), [L, sensitivity]);
  // Proof caption uses the same % as the headline; the covered areas follow the slider
  const proof = useMemo(
    () => (assessment.isSource ? makeProof(L, { ...edits, samePercent: assessment.samePercent }) : null),
    [L, edits, assessment],
  );
  const refA = useRef(null);
  const refB = useRef(null);

  useEffect(() => {
    for (const [ref, src, paint] of [[refA, L.cA, false], [refB, L.cB, true]]) {
      const c = ref.current;
      c.width = L.W;
      c.height = L.H;
      const ctx = c.getContext('2d');
      ctx.drawImage(src, 0, 0);
      // No overlay when this isn't the source: the marked areas would be meaningless
      if (paint && assessment.isSource) paintEdits(ctx, L, edits.mask, cover);
    }
  }, [L, edits, cover, assessment]);

  const { title, body } = getMessage(assessment);
  const head = headlineFor(assessment.samePercent);
  return (
    <section className="band">
      <div className="verdict">
        {assessment.isSource && <div className="big">{head.value}%<small>{head.label}</small></div>}
        <div>
          <p className="vt">{title}</p>
          <p className="quiet">{body}</p>
        </div>
      </div>
      <div className="pair">
        <figure><canvas ref={refA} /><figcaption>המקור</figcaption></figure>
        <figure><canvas ref={refB} /><figcaption>{assessment.isSource ? 'התמונה שהופצה, אחרי יישור. אזורים שנערכו מסומנים.' : 'התמונה שהופצה, אחרי ניסיון יישור'}</figcaption></figure>
      </div>
      {assessment.isSource && (
        <div className="ctl">
          <label>
            רגישות: <span className="quiet">פחות</span>
            <input type="range" min="10" max="60" value={sensitivity} onChange={(e) => setSensitivity(+e.target.value)} />
            <span className="quiet">יותר</span>
          </label>
          <label><input type="checkbox" checked={cover} onChange={(e) => setCover(e.target.checked)} /> לכסות את האזורים שנערכו</label>
        </div>
      )}
      {assessment.isSource && (
        <div className="proof">
          <h2>תמונת הוכחה</h2>
          <p className="quiet">האזורים שנערכו מכוסים. נשארים גלויים רק החלקים שמוכיחים שהתמונה נוצרה מהמקור.</p>
          <img src={proof} alt="תמונת הוכחה" />
          <a className="button" href={proof} download="herproof.png">הורדת תמונת ההוכחה</a>
        </div>
      )}
    </section>
  );
}
