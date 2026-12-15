import { useEffect, useState } from 'react';
import WelcomeModal from './components/WelcomeModal.jsx';
import StepZeroGender from './components/StepZeroGender.jsx';
import ImageDrop from './components/ImageDrop.jsx';
import Candidates from './components/Candidates.jsx';
import Result from './components/Result.jsx';
import NextSteps from './components/NextSteps.jsx';
import { decode, thumbnail } from './lib/image.js';
import { loadModel, searchGallery } from './lib/findOriginal.js';
import StepOneFakeUpload from './components/StepOneFakeUpload.jsx';
import TopBar from './components/TopBar.jsx';
import HotlineFab from './components/HotlineFab.jsx';

const STEPS = [
  { id: 1, label: 'התמונה שהופצה' },
  { id: 2, label: 'מציאת המקור' },
  { id: 3, label: 'בדיקה והוכחה' },
  { id: 4, label: 'מה עושים עכשיו' },
];

const FOOTER_INFO = {
  about: {
    title: 'אודות HerProof',
    text: 'HerProof נוצר כדי לתת כלי בטוח, רגוע ופרטי לבדיקת תמונות שנערכו או הופצו ללא הסכמה, ולהראות בצורה ברורה מה אפשר לעשות הלאה.',
  },
  privacy: {
    title: 'פרטיות מלאה במכשיר שלך',
    text: 'כל עיבוד התמונות, ההשוואה ויצירת ההוכחה מתבצעים מקומית בדפדפן שלך. שום תמונה לא נשלחת ולא נשמרת בשרת חיצוני.',
  },
  security: {
    title: 'אבטחה וניקוי מידע',
    text: 'אפשר לצאת בכל רגע בלחיצה על "מעבר מהיר לגוגל", וכן לנקות את כל התמונות והנתונים מהזיכרון המקומי בלחיצה אחת.',
  },
  accessibility: {
    title: 'נגישות',
    text: 'האתר מותאם לניווט מלא במקלדת, ניגודיות צבעים ברורה, טקסטים פשוטים וקריאים, ותמיכה בטשטוש תמונות למניעת חשיפה לא רצויה.',
  },
};

const SESSION_STEP_KEY = 'herproof_current_step';
const STEP_NAME_PREFIX = 'HERPROOF_STEP:';

const normalizeStep = (parsed) => {
  if (!Number.isInteger(parsed) || parsed <= 0) return 0;
  if (parsed === 0) return 0;
  return 1; // עבור 2, 3, 4 (או כל מספר גדול יותר) — תמיד חוזרים ל-1
};

const getSavedStep = () => {
  try {
    const rawName = window.name || '';
    if (rawName.startsWith(STEP_NAME_PREFIX)) {
      const parsed = Number(rawName.slice(STEP_NAME_PREFIX.length));
      return normalizeStep(parsed);
    }
    const rawSession = window.sessionStorage.getItem(SESSION_STEP_KEY);
    if (rawSession !== null) {
      return normalizeStep(Number(rawSession));
    }
    return 0;
  } catch {
    return 0;
  }
};

const saveStepToTab = (currentStep) => {
  try {
    window.name = `${STEP_NAME_PREFIX}${currentStep}`;
    window.sessionStorage.setItem(SESSION_STEP_KEY, String(currentStep));
  } catch {
    // מתעלמים בשקט אם הגישה חסומה
  }
};

const clearSavedStepFromTab = () => {
  try {
    if ((window.name || '').startsWith(STEP_NAME_PREFIX)) {
      window.name = '';
    }
    window.sessionStorage.removeItem(SESSION_STEP_KEY);
  } catch {
    // מתעלמים בשקט אם הגישה חסומה
  }
};

export default function App() {
  const [theme, setTheme] = useState('female');
  const [step, setStep] = useState(getSavedStep);
  const [showWelcome, setShowWelcome] = useState(() => getSavedStep() === 0);
  const [footerModal, setFooterModal] = useState(null);

  const [fake, setFake] = useState(null);
  const [isBlurred, setIsBlurred] = useState(true);
  const [galleryApproved, setGalleryApproved] = useState(false);

  const [original, setOriginal] = useState(null);
  const [search, setSearch] = useState(null);
  const [progress, setProgress] = useState(null);
  const [modelStatus, setModelStatus] = useState('טוען…');
  const [message, setMessage] = useState('');

  const [uploadSessionApproved, setUploadSessionApproved] = useState(false);

  const [originalBlurred, setOriginalBlurred] = useState(true);

  const clearFake = () => {
    setFake(null);
    setOriginal(null);
    setSearch(null);
    setIsBlurred(true);
    setMessage('');
  };

  const handleQuickExit = () => {
    window.location.href = 'https://www.google.com';
  };

  useEffect(() => {
    saveStepToTab(step);
  }, [step]);

  useEffect(() => {
    const handlePageShow = () => {
      const restored = getSavedStep();
      setStep(restored);
      if (restored > 0) {
        setShowWelcome(false);
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    loadModel()
      .then(() => setModelStatus('מוכן'))
      .catch((e) => setModelStatus(`לא נטען (${e.message})`));
  }, []);

  const resetAll = () => {
    setFake(null);
    setOriginal(null);
    setSearch(null);
    setProgress(null);
    setMessage('');
    setIsBlurred(true);
    setGalleryApproved(false);
    setStep(0);
    setUploadSessionApproved(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    clearSavedStepFromTab();
  };

  const goToStep = (nextStep) => {
    setMessage('');
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onFake = async ([file]) => {
    if (!file) return;
    const im = await decode(file);
    setFake({ image: im, preview: thumbnail(im, 420), name: file.name });
    setIsBlurred(true);
    setOriginal(null);
    setSearch(null);
    setMessage('');
  };

  const onGallery = async (files) => {
    if (!files?.length) return;
    setMessage('');
    setSearch(null);
    setProgress({ done: 0, total: files.length });
    try {
      const res = await searchGallery(fake.image, files, (done, total) => setProgress({ done, total }));
      const topFive = {
        ...res,
        candidates: Array.isArray(res?.candidates) ? res.candidates.slice(0, 5) : [],
      };
      setSearch(topFive);
      setOriginal(topFive.best || topFive.candidates[0] || null);
    } catch (e) {
      setMessage(`החיפוש נכשל: ${e.message}`);
    } finally {
      setProgress(null);
    }
  };

  const onOriginal = async ([file]) => {
    if (!file) return;
    const im = await decode(file);
    setSearch(null);
    setOriginal({ image: im, preview: thumbnail(im, 420), name: file.name });
    setMessage('');
    setOriginalBlurred(true);
  };

  return (
    <div className="app-shell">
  <TopBar onReset={resetAll} onQuickExit={handleQuickExit} />
  <HotlineFab />
      <main className="main-container">
        {step > 0 && (
          <nav className="stepper" aria-label="שלבי הבדיקה">
            {STEPS.map((s) => {
              const isActive = step === s.id;
              const isDone = step > s.id;
              return (
                <div key={s.id} className={`step-pill ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}>
                  <span className="step-dot">{isDone ? '✓' : s.id}</span>
                  <span>{s.label}</span>
                </div>
              );
            })}
          </nav>
        )}

        {step === 0 && (
          <StepZeroGender
            theme={theme}
            onSelectTheme={setTheme}
            onContinue={() => goToStep(1)}
          />
        )}

        {step === 1 && (
          <StepOneFakeUpload
            theme={theme}
            fake={fake}
            isBlurred={isBlurred}
            onToggleBlur={() => setIsBlurred((b) => !b)}
            onFiles={onFake}
            onClearFake={clearFake}
            onBack={() => goToStep(0)}
            onNext={() => goToStep(2)}
            message={message}
            sessionApproved={uploadSessionApproved}
            onApproveSession={() => setUploadSessionApproved(true)}
          />
        )}

        {step === 2 && (
          <section className="card">
            <h2>איפה נמצאת התמונה המקורית?</h2>
            <p className="quiet">
              אם יש לך את התמונה המקורית — העלי אותה ישירות. אם לא, תוכלי לבחור תיקייה או עד 5 תמונות דומות ונמצא יחד את ההתאמה הטובה ביותר.
            </p>

            <div className="two" style={{ marginTop: 14 }}>
  <ImageDrop
    title="יש לי את התמונה המקורית"
    subtitle="בחרי תמונה אחת להשוואה ישירה"
    preview={!search ? original?.preview : null}
    blurPreview
    onLimitError={setMessage}
    onFiles={onOriginal}
    isBlurred={originalBlurred}
onToggleBlur={() => setOriginalBlurred((b) => !b)}
  />
  <ImageDrop
    title="חיפוש בגלריה / תיקייה"
    subtitle="בחרי תיקייה שלמה או עד 5 תמונות דומות"
    multiple
    maxFiles={5}
    onLimitError={setMessage}
    onFiles={onGallery}
  />
</div>
            

            {modelStatus.startsWith('לא נטען') && <p className="error">{modelStatus}</p>}

            {progress && (
              <div className="bar" aria-label="התקדמות חיפוש בגלריה">
                <i style={{ width: `${(100 * progress.done) / progress.total}%` }} />
              </div>
            )}

            {search && <Candidates result={search} selected={original} onSelect={setOriginal} />}

            {message && <p className="error">{message}</p>}

            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={() => goToStep(1)}>
                → חזרה לתמונה שהופצה
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!original}
                onClick={() => goToStep(3)}
              >
                להתחלת הבדיקה וההשוואה ←
              </button>
            </div>
          </section>
        )}

        {step === 3 && fake && original && (
          <section className="card">
            <Result original={original.image} fake={fake.image} />

            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={() => goToStep(2)}>
                → חזרה לבחירת תמונת מקור
              </button>
              <button type="button" className="btn-primary" onClick={() => goToStep(4)}>
                מה אפשר לעשות עכשיו ←
              </button>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="card">
            <NextSteps onReset={resetAll} />

            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={() => goToStep(3)}>
                → חזרה לתוצאות ולהוכחה
              </button>
              <button type="button" className="btn-primary" onClick={resetAll}>
                ניקוי מלא ובדיקת תמונה חדשה
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        <div className="footer-links">
          <button type="button" onClick={() => setFooterModal(FOOTER_INFO.about)}>אודות</button>
          <button type="button" onClick={() => setFooterModal(FOOTER_INFO.privacy)}>פרטיות</button>
          <button type="button" onClick={() => setFooterModal(FOOTER_INFO.security)}>אבטחה</button>
          <button type="button" onClick={() => setFooterModal(FOOTER_INFO.accessibility)}>נגישות</button>
        </div>
        <div>© HerProof 2026. כל הזכויות שמורות.</div>
      </footer>

      {showWelcome && <WelcomeModal onClose={() => setShowWelcome(false)} />}

      {footerModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setFooterModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2>{footerModal.title}</h2>
            <p className="quiet" style={{ marginTop: 8 }}>{footerModal.text}</p>
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn-primary" onClick={() => setFooterModal(null)}>
                סגירה
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}