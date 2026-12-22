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
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 4) return 0;
  return parsed;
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

  //הוספתי
  const [step4BackTarget, setStep4BackTarget] = useState(3);

  const [fake, setFake] = useState(null);
  const [isBlurred, setIsBlurred] = useState(true);
  const [galleryApproved, setGalleryApproved] = useState(false);

  const [original, setOriginal] = useState(null);
  const [step3ReportFile, setStep3ReportFile] = useState(null);
  useEffect(() => {
    setStep3ReportFile(null);
  }, [original?.comparison]);
  const [search, setSearch] = useState(null);
  const [progress, setProgress] = useState(null);
  const [modelStatus, setModelStatus] = useState('טוען…');
  const [message, setMessage] = useState('');

  const [uploadSessionApproved, setUploadSessionApproved] = useState(false);
  const [step2Approved, setStep2Approved] = useState(false);

  const [sourceChoice, setSourceChoice] = useState(null);
  const [isZipHelpOpen, setIsZipHelpOpen] = useState(false);
  const [isZipHelpHovered, setIsZipHelpHovered] = useState(false);

  const [originalBlurred, setOriginalBlurred] = useState(true);
  const [activeSourceAction, setActiveSourceAction] = useState(null);
  const [pendingSourceAction, setPendingSourceAction] = useState(null);
const [showStep2AccessModal, setShowStep2AccessModal] = useState(false);
const [dragTarget, setDragTarget] = useState(null);
const [pendingDrop, setPendingDrop] = useState(null);

const DROP_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif', '.bmp'];

const isDroppedImage = (file) => {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  const lower = (file.name || '').toLowerCase();
  return DROP_IMAGE_EXTS.some((ext) => lower.endsWith(ext));
};

const isDroppedZip = (file) => {
  if (!file) return false;
  const lower = (file.name || '').toLowerCase();
  return lower.endsWith('.zip') || file.type === 'application/zip' || file.type === 'application/x-zip-compressed';
};

const readEntryFiles = (entry) =>
  new Promise((resolve) => {
    if (entry.isFile) {
      entry.file((file) => resolve([file]), () => resolve([]));
      return;
    }
    if (entry.isDirectory) {
      const reader = entry.createReader();
      const all = [];
      const readBatch = () => {
        reader.readEntries(async (entries) => {
          if (!entries.length) {
            resolve(all);
            return;
          }
          const nested = await Promise.all(entries.map(readEntryFiles));
          for (const list of nested) all.push(...list);
          readBatch();
        }, () => resolve(all));
      };
      readBatch();
      return;
    }
    resolve([]);
  });

const collectDroppedFiles = async (dataTransfer, action) => {
  const items = Array.from(dataTransfer?.items || []);
  const entries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter(Boolean);

  let files = [];
  if (entries.length) {
    const nested = await Promise.all(entries.map(readEntryFiles));
    files = nested.flat();
  } else {
    files = Array.from(dataTransfer?.files || []);
  }

 if (action === 'single') {
  const imageFiles = files.filter(isDroppedImage);
  if (imageFiles.length > 1) {
    return { tooManySingle: true, count: imageFiles.length };
  }
  return imageFiles;
}

  if (action === 'zip') {
    return files.filter(isDroppedZip).slice(0, 1);
  }
if (action === 'folder') {
  const hasZip = files.some(isDroppedZip);
  const imageFiles = files.filter(isDroppedImage);
  if (hasZip && !imageFiles.length) {
    return { folderZipNotAllowed: true };
  }
  if (!imageFiles.length && files.length > 0) {
    return { folderUnsupportedFile: true };
  }
  return imageFiles;
}

return files.filter(isDroppedImage);
};

const dispatchDroppedFiles = async (action, files) => {
  if (files?.tooManySingle) {
  setMessage('ניתן להעלות תמונה אחת בלבד לתמונה המקורית. אם יש כמה תמונות, העלי אותן ל„גלריה“ או ל„תיקייה“.');
  return;
}
if (files?.folderZipNotAllowed) {
  setMessage('ניתן להעלות קובצי תיקייה בלבד — לא ניתן להעלות קובץ ZIP לכאן. להעלאת ZIP השתמשי בכפתור „קובץ ZIP“.');
  return;
}
if (files?.folderUnsupportedFile) {
  setMessage('ניתן להעלות קובצי תיקייה עם תמונות בלבד (למשל PDF או מסמכים אינם נתמכים).');
  return;
}
if (!files?.length) {
      setMessage(
      action === 'zip'
        ? 'לא נמצא קובץ ZIP תקין בגרירה.'
        : 'לא נמצאו קבצי תמונה תקינים בגרירה.'
    );
    return;
  }
  if (action === 'single') {
    await onOriginal([files[0]]);
  } else if (action === 'zip') {
    await onZip([files[0]]);
  } else {
    await onGallery(files);
  }
};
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
  const dropToRun = pendingDrop;
  setPendingSourceAction(null);
  setPendingDrop(null);
  setShowStep2AccessModal(false);
  setUploadSessionApproved(rememberForSession);

  if (dropToRun) {
    dispatchDroppedFiles(dropToRun.action, dropToRun.files);
    return;
  }

  if (actionToRun) {
    requestAnimationFrame(() => {
      triggerSourceInput(actionToRun);
    });
  }
};

const handleCancelStep2Access = () => {
  setPendingSourceAction(null);
  setPendingDrop(null);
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
setPendingDrop(null);
setDragTarget(null);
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
    const seen = new Set();
    const uniqueFiles = Array.from(files).filter((file) => {
      const key = `${file.webkitRelativePath || file.name}|${file.size}|${file.lastModified}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!uniqueFiles.length) return;
    setMessage('');
    setSearch(null);
    setOriginal(null);
setProgress({ done: 0, total: 1 });
    try {
      const res = await searchGallery(fake.file, uniqueFiles, {
        onScanProgress: (done, total) => setProgress({ phase: 'scan', combined: true, done, total }),
        onCompareProgress: (done, total) => setProgress({ phase: 'compare', combined: true, done, total }),
      });
      const topFive = {
        ...res,
        candidates: Array.isArray(res?.candidates) ? res.candidates.slice(0, 5) : [],
      };
      setSearch(topFive);
      setOriginal(topFive.best || null);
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
    setOriginal(null);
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
    if (!fake?.file) {
      setMessage('יש להעלות קודם את התמונה שהופצה בשלב 1.');
      return;
    }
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
      <ChatFab gender={theme === 'male' ? 'male' : 'female'} />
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
                  setStep4BackTarget(3);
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
                  setStep4BackTarget(2);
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
  {[
    { id: 'single', title: 'תמונה מקורית', sub: 'תמונה בודדת' },
    { id: 'gallery', title: 'גלריה', sub: 'תמונות מרובות' },
    { id: 'folder', title: 'תיקייה', sub: 'תיקיית תמונות' },
    { id: 'zip', title: 'קובץ ZIP', sub: 'קובץ דחוס עם תמונות' },
  ].map((item) => (
    <div
      key={item.id}
      className={`source-action-item ${item.id === 'zip' ? 'source-action-item--zip' : ''} ${item.id === 'zip' && (isZipHelpOpen || isZipHelpHovered) ? 'is-help-open' : ''}`}
      onMouseLeave={() => item.id === 'zip' && setIsZipHelpHovered(false)}
    >
    <button
      type="button"
      className={`source-action-btn ${activeSourceAction === item.id ? 'is-active' : ''} ${dragTarget === item.id ? 'over' : ''}`}
      onClick={() => {
        if (item.id === 'zip') setIsZipHelpOpen(false);
        openSourcePicker(item.id);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (dragTarget !== item.id) setDragTarget(item.id);
      }}
      onDragLeave={() => {
        if (dragTarget === item.id) setDragTarget(null);
      }}
      onDrop={async (e) => {
        e.preventDefault();
        setDragTarget(null);
        setActiveSourceAction(item.id);
        setMessage('');
     
        const dropped = await collectDroppedFiles(e.dataTransfer, item.id);
if (dropped?.tooManySingle) {
  setMessage('ניתן להעלות תמונה אחת בלבד לתמונה המקורית. אם יש כמה תמונות, העלי אותן לגלריה או לתיקייה.');
  return;
}
if (dropped?.folderZipNotAllowed) {
  setMessage('ניתן להעלות קובצי תיקייה בלבד — לא ניתן להעלות קובץ ZIP לכאן. להעלאת ZIP השתמשי בכפתור קובץ ZIP.');
  return;
}
if (dropped?.folderUnsupportedFile) {
  setMessage('ניתן להעלות קובצי תיקייה עם תמונות בלבד');
  return;

}
const files = dropped;
if (!files.length) {
  setMessage(
    item.id === 'zip'
      ? 'לא נמצא קובץ ZIP תקין בגרירה.'
      : 'קובץ אינו נתמך. ניתן להעלות קבצי תמונה בלבד (כגון JPG, JPEG, PNG, WEBP).'
  );
  return;
}
        if (hasStep2Access) {
          await dispatchDroppedFiles(item.id, files);
        } else {
          setPendingSourceAction(item.id);
          setPendingDrop({ action: item.id, files });
          setShowStep2AccessModal(true);
        }
      }}
    >
      <div>
        <div className="source-action-title">{item.title}</div>
        <div className="source-action-sub">{item.sub}</div>
      </div>
      <span className="source-action-icon" aria-hidden="true">
        {item.id === 'single' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="m21 16-5-5-6 6-2-2-5 5" />
          </svg>
        )}
        {item.id === 'gallery' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <rect x="6" y="4" width="15" height="13" rx="2.5" />
            <path d="M3 8v10.5A2.5 2.5 0 0 0 5.5 21H17" />
          </svg>
        )}
        {item.id === 'folder' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z" />
          </svg>
        )}
        {item.id === 'zip' && (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 3h9l4 4v14H6V3Z" />
            <path d="M12 4v13" />
            <path d="M10.5 7.5h3M10.5 11h3M10.5 14.5h3" />
          </svg>
        )}
      </span>
    </button>
    {item.id === 'zip' && (
      <>
        <button
          type="button"
          className="source-action-info"
          aria-label="מידע על הורדת תמונות מאינסטגרם"
          aria-describedby="zip-export-help"
          aria-expanded={isZipHelpOpen}
          aria-controls="zip-export-help"
          onMouseEnter={() => setIsZipHelpHovered(true)}
          onClick={() => setIsZipHelpOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 8h.01" strokeLinecap="round" />
          </svg>
        </button>
        <div id="zip-export-help" className="source-action-tooltip" role="tooltip" dir="rtl">
          <strong>איך מורידים תמונות מאינסטגרם?</strong>
          <p>כדי לחפש תמונת מקור, אפשר לבקש מאינסטגרם קובץ ZIP עם התמונות והסרטונים שפרסמת בחשבון שלך.</p>
          <strong>איך מורידים תמונות מאינסטגרם?</strong>
          <ul>
            <li>פתחי את הפרופיל שלך באינסטגרם ולחצי על ☰.</li>
            <li>פתחי את ההגדרות וחפשי <b>„ייצוא המידע שלך”</b> או <b>„הורדת המידע שלך”</b>.</li>
            <li>בחרי את חשבון האינסטגרם שלך ואת האפשרות לייצא למכשיר.</li>
            <li>סמני <b>תמונות וסרטונים</b> ובחרי טווח תאריכים, למשל <b>„כל הזמן”</b>.</li>
            <li>התחילי את הייצוא. כשהקובץ מוכן, הורידי אותו וחזרי לכאן כדי לבחור את קובץ ה־ZIP.</li>
          </ul>
          <em>שמות האפשרויות והמיקום שלהן עשויים להשתנות מעט בין חשבונות וגרסאות.</em>
        </div>
      </>
    )}
    </div>
  ))}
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
                    width: `${(() => {
  const total = Math.max(1, Number(progress.total) || 1);
  const done = Math.max(0, Math.min(total, Number(progress.done) || 0));
  const pct = progress.combined
    ? progress.phase === 'scan'
      ? (80 * done) / total
      : 80 + (20 * done) / total
    : (100 * done) / total;
  return Math.max(0, Math.min(100, pct));
})()}%`,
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
{step === 3 && (
  <section className="card">
    {fake && original?.comparison ? (
      <>
        <Result
          comparison={original.comparison}
          assessment={original.assessment}
          onReportReady={setStep3ReportFile}
        />

        <div className="btn-row">
          <button type="button" className="btn-secondary" onClick={() => goToStep(2)}>
            → חזרה לבחירת תמונת מקור
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={Boolean(original.assessment?.isSource) && !step3ReportFile}
            onClick={() => goToStep(4)}
          >
            {original.assessment?.isSource && !step3ReportFile ? 'מכינה את הדוח…' : 'מה אפשר לעשות עכשיו ←'}
          </button>
        </div>
      </>
    ) : (
      <>
        <p className="vt">אין נתוני השוואה להצגה</p>
        <p className="quiet">חזרי לשלב 2 ובחרי תמונה מקורית או סריקה להשוואה.</p>
        <div className="btn-row">
          <button type="button" className="btn-secondary" onClick={() => goToStep(2)}>
            → חזרה לבחירת תמונת מקור
          </button>
        </div>
      </>
    )}
  </section>
)}

        {step === 4 && (
          <section className="card">
            <NextSteps reportFile={step3ReportFile} />

            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={() => goToStep(step4BackTarget)}>
                {step4BackTarget === 2 ? '→ חזרה לבחירת תמונת מקור' : '→ חזרה לתוצאות ולהוכחה'}
              </button>
              <button type="button" className="btn-primary" onClick={resetAll}>
                ניקוי מלא ובדיקת תמונה חדשה
              </button>
            </div>
          </section>
        )}
      </main>

<footer className="footer" dir="rtl" aria-label="פוטר האתר">
  <nav className="footer-links" aria-label="קישורי מידע">
    <button type="button" onClick={() => setFooterModal(FOOTER_INFO.about)}>אודות</button>
    <span className="footer-dot" aria-hidden="true">•</span>
    <button type="button" onClick={() => setFooterModal(FOOTER_INFO.privacy)}>פרטיות</button>
    <span className="footer-dot" aria-hidden="true">•</span>
    <button type="button" onClick={() => setFooterModal(FOOTER_INFO.security)}>אבטחה</button>
  </nav>
   <p className="footer-copyright">
    <span dir="ltr">© HerProof 2026</span>
    <span className="footer-pipe" aria-hidden="true">|</span>
    <span>כל הזכויות שמורות</span>
  </p>

  <p className="footer-disclaimer">
האתר מספק בדיקה והכוונה ראשונית בלבד. ואינו מהווה חוות דעת משפטית, פורנזית, רפואית או טיפולית מקצועית.  
    </p>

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
