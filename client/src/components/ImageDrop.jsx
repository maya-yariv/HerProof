import { useEffect, useRef, useState } from 'react';
import LocalAccessModal from './LocalAccessModal.jsx';
import JSZip from 'jszip';

export default function ImageDrop({
  title,
  subtitle,
  multiple = false,
  directory = false,
  maxFiles = 5,
  preview,
  onFiles,
  onLimitError,
  theme = 'female',
  sessionApproved = false,
  onApproveSession,
  modeLabel = directory ? 'תיקיית תמונות' : 'קובץ תמונה'
}) {
  const isMale = theme === 'male';
const fileInputRef = useRef(null);
const dirInputRef = useRef(null);  const [over, setOver] = useState(false);
  const [showAccessModal, setShowAccessModal] = useState(false);
  const [oneTimeApproved, setOneTimeApproved] = useState(false);
  const [pendingFiles, setPendingFiles] = useState(null);
  const [pendingOpenDirectory, setPendingOpenDirectory] = useState(false);

  const hasAccess = sessionApproved || oneTimeApproved;

  const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif', '.bmp'];

const isSupportedImageFile = (file) => {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  const lowerName = (file.name || '').toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
};

const isZipFile = (file) => {
  if (!file) return false;
  const lowerName = (file.name || '').toLowerCase();
  return lowerName.endsWith('.zip') || file.type === 'application/zip' || file.type === 'application/x-zip-compressed';
};

const getMimeByExtension = (fileName) => {
  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  return 'image/*';
};

const extractImagesFromZip = async (zipFile) => {
  const zip = await JSZip.loadAsync(zipFile);
  const extracted = [];

  const entries = Object.values(zip.files || []);
  for (const entry of entries) {
    if (entry.dir) continue;
    const normalizedName = entry.name.replace(/\\/g, '/');
    if (normalizedName.startsWith('__MACOSX/') || normalizedName.split('/').some((part) => part.startsWith('.'))) {
      continue;
    }
    const baseName = normalizedName.split('/').pop() || normalizedName;
    const lowerBase = baseName.toLowerCase();
    if (!IMAGE_EXTENSIONS.some((ext) => lowerBase.endsWith(ext))) continue;

    const blob = await entry.async('blob');
    const file = new File([blob], baseName, {
      type: blob.type || getMimeByExtension(baseName),
    });
    if (isSupportedImageFile(file)) {
      extracted.push(file);
    }
  }

  return extracted;
};

  useEffect(() => {
  if (!dirInputRef.current) return;
  dirInputRef.current.setAttribute('webkitdirectory', '');
  dirInputRef.current.setAttribute('directory', '');
}, []);

  
const processSelectedFiles = async (list) => {
  const allFiles = Array.from(list || []);
  if (!allFiles.length) return;

  if (!multiple) {
      if (allFiles.length > 1) {
        onLimitError?.('אפשר להעלות תמונה אחת בלבד לתמונה המקורית.');
        return;
      }
      const single = allFiles[0];
      if (isZipFile(single) || !isSupportedImageFile(single)) {
        onLimitError?.('ניתן להעלות תמונה אחת בלבד (JPG, JPEG, PNG, WEBP).');
        return;
      }
      onLimitError?.('');
      onFiles([single]);
      return;
    }

  const zipFiles = allFiles.filter(isZipFile);
  const directImages = allFiles.filter((f) => !isZipFile(f) && isSupportedImageFile(f));

  let zipImages = [];
  if (zipFiles.length > 0) {
    try {
      for (const zf of zipFiles) {
        const fromZip = await extractImagesFromZip(zf);
        zipImages = zipImages.concat(fromZip);
      }
    } catch {
      onLimitError?.('לא הצלחנו לפתוח את קובץ ה-ZIP. ודאי שהקובץ תקין ולא פגום.');
      return;
    }
  }

  const images = [...directImages, ...zipImages];
  if (!images.length) {
    onLimitError?.('קובץ אינו נתמך. ניתן להעלות קבצי תמונה או קובץ ZIP עם תמונות (JPG, JPEG, PNG, WEBP).');
    return;
  }

  onLimitError?.('');
  onFiles(images);
};

useEffect(() => {
    if (fileInputRef.current) {
      fileInputRef.current.removeAttribute('webkitdirectory');
      fileInputRef.current.removeAttribute('directory');
    }
    if (!dirInputRef.current) return;
    dirInputRef.current.setAttribute('webkitdirectory', '');
    dirInputRef.current.setAttribute('directory', '');
  }, []);

  const triggerFileDialog = (forceDirectory = false) => {
    const openDir = Boolean(forceDirectory);
    const targetInput = openDir ? dirInputRef.current : fileInputRef.current;
    if (!targetInput) return;
    targetInput.value = '';
    targetInput.click();
  };

  const handleInputClick = (e) => {
    if (hasAccess) return;
    e.preventDefault();
    setPendingFiles(null);
    setShowAccessModal(true);
    setPendingOpenDirectory(false);
  };

 const handleConfirmAccess = (rememberForSession) => {
  const filesToProcess = pendingFiles;
  const shouldOpenDir = pendingOpenDirectory;
  setPendingFiles(null);
  setPendingOpenDirectory(false);
  setShowAccessModal(false);

  if (rememberForSession) {
    onApproveSession?.(rememberForSession);
  } else {
    setOneTimeApproved(true);
  }

  if (filesToProcess && filesToProcess.length > 0) {
    processSelectedFiles(filesToProcess);
    if (!rememberForSession) {
      setOneTimeApproved(false);
    }
    return;
  }

  requestAnimationFrame(() => {
    triggerFileDialog(shouldOpenDir);
  });
};

 const handleCancelAccess = () => {
  setPendingFiles(null);
  setPendingOpenDirectory(false);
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
      setPendingOpenDirectory(false);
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
       ref={fileInputRef}
       type="file"
      accept={multiple ? 'image/*,.zip,application/zip' : 'image/*'}      
      multiple={multiple}
       onClick={handleInputClick}
       onChange={handleInputChange}
     />
    <input
    ref={dirInputRef}
    type="file"
    accept="image/*"
    multiple
    onClick={handleInputClick}
    onChange={handleInputChange}
  />

       {preview ? (
          <>
            <div className="blur-wrap" style={{ margin: 0, height: 180, cursor: 'default' }}>
              <img src={preview} alt="תצוגה מקדימה של התמונה המקורית" />
            </div>

            <div
              style={{
                marginTop: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                position: 'relative',
                zIndex: 2,
              }}
            >
              <button
                type="button"
                className="btn-secondary"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (hasAccess) {
                    triggerFileDialog(false);
                  } else {
                    setPendingFiles(null);
                    setPendingOpenDirectory(false);
                    setShowAccessModal(true);
                  }
                }}
              >
                החלפת תמונה
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <div>
              <div className="t">{title}</div>
              <div className="s">{subtitle}</div>
            </div>

            {multiple && !directory && (
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  position: 'relative',
                  zIndex: 2,
                }}
              >
               <button
                  type="button"
                  className="btn-secondary"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (hasAccess) {
                      triggerFileDialog(true);
                    } else {
                      setPendingFiles(null);
                      setPendingOpenDirectory(true);
                      setShowAccessModal(true);
                    }
                  }}
                >
                  בחירת תיקייה שלמה
                </button>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (hasAccess) {
                      triggerFileDialog(false);
                    } else {
                      setPendingFiles(null);
                      setPendingOpenDirectory(false);
                      setShowAccessModal(true);
                    }
                  }}
                >
                  בחירת קובץ ZIP
                </button>
              </div>
            )}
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