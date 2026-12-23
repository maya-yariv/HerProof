// Candidates grid: the five most similar images, with similarity scores.
import { thumbnail } from '../lib/image.js';

export default function Candidates({ locale = 'he', result, selected, onSelect }) {
  const { candidates, best, scanned, seconds } = result;
  const shown = Array.isArray(candidates) ? candidates.slice(0, 5) : [];
  const bestCandidate = best && shown.includes(best) ? best : null;
  const copy = locale === 'en' ? {
    title: 'Closest matching images', image: 'images', scanned: 'Scanned', seconds: 'seconds',
    best: 'The colored frame marks the clearest possible source. Select an image to compare it with the shared image.',
    none: 'We did not find a clear source among these images. Select an image to compare it yourself.',
    match: 'similarity by AI', source: 'Possible source',
  } : locale === 'ar' ? {
    title: 'الصور الأكثر تشابهًا', image: 'صور', scanned: 'تم فحص', seconds: 'ثانية',
    best: 'يشير الإطار الملوّن إلى الصورة الأصلية المحتملة الأوضح. اختاري صورة لمقارنتها بالصورة المتداولة.',
    none: 'لم نعثر على صورة أصلية واضحة بينها. اختاري صورة لمقارنتها بنفسك.',
    match: 'التشابه حسب الذكاء الاصطناعي', source: 'الصورة الأصلية المحتملة',
  } : {
    title: 'התמונות הכי דומות שנמצאו', image: 'תמונות', scanned: 'נסרקו', seconds: 'שניות',
    best: 'המסגרת הצבעונית מסמנת את המקור האפשרי הברור ביותר. לחצי על תמונה כדי להשוות אותה לתמונה שהופצה.',
    none: 'לא מצאנו מקור ברור בין התמונות האלה. אפשר ללחוץ על תמונה כדי להשוות אותה בעצמך.',
    match: 'דמיון לפי AI', source: 'מקור אפשרי',
  };

  return (
    <section className="band" dir={locale === 'en' ? 'ltr' : 'rtl'}>
      <div className="candidates-header-row">
        <h2 style={{ margin: 0 }}>{copy.title}</h2>
        <span className="candidates-count-pill">{shown.length} {copy.image}</span>
      </div>
      <p className="quiet small">
        {copy.scanned} {scanned} {copy.image} · {Number(seconds || 0).toFixed(1)} {copy.seconds}.{' '}
        {bestCandidate ? copy.best : copy.none}
      </p>
      <div className="cands cands--five">
        {shown.map((candidate, index) => {
          const matchPct = Math.round(Math.max(0, candidate.similarity ?? 0) * 100);
          const isBest = candidate === bestCandidate;
          const isSelected = candidate === selected;
          return (
            <button
              type="button"
              key={`${candidate.name || 'img'}-${index}`}
              className={`cand${isSelected ? ' best' : ''}`}
              onClick={() => onSelect(candidate)}
            >
              <div className="cand__thumb-wrap">
                <img src={candidate.thumb || (candidate.thumb = thumbnail(candidate.image))} alt={candidate.name || `${copy.image} ${index + 1}`} />
                <span className="cand__match-badge">{matchPct}% {copy.match}</span>
              </div>
              <div className="cand__filename">{candidate.name || `image_${index + 1}`}</div>
              {bestCandidate && isBest && <span className="tag">{copy.source}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
