import { useEffect, useState } from 'react';
import ImageDrop from './components/ImageDrop.jsx';
import Candidates from './components/Candidates.jsx';
import Result from './components/Result.jsx';
import NextSteps from './components/NextSteps.jsx';
import { decode, thumbnail } from './lib/image.js';
import { loadModel, searchGallery } from './lib/findOriginal.js';
import { loadOpenCV } from './lib/compare.js';

// Waits for OpenCV before comparing. If it fails, compare() uses the fallback alignment.
const cvReady = () =>
  loadOpenCV().catch((e) => console.warn('OpenCV not ready, using fallback alignment:', e.message));

export default function App() {
  const [fake, setFake] = useState(null);
  const [original, setOriginal] = useState(null);
  const [search, setSearch] = useState(null);
  const [progress, setProgress] = useState(null);
  const [modelStatus, setModelStatus] = useState('טוען…');
  const [message, setMessage] = useState('');

  useEffect(() => {
        // "Ready" only when both the AI model and OpenCV are loaded
    Promise.all([loadModel(), loadOpenCV()])
      .then(() => setModelStatus('מוכן'))
      .catch((e) => setModelStatus(`לא נטען (${e.message})`));
  }, []);

  const onFake = async ([file]) => {
    const im = await decode(file);
    setFake({ image: im, preview: thumbnail(im, 400) });
    setOriginal(null);
    setSearch(null);
    setMessage('');
  };

  const onGallery = async (files) => {
    if (!fake) return setMessage('קודם העלי את התמונה שהופצה (שלב 1).');
    await cvReady();
    setMessage('');
    setSearch(null);
    setProgress({ done: 0, total: files.length });
    try {
      const res = await searchGallery(fake.image, files, (done, total) => setProgress({ done, total }));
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
    await cvReady();
    const im = await decode(file);
    setSearch(null);
    setOriginal({ image: im, preview: thumbnail(im, 400) });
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
              <i style={{ width: `${(100 * progress.done) / progress.total}%` }} />
            </div>
          )}
          {message && <p className="error">{message}</p>}
          <p className="quiet small">לבדיקות ולהצגה אין להשתמש בתמונות אינטימיות.</p>
        </div>
      </section>

      {search && <Candidates result={search} selected={original} onSelect={setOriginal} />}
      {fake && original && <Result original={original.image} fake={fake.image} />}
      {fake && original && <NextSteps />}
    </main>
  );
}
