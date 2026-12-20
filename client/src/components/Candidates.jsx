// Candidates grid: the 5 most similar images, with AI similarity and identity percentage
import { thumbnail } from '../lib/image.js';

export default function Candidates({ result, selected, onSelect }) {
const seenKeys = new Set();
const { candidates, scanned, seconds } = result;
  const shown = Array.isArray(candidates) ? candidates.slice(0, 5) : [];
  const bestCandidate = shown.reduce((top, item) => {
    if (!top) return item;
    const topSim = top.similarity ?? 0;
    const itemSim = item.similarity ?? 0;
    if (itemSim !== topSim) return itemSim > topSim ? item : top;
    return (item.samePercent ?? 0) > (top.samePercent ?? 0) ? item : top;
  }, null);
     
  return (
    <section className="band">
      <div className="candidates-header-row">
        <h2 style={{ margin: 0 }}>התמונות הכי דומות שנמצאו</h2>
        <span className="candidates-count-pill">{shown.length} תמונות</span>
      </div>

<p className="quiet small">
        נסרקו {scanned} תמונות ב-{Number(seconds || 0).toFixed(1)} שניות.{' '}
       {bestCandidate ? 'המסגרת הצבעונית היא המקור הסביר. לחיצה על תמונה משווה אותה לזיוף.'
        : 'לא מצאנו מקור ברור בין התמונות האלה. אפשר ללחוץ על תמונה כדי להשוות אותה לזיוף בעצמך.'} 
           </p>
      <div className="cands cands--five">
        {shown.map((c, idx) => {
          const matchPct = Math.round(Math.max(0, c.similarity ?? 0) * 100);
const isBest = c === bestCandidate;
          const isSelected = c === selected;

          return (
            <button
              type="button"
              key={`${c.name || 'img'}-${idx}`}
              className={`cand${isSelected ? ' best' : ''}`}
              onClick={() => onSelect(c)}
            >
              <div className="cand__thumb-wrap">
                <img src={c.thumb || (c.thumb = thumbnail(c.image))} alt={c.name || `מועמדת ${idx + 1}`} />
                <span className="cand__match-badge">{matchPct}% התאמה</span>
              </div>

              <div className="cand__filename">{c.name || `image_${idx + 1}`}</div>
              <div className="cand__submeta">
                זהות {c.samePercent ?? 0}% · AI {matchPct}%
              </div>
{bestCandidate && isBest && <span className="tag">המקור הסביר</span>}        </button>
          );
        })}
      </div>
    </section>
  );
}