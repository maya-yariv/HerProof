// Candidates grid: the 5 most similar images, with AI similarity and identity percentage
import { thumbnail } from '../lib/image.js';

export default function Candidates({ result, selected, onSelect }) {
  const { candidates, best, scanned, seconds } = result;
  return (
    <section className="band">
      <h2>התמונות הכי דומות</h2>
      <p className="quiet">
        נסרקו {scanned} תמונות ב-{seconds.toFixed(1)} שניות.{' '}
        {best
          ? 'המסגרת הצבעונית היא המקור הסביר. לחיצה על תמונה משווה אותה לזיוף.'
          : 'לא מצאנו מקור ברור בין התמונות האלה. אפשר ללחוץ על תמונה כדי להשוות אותה לזיוף בעצמך.'}
      </p>
      <div className="cands">
        {candidates.map((c) => (
          <button key={c.name} className={`cand${c === selected ? ' best' : ''}`} onClick={() => onSelect(c)}>
            <img src={c.thumb || (c.thumb = thumbnail(c.image))} alt="" />
            <div className="k">
              <span>דמיון AI <b>{Math.round(Math.max(0, c.similarity) * 100)}%</b></span>
              <span>זהות <b>{c.samePercent}%</b></span>
            </div>
            {best && c === best && <span className="tag">המקור הסביר</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
