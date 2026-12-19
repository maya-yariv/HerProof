import { useRef, useState } from 'react';
import LocalAccessModal from './LocalAccessModal.jsx';

export default function StepOneFakeUpload({
  theme,
  fake,
  isBlurred,
  onToggleBlur,
  onFiles,
  onBack,
  onNext,
  message,
  sessionApproved,
  onApproveSession,
  onError,
}) {
  const isMale = theme === 'male';
  const inputRef = useRef(null);
  const [showAccessModal, setShowAccessModal] = useState(false);
  const [oneTimeApproved, setOneTimeApproved] = useState(false);
  const [pendingFiles, setPendingFiles] = useState(null);
  const [isOver, setIsOver] = useState(false);
  const [localError, setLocalError] = useState('');

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif', '.bmp'];

const isSupportedImageFile = (file) => {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  const lowerName = (file.name || '').toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
};

const reportFileError = (msg) => {
  setLocalError(msg);
  onError?.(msg);
};

const processFakeFiles = (files) => {
  const list = Array.from(files || []);
  if (!list.length) return;
  const firstFile = list[0];
  if (!isSupportedImageFile(firstFile)) {
    reportFileError('קובץ אינו נתמך. ניתן להעלות קבצי תמונה בלבד (כגון JPG, JPEG, PNG, WEBP).');
    return;
  }
  setLocalError('');
  onError?.('');
  onFiles(list);
};

  const hasAccess = sessionApproved || oneTimeApproved;

  const triggerFileDialog = () => {
    if (!inputRef.current) return;
    inputRef.current.value = '';
    inputRef.current.click();
  };

  const handleZoneClick = (e) => {
    if (hasAccess) {
      return;
    }
    e.preventDefault();
    setPendingFiles(null);
    setShowAccessModal(true);
  };

  const handleConfirmAccess = (rememberForSession) => {
    const filesToProcess = pendingFiles;
    setPendingFiles(null);
    setShowAccessModal(false);

    if (rememberForSession) {
      onApproveSession?.(rememberForSession);
    } else {
      setOneTimeApproved(true);
    }

    if (filesToProcess && filesToProcess.length > 0) {
      processFakeFiles(filesToProcess);
      if (!rememberForSession) {
        setOneTimeApproved(false);
      }
      return;
    }

    requestAnimationFrame(() => {
      triggerFileDialog();
    });
  };

  const handleCancelAccess = () => {
    setPendingFiles(null);
    setOneTimeApproved(false);
    setShowAccessModal(false);
  };

  const handleInputChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length) {
      processFakeFiles(files);
    }
    e.target.value = '';
    if (!sessionApproved) {
      setOneTimeApproved(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsOver(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (!files.length) return;

    if (hasAccess) {
      processFakeFiles(files);
      if (!sessionApproved) {
        setOneTimeApproved(false);
      }
    } else {
      setPendingFiles(files);
      setShowAccessModal(true);
    }
  };

  return (
    <section className="card step-one-card">
      <h1>בחירת התמונה שהופצה</h1>
      <p className="quiet step-one-subtitle">
        {isMale
          ? 'אתה לא לבד — כדי לשמור עליך, התמונה תופיע מטושטשת מיד עם העלאתה, ותוכל לראות או להסתיר אותה בלחיצה.'
          : 'את לא לבד — כדי לשמור עלייך, התמונה תופיע מטושטשת מיד עם העלאתה, ותוכלי לראות או להסתיר אותה בלחיצה.'}
      </p>

      <div
        className={`drop ${isOver ? 'over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsOver(true);
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onClick={handleZoneClick}
          onChange={handleInputChange}
        />
        <div>
          <div className="t">{fake ? 'החלפת התמונה שהופצה' : 'בחירת תמונה מהמכשיר'}</div>
          <div className="s">
            {isMale
              ? 'גרור לכאן צילום מסך או קובץ תמונה, או לחץ לבחירה'
              : 'גררי לכאן צילום מסך או קובץ תמונה, או לחצי לבחירה'}
          </div>
        </div>
      </div>

      {fake && (
        <div className="blur-preview-section">
          <div
            className={`blur-wrap ${isBlurred ? 'is-blurred' : ''}`}
            onClick={onToggleBlur}
            role="button"
            tabIndex={0}
            aria-pressed={!isBlurred}
            aria-label={
              isBlurred
                ? 'התמונה מטושטשת. לחצי או הקישי כדי לראות אותה'
                : 'התמונה גלויה. לחצי או הקישי להסתרה מחדש'
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleBlur();
              }
            }}
          >
            <img src={fake.preview} alt="תצוגה מקדימה מוגנת של התמונה שהופצה" />
            <div className="blur-overlay">
              <span className="blur-chip">
                {isBlurred
                  ? isMale
                    ? 'התמונה מוסתרת לנוחיותך · לחץ כדי לראות'
                    : 'התמונה מוסתרת לנוחיותך · לחצי כדי לראות'
                  : isMale
                  ? 'לחץ להסתרה מחדש'
                  : 'לחצי להסתרה מחדש'}
              </span>
            </div>
          </div>

          <div className="blur-meta-row">
            <span className="quiet small">
              {fake.name ? `קובץ נבחר: ${fake.name}` : 'קובץ נבחר:'}
            </span>
          </div>
        </div>
      )}

{(localError || message) && (
  <p className="error" role="alert">
    {localError || message}
  </p>
)}
      <div className="btn-row">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setLocalError('');
            onError?.('');
            onBack?.();
          }}
        >
          → חזרה אחורה
        </button>
        <button type="button" className="btn-primary" disabled={!fake} onClick={onNext}>
          המשך למציאת המקור ←
        </button>
      </div>

      {showAccessModal && (
        <LocalAccessModal
          isMale={isMale}
          modeLabel="קובץ תמונה"
          onCancel={handleCancelAccess}
          onConfirm={handleConfirmAccess}
        />
      )}
    </section>
  );
}