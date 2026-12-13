import { thumbnail } from '../lib/image.js';

export default function Candidates({ result, isMale, onSelect, onNone, error }) {
  const candidates = result?.candidates ?? [];

  return (
    <section className="screen-card">
      <h1>{candidates.length === 5 ? '5 התמונות הכי קרובות שמצאנו' : `${candidates.length} תמונות שמצאנו`}</h1>
      <p className="lead">{isMale ? 'בחר את התמונה הדומה ביותר' : 'בחרי את התמונה הדומה ביותר'}</p>
      <div className="cands">
        {candidates.map((candidate) => (
          <button className="cand" key={`${candidate.file?.webkitRelativePath || candidate.file?.name || candidate.name}-${candidate.file?.size}-${candidate.file?.lastModified}`} type="button" onClick={() => onSelect(candidate)}>
            <img src={candidate.thumb || (candidate.thumb = thumbnail(candidate.image))} alt="" />
            <span className="candidate-label">{candidate.name}</span>
          </button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className="button" type="button" onClick={onNone}>אף תמונה לא מתאימה</button>
      </div>
    </section>
  );
}
