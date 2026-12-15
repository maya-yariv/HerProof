import { useEffect, useRef, useState } from 'react';
import LocalAccessModal from './LocalAccessModal.jsx';

export default function ImageDrop({
  title,
  subtitle,
  multiple = false,
  directory = false,
  maxFiles = 5,
  preview,
  isBlurred = false,
  onToggleBlur,
  onFiles,
  onLimitError,
  theme = 'female',
  sessionApproved = false,
  onApproveSession,
  modeLabel = 'קובץ תמונה',
}) {
  const isMale = theme === 'male';
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);
  const [showAccessModal, setShowAccessModal] = useState(false);
  const [oneTimeApproved, setOneTimeApproved] = useState(false);
  const [pendingFiles, setPendingFiles] = useState(null);

  const hasAccess = sessionApproved || oneTimeApproved;

  useEffect(() => {
    if (!inputRef.current || !directory) return;
    inputRef.current.setAttribute('webkitdirectory', '');
    inputRef.current.setAttribute('directory', '');
  }, [directory]);

  

  const processSelectedFiles = (list) => {
    const images = Array.from(list || []).filter((f) => f.type?.startsWith('image/'));
    if (!images.length) return;

    if (multiple && !directory && images.length > maxFiles) {
      onLimitError?.(`אפשר לבחור עד ${maxFiles} תמונות דומות בכל פעם (או לבחור תיקייה שלמה).`);
      return;
    }

    onLimitError?.('');
    onFiles(images);
  };

  const triggerFileDialog = () => {
    if (!inputRef.current) return;
    inputRef.current.value = '';
    inputRef.current.click();
  };

  const handleInputClick = (e) => {
    if (hasAccess) return;
    e.preventDefault();
    setPendingFiles(null);
    setShowAccessModal(true);
  };

  const handleConfirmAccess = (rememberForSession) => {
    if (rememberForSession) {
      onApproveSession?.();
    } else {
      setOneTimeApproved(true);
    }

    const filesToProcess = pendingFiles;
    setPendingFiles(null);
    setShowAccessModal(false);

    if (filesToProcess && filesToProcess.length > 0) {
      processSelectedFiles(filesToProcess);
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
    const files = e.target.files;
    if (files?.length) {
      processSelectedFiles(files);
    }
    e.target.value = '';
    if (!sessionApproved) {
      setOneTimeApproved(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setOver(false);
    const files = e.dataTransfer?.files;
    if (!files?.length) return;

    if (hasAccess) {
      processSelectedFiles(files);
      if (!sessionApproved) {
        setOneTimeApproved(false);
      }
    } else {
      setPendingFiles(Array.from(files));
      setShowAccessModal(true);
    }
  };

  return (
    <>
      <div
        className={`drop${over ? ' over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple={multiple || directory}
          onClick={handleInputClick}
          onChange={handleInputChange}
        />

        {preview ? (
          <div
            className={`blur-wrap ${isBlurred ? 'is-blurred' : ''}`}
            style={{ margin: 0, height: 180 }}
            onClick={(e) => {
              if (!onToggleBlur) return;
              e.preventDefault();
              e.stopPropagation();
              onToggleBlur();
            }}
          >
            <img src={preview} alt="" />
            {onToggleBlur && (
              <div className="blur-overlay">
                <span className="blur-chip">
                  {isBlurred
                    ? isMale
                      ? 'התמונה מוסתרת · לחץ לצפייה'
                      : 'התמונה מוסתרת · לחצי לצפייה'
                    : isMale
                    ? 'לחץ להסתרה'
                    : 'לחצי להסתרה'}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="t">{title}</div>
            <div className="s">{subtitle}</div>
          </div>
        )}
      </div>

      {showAccessModal && (
        <LocalAccessModal
          isMale={isMale}
          modeLabel={modeLabel}
          onCancel={handleCancelAccess}
          onConfirm={handleConfirmAccess}
        />
      )}
    </>
  );
}