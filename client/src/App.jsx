import { useEffect, useRef, useState } from 'react';
import WelcomeModal from './components/WelcomeModal.jsx';
import LocalAccessModal from './components/LocalAccessModal.jsx';
import StepZeroGender from './components/StepZeroGender.jsx';
import Candidates from './components/Candidates.jsx';
import Result from './components/Result.jsx';
import NextSteps from './components/NextSteps.jsx';
import StepOneFakeUpload from './components/StepOneFakeUpload.jsx';
import TopBar from './components/TopBar.jsx';
import AccessibilityWidget from './components/AccessibilityWidget.jsx';
import ChatFab from './components/ChatFab.jsx';
import JSZip from 'jszip';
import { decode, thumbnail } from './lib/image.js';
import { loadModel, searchGallery } from './lib/findOriginal.js';
import { compareOne, loadComparisonWorker } from './lib/compare.js';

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
};

const SESSION_STEP_KEY = 'herproof_current_step';
const STEP_NAME_PREFIX = 'HERPROOF_STEP:';

const normalizeStep = (parsed) => {
  if (!Number.isInteger(parsed) || parsed <= 0) return 0;
  if (parsed === 0) return 0;
  return 1;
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
  const [step, setStep] = useState(() => getSavedStep());
  const [showWelcome, setShowWelcome] = useState(true);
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
  const [step2Approved, setStep2Approved] = useState(false);

  const [sourceChoice, setSourceChoice] = useState(null);

  const [originalBlurred, setOriginalBlurred] = useState(true);
  const [activeSourceAction, setActiveSourceAction] = useState(null);
  const [pendingSourceAction, setPendingSourceAction] = useState(null);
  const [showStep2AccessModal, setShowStep2AccessModal] = useState(false);

  const singleInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const zipInputRef = useRef(null);

  const clearFake = () => {
    setFake(null);
    setOriginal(null);
    setSearch(null);
    setIsBlurred(true);
    setMessage('');
  };

  const handleQuickExit = () => {
    setUploadSessionApproved(false);
    setStep2Approved(false);
    clearSavedStepFromTab();
    window.location.href = 'https://www.google.com';
  };

  useEffect(() => {
    saveStepToTab(step);
  }, [step]);

  useEffect(() => {
    clearSavedStepFromTab();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    Promise.all([loadModel(), loadComparisonWorker()])
      .then(() => setModelStatus('מוכן'))
      .catch((e) => setModelStatus(`לא נטען (${e.message})`));
  }, []);

  useEffect(() => {
    if (!folderInputRef.current) return;
    folderInputRef.current.setAttribute('webkitdirectory', '');
    folderInputRef.current.setAttribute('directory', '');
  }, [step, sourceChoice]);

  const hasStep2Access = uploadSessionApproved || step2Approved;

  const triggerSourceInput = (action) => {
    const map = {
      single: singleInputRef.current,
      gallery: galleryInputRef.current,
      folder: folderInputRef.current,
      zip: zipInputRef.current,
    };
    const input = map[action];
    if (!input) return;
    input.value = '';
    input.click();
  };

  const openSourcePicker = (action) => {
    setActiveSourceAction(action);
    setMessage('');
    if (hasStep2Access) {
      triggerSourceInput(action);
    } else {
      setPendingSourceAction(action);
      setShowStep2AccessModal(true);
    }
  };

  const handleConfirmStep2Access = (rememberForSession) => {
    const actionToRun = pendingSourceAction;
    setPendingSourceAction(null);
    setShowStep2AccessModal(false);

    if (rememberForSession) {
      setUploadSessionApproved(true);
    }
    setStep2Approved(true);

    if (actionToRun) {
      requestAnimationFrame(() => {
        triggerSourceInput(actionToRun);
      });
    }
  };

  const handleCancelStep2Access = () => {
    setPendingSourceAction(null);
    setShowStep2AccessModal(false);
  };

  const resetAll = () => {
    setFake(null);
    setOriginal(null);
    setSearch(null);
    setProgress(null);
    setMessage('');
    setIsBlurred(true);
    setGalleryApproved(false);
    setSourceChoice(null);
    setActiveSourceAction(null);
    setPendingSourceAction(null);
    setShowStep2AccessModal(false);
    setStep2Approved(false);
    setUploadSessionApproved(false);
    setStep(0);
    clearSavedStepFromTab();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToStep = (nextStep) => {
    setMessage('');
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onFake = async ([file]) => {
    if (!file) return;
    const im = await decode(file);
    setFake({ image: im, file, preview: thumbnail(im, 420), name: file.name });
    setIsBlurred(true);
    setOriginal(null);
    setSearch(null);
    setMessage('');
  };

  const onGallery = async (files) => {
    if (!files?.length) return;
    if (!fake?.file) {
      setMessage('יש להעלות קודם את התמונה שהופצה בשלב 1.');
      return;
    }
    setMessage('');
    setSearch(null);
    setOriginal(null);
    setProgress({ phase: 'scan', combined: true, done: 0, total: files.length });
    try {
      const res = await searchGallery(fake.file, files, {
        onScanProgress: (done, total) => setProgress({ phase: 'scan', combined: true, done, total }),
        onCompareProgress: (done, total) => setProgress({ phase: 'compare', combined: true, done, total }),
      });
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

  const ZIP_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif', '.bmp'];

  const getZipMime = (name) => {
    const lower = (name || '').toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.webp')) return 'image/webp';
    if (lower.endsWith('.gif')) return 'image/gif';
    if (lower.endsWith('.heic')) return 'image/heic';
    if (lower.endsWith('.heif')) return 'image/heif';
    if (lower.endsWith('.bmp')) return 'image/bmp';
    return 'image/*';
  };

  const onZip = async (files) => {
    const zipFile = files?.[0];
    if (!zipFile) return;

    if (!fake?.file) {
      setMessage('יש להעלות קודם את התמונה שהופצה בשלב 1.');
      return;
    }

    setMessage('');
    setSearch(null);
    setProgress({ done: 0, total: 1 });

    try {
      const zip = await JSZip.loadAsync(zipFile);
      const extracted = [];

      for (const entry of Object.values(zip.files || {})) {
        if (entry.dir) continue;
        const normalized = entry.name.replace(/\\/g, '/');
        if (normalized.startsWith('__MACOSX/') || normalized.split('/').some((p) => p.startsWith('.'))) {
          continue;
        }
        const baseName = normalized.split('/').pop() || normalized;
        const lower = baseName.toLowerCase();
        if (!ZIP_IMAGE_EXTS.some((ext) => lower.endsWith(ext))) continue;

        const blob = await entry.async('blob');
        extracted.push(
          new File([blob], baseName, {
            type: blob.type || getZipMime(baseName),
          })
        );
      }

      if (!extracted.length) {
        setProgress(null);
        setMessage('לא נמצאו תמונות תקינות בתוך קובץ ה-ZIP.');
        return;
      }

      await onGallery(extracted);
    } catch {
      setProgress(null);
      setMessage('לא הצלחנו לפתוח את קובץ ה-ZIP. ודאי שהקובץ תקין ולא פגום.');
    }
  };

  const onOriginal = async ([file]) => {
    if (!file) return;
    const im = await decode(file);
    setSearch(null);
    setOriginal(null);
    setMessage('');
    setOriginalBlurred(true);
    setProgress({ phase: 'compare', done: 0, total: 1 });
    try {
      const result = await compareOne(fake.file, im, (done, total) =>
        setProgress({ phase: 'compare', done, total })
      );
      setOriginal({ image: im, file, preview: thumbnail(im, 420), name: file.name, ...result });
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
        setProgress({ phase: 'compare', done, total })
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
    <div className="app-shell" id="top">
      <TopBar onReset={resetAll} onQuickExit={handleQuickExit} />
      <ChatFab />
      <AccessibilityWidget />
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
            onError={setMessage}
          />
        )}

        {step === 2 && (
          <section className="card">
            <h2>איפה נמצאת התמונה המקורית?</h2>
            <p className="quiet">
              בחרי באפשרות המתאימה לך כדי שנוכל לבצע את ההשוואה:
            </p>

            <div className="source-choice-grid" role="radiogroup" aria-label="בחירת מצב תמונה מקורית">
              <button
                type="button"
                role="radio"
                aria-checked={sourceChoice === 'has'}
                className={`source-choice-card ${sourceChoice === 'has' ? 'is-selected' : ''}`}
                onClick={() => {
                  setSourceChoice('has');
                  setMessage('');
                }}
              >
                <span className="source-radio-dot" aria-hidden="true">
                  {sourceChoice === 'has' ? '✓' : ''}
                </span>
                <span className="source-choice-content">
                  <div className="source-choice-title">יש לי את התמונה המקורית</div>
                  <div className="source-choice-sub">להעלאת תמונת מקור או חיפוש בקבצים</div>
                </span>
                <span className="source-choice-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="16" rx="3" />
                    <circle cx="8.5" cy="9.5" r="1.5" />
                    <path d="m21 16-5-5-6 6-2-2-5 5" />
                  </svg>
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={sourceChoice === 'missing'}
                className={`source-choice-card ${sourceChoice === 'missing' ? 'is-selected' : ''}`}
                onClick={() => {
                  setSourceChoice('missing');
                  setActiveSourceAction(null);
                  setOriginal(null);
                  setSearch(null);
                  setMessage('');
                  goToStep(4);
                }}
              >
                <span className="source-radio-dot" aria-hidden="true">
                  {sourceChoice === 'missing' ? '✓' : ''}
                </span>
                <span className="source-choice-content">
                  <div className="source-choice-title">אין לי את התמונה המקורית</div>
                  <div className="source-choice-sub">מעבר ישיר לשלב 4: מה עושים עכשיו</div>
                </span>
                <span className="source-choice-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M9.8 9.3a2.3 2.3 0 0 1 4.4 1c0 1.7-2.2 2.2-2.2 3.7" />
                    <circle cx="12" cy="17.2" r="0.8" fill="currentColor" stroke="none" />
                  </svg>
                </span>
              </button>
            </div>

            {sourceChoice === 'has' && (
              <>
                <h3 className="source-sub-heading">איך תרצי להעלות או לחפש את התמונה?</h3>

                <div className="source-actions-grid" role="group" aria-label="בחירת אופן העלאה או חיפוש">
                  <button
                    type="button"
                    className={`source-action-btn ${activeSourceAction === 'single' ? 'is-active' : ''}`}
                    onClick={() => openSourcePicker('single')}
                  >
                    <div>
                      <div className="source-action-title">תמונה מקורית</div>
                      <div className="source-action-sub">תמונה בודדת</div>
                    </div>
                    <span className="source-action-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="16" rx="3" />
                        <circle cx="8.5" cy="9.5" r="1.5" />
                        <path d="m21 16-5-5-6 6-2-2-5 5" />
                      </svg>
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`source-action-btn ${activeSourceAction === 'gallery' ? 'is-active' : ''}`}
                    onClick={() => openSourcePicker('gallery')}
                  >
                    <div>
                      <div className="source-action-title">גלריה</div>
                      <div className="source-action-sub">תמונות מרובות</div>
                    </div>
                    <span className="source-action-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="6" y="4" width="15" height="13" rx="2.5" />
                        <path d="M3 8v10.5A2.5 2.5 0 0 0 5.5 21H17" />
                      </svg>
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`source-action-btn ${activeSourceAction === 'folder' ? 'is-active' : ''}`}
                    onClick={() => openSourcePicker('folder')}
                  >
                    <div>
                      <div className="source-action-title">תיקייה</div>
                      <div className="source-action-sub">תיקיית תמונות</div>
                    </div>
                    <span className="source-action-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z" />
                      </svg>
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`source-action-btn ${activeSourceAction === 'zip' ? 'is-active' : ''}`}
                    onClick={() => openSourcePicker('zip')}
                  >
                    <div>
                      <div className="source-action-title">קובץ ZIP</div>
                      <div className="source-action-sub">קובץ דחוס עם תמונות</div>
                    </div>
                    <span className="source-action-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 3h9l4 4v14H6V3Z" />
                        <path d="M12 4v13" />
                        <path d="M10.5 7.5h3M10.5 11h3M10.5 14.5h3" />
                      </svg>
                    </span>
                  </button>
                </div>

                <input
                  ref={singleInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = '';
                    if (files.length) onOriginal(files);
                  }}
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = '';
                    if (files.length) onGallery(files);
                  }}
                />
                <input
                  ref={folderInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = '';
                    if (files.length) onGallery(files);
                  }}
                />
                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = '';
                    if (files.length) onZip(files);
                  }}
                />

                {!search && original?.preview && (
                  <div className="source-selected-strip">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <img
                        src={original.preview}
                        alt="תמונה מקורית שנבחרה"
                        style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 10 }}
                      />
                      <div>
                        <div style={{ fontWeight: 700 }}>תמונה מקורית נבחרה</div>
                        <div className="quiet small">{original.name}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => openSourcePicker('single')}
                    >
                      החלפת תמונה
                    </button>
                  </div>
                )}
              </>
            )}

            {modelStatus.startsWith('לא נטען') && <p className="error">{modelStatus}</p>}

            {progress && (
              <div className="bar" aria-label="התקדמות חיפוש בגלריה">
                <i
                  style={{
                    width: `${
                      progress.combined
                        ? progress.phase === 'scan'
                          ? (80 * progress.done) / progress.total
                          : 80 + (20 * progress.done) / progress.total
                        : (100 * progress.done) / progress.total
                    }%`,
                  }}
                />
              </div>
            )}

            {search && search.scanned > 0 && (
              <Candidates result={search} selected={original} onSelect={onSelectCandidate} />
            )}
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

{step === 3 && fake && original?.comparison && (          <section className="card">
            <Result comparison={original.comparison} assessment={original.assessment} />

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
        </div>
        <div>© HerProof 2026. כל הזכויות שמורות.</div>
      </footer>

      {showWelcome && <WelcomeModal onClose={() => setShowWelcome(false)} />}

      {showStep2AccessModal && (
        <LocalAccessModal
          isMale={theme === 'male'}
          modeLabel={
            pendingSourceAction === 'folder'
              ? 'תיקיית תמונות'
              : pendingSourceAction === 'zip'
              ? 'קובץ ZIP'
              : pendingSourceAction === 'gallery'
              ? 'קבצי תמונה'
              : 'קובץ תמונה'
          }
          onCancel={handleCancelStep2Access}
          onConfirm={handleConfirmStep2Access}
        />
      )}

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