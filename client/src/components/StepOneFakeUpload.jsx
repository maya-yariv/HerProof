import { useRef, useState } from 'react';
import LocalAccessModal from './LocalAccessModal.jsx';

export default function StepOneFakeUpload({
  locale = 'he',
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
  const en = locale === 'en';
  const ar = locale === 'ar';
  const copy = {
    title: en ? 'Choose the shared image' : ar ? 'اختاري الصورة التي تم تداولها' : 'בחירת התמונה שהופצה',
    intro: en ? 'You’re not alone. The image will be blurred as soon as you select it. You can choose when to view or hide it.' : ar ? 'لستِ وحدك. ستظهر الصورة ضبابية فور اختيارها، ويمكنكِ اختيار متى تريدين عرضها أو إخفاءها.' : isMale ? 'אתה לא לבד — התמונה תופיע מטושטשת מיד עם בחירתה, ותוכל לבחור מתי לראות או להסתיר אותה.' : 'את לא לבד — התמונה תופיע מטושטשת מיד עם בחירתה, ותוכלי לבחור מתי לראות או להסתיר אותה.',
    replace: en ? 'Replace shared image' : ar ? 'استبدال الصورة' : 'החלפת התמונה שהופצה',
    choose: en ? 'Choose an image from your device' : ar ? (isMale ? 'اختر صورة من جهازك' : 'اختاري صورة من جهازك') : 'בחירת תמונה מהמכשיר',
    drop: en ? 'Drop an image here, or choose a file' : ar ? (isMale ? 'أفلت الصورة هنا أو اختر ملفًا' : 'أفلتي الصورة هنا أو اختاري ملفًا') : isMale ? 'גרור לכאן תמונה או לחץ לבחירה' : 'גררי לכאן תמונה או לחצי לבחירה',
    hidden: en ? 'Image blurred · select to view' : ar ? (isMale ? 'الصورة ضبابية · اضغط لعرضها' : 'الصورة ضبابية · اضغطي لعرضها') : isMale ? 'התמונה מוסתרת לנוחיותך · לחץ כדי לראות' : 'התמונה מוסתרת לנוחיותך · לחצי כדי לראות',
    hide: en ? 'Select to hide again' : ar ? (isMale ? 'اضغط لإخفائها مجددًا' : 'اضغطي لإخفائها مجددًا') : isMale ? 'לחץ להסתרה מחדש' : 'לחצי להסתרה מחדש',
    selected: en ? 'Selected file:' : ar ? 'الملف المختار:' : 'קובץ נבחר:',
    back: en ? 'Back' : ar ? 'رجوع' : 'חזרה אחורה',
    next: en ? 'Continue to find the original' : ar ? 'متابعة للعثور على الصورة الأصلية' : 'המשך למציאת המקור',
    unsupported: en ? 'Unsupported file. Choose an image such as JPG, JPEG, PNG or WEBP.' : ar ? 'نوع الملف غير مدعوم. اختاري صورة بصيغة JPG أو JPEG أو PNG أو WEBP.' : 'קובץ אינו נתמך. ניתן להעלות קובצי תמונה בלבד (כגון JPG, JPEG, PNG, WEBP).',
  };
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
    reportFileError(copy.unsupported);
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
      <h1>{copy.title}</h1>
      <p className="quiet step-one-subtitle">{copy.intro}</p>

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
          className="drop-file-input"
          aria-label={copy.choose}
          accept="image/*"
          onClick={handleZoneClick}
          onChange={handleInputChange}
        />
        <div>
          <div className="t">{fake ? copy.replace : copy.choose}</div>
          <div className="s">{copy.drop}</div>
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
                ? (en ? 'Image blurred. Select to view it' : ar ? 'الصورة ضبابية. اضغطي لعرضها' : 'התמונה מטושטשת. לחצי או הקישי כדי לראות אותה')
                : (en ? 'Image visible. Select to hide it again' : ar ? 'الصورة ظاهرة. اضغطي لإخفائها مجددًا' : 'התמונה גלויה. לחצי או הקישי להסתרה מחדש')
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleBlur();
              }
            }}
          >
            <img src={fake.preview} alt={en ? 'Shared image preview' : ar ? 'معاينة الصورة المتداولة' : 'תצוגה מקדימה מוגנת של התמונה שהופצה'} />
            <div className="blur-overlay">
              <span className="blur-chip">
                {isBlurred ? copy.hidden : copy.hide}
              </span>
            </div>
          </div>

          <div className="blur-meta-row">
            <span className="quiet small">
              {fake.name ? `${copy.selected} ${fake.name}` : copy.selected}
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
          {locale === 'en' ? '←' : '→'} {copy.back}
        </button>
        <button type="button" className="btn-primary" disabled={!fake} onClick={onNext}>
          {copy.next} {locale === 'en' ? '→' : '←'}
        </button>
      </div>

      {showAccessModal && (
        <LocalAccessModal
          locale={locale}
          isMale={isMale}
          modeLabel={en ? 'image file' : ar ? 'ملف صورة' : 'קובץ תמונה'}
          onCancel={handleCancelAccess}
          onConfirm={handleConfirmAccess}
        />
      )}
    </section>
  );
}
