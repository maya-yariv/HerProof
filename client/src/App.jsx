import { useEffect, useState } from 'react';
import ImageDrop from './components/ImageDrop.jsx';
import Candidates from './components/Candidates.jsx';
import Result from './components/Result.jsx';
import NextSteps from './components/NextSteps.jsx';
import { decode, thumbnail } from './lib/image.js';
import { loadModel, searchGallery } from './lib/findOriginal.js';
import { compareOne, loadComparisonWorker } from './lib/compare.js';

export default function App() {
  const [fake, setFake] = useState(null);
  const [original, setOriginal] = useState(null);
  const [search, setSearch] = useState(null);
  const [progress, setProgress] = useState(null);
  const [modelStatus, setModelStatus] = useState('טוען…');
  const [message, setMessage] = useState('');

  useEffect(() => {
        // "Ready" only when both the AI model and OpenCV are loaded
    Promise.all([loadModel(), loadComparisonWorker()])
      .then(() => setModelStatus('מוכן'))
      .catch((e) => setModelStatus(`לא נטען (${e.message})`));
  }, []);

  const onFake = async ([file]) => {
    const im = await decode(file);
    setFake({ image: im, file, preview: thumbnail(im, 400) });
    setOriginal(null);
    setSearch(null);
    setMessage('');
  };

  const onGallery = async (files) => {
    if (!fake) return setMessage('קודם העלי את התמונה שהופצה (שלב 1).');
    setMessage('');
    setSearch(null);
    setOriginal(null);
    setProgress({ phase: 'scan', combined: true, done: 0, total: files.length });
    try {
      const res = await searchGallery(fake.file, files, {
        onScanProgress: (done, total) => setProgress({ phase: 'scan', combined: true, done, total }),
        onCompareProgress: (done, total) => setProgress({ phase: 'compare', combined: true, done, total }),
      });
      setSearch(res);
      setOriginal(res.best);
    } catch (e) {
      setMessage(`החיפוש נכשל: ${e.message}`);
    } finally {
      setProgress(null);
    }
  };

  const onOriginal = async ([file]) => {
    if (!fake) return setMessage('קודם העלי את התמונה שהופצה (שלב 1).');
    const im = await decode(file);
    setSearch(null);
    setOriginal(null);
    setMessage('');
    setProgress({ phase: 'compare', done: 0, total: 1 });
    try {
      const result = await compareOne(fake.file, im, (done, total) =>
        setProgress({ phase: 'compare', done, total }),
      );
      setOriginal({ image: im, file, preview: thumbnail(im, 400), ...result });
    } catch (e) {
      setMessage(`Image comparison failed: ${e.message}`);
    } finally {
      setProgress(null);
    }
  };

  const onSelectCandidate = async (candidate) => {
    if (candidate.comparison) {
      setOriginal(candidate);
      return;
    }

    const index = search?.candidates.indexOf(candidate) ?? -1;
    if (index < 0) return;
    setOriginal(null);
    setMessage('');
    setProgress({ phase: 'compare', done: 0, total: 1 });
    try {
      const result = await compareOne(fake.file, candidate.image, (done, total) =>
        setProgress({ phase: 'compare', done, total }),
      );
      const updated = { ...candidate, ...result };
      setSearch((current) => {
        if (!current) return current;
        const candidates = [...current.candidates];
        candidates[index] = updated;
        return { ...current, candidates };
      });
      setOriginal(updated);
    } catch (e) {
      setMessage(`Image comparison failed: ${e.message}`);
    } finally {
      setProgress(null);
    }
  };

  return (
    <main>
      <section className="band">
        <h1>מצאי את התמונה שממנה נוצר הזיוף</h1>
        <p className="lead">מעלים את התמונה שהופצה ובוחרים תמונות מהגלריה. HerProof מוצאת את המקור ומראה בדיוק מה נערך.</p>
        <div className="pill"><b>●</b> הכול רץ במכשיר שלך. שום תמונה לא נשלחת לשום מקום.</div>

        <div className="step">
          <h2><span className="num">1</span>התמונה שהופצה</h2>
          <ImageDrop title="העלי את התמונה שהופצה" subtitle="צילום מסך או התמונה שנשלחה" preview={fake?.preview} onFiles={onFake} />
        </div>

        <div className="step">
          <h2><span className="num">2</span>איפה המקור?</h2>
          <div className="two">
            <ImageDrop title="חפשי לי בגלריה" subtitle="בחרי הרבה תמונות בבת אחת" multiple onFiles={onGallery} />
            <ImageDrop title="יש לי את המקור" subtitle="בחרי תמונה אחת" preview={!search ? original?.preview : null} onFiles={onOriginal} />
          </div>
          <p className="quiet small">מודל ה-AI: {modelStatus}</p>
          {progress && (
            <div className="bar" aria-label="התקדמות הסריקה">
              <i
                style={{
                  width: `${progress.combined
                    ? progress.phase === 'scan'
                      ? (80 * progress.done) / progress.total
                      : 80 + (20 * progress.done) / progress.total
                    : (100 * progress.done) / progress.total}%`,
                }}
              />
            </div>
          )}
          {message && <p className="error">{message}</p>}
          <p className="quiet small">לבדיקות ולהצגה אין להשתמש בתמונות אינטימיות.</p>
        </div>
      </section>

      {search && <Candidates result={search} selected={original} onSelect={onSelectCandidate} />}
      {fake && original?.comparison && <Result comparison={original.comparison} assessment={original.assessment} />}
      {fake && original?.comparison && <NextSteps />}
    </main>
  );
}
