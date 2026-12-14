import { useState } from 'react';

export default function LocalAccessModal({
  isMale = false,
  modeLabel = 'קובץ תמונה',
  onCancel,
  onConfirm,
}) {
  const [rememberForSession, setRememberForSession] = useState(false);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="local-access-title"
      onClick={onCancel}
    >
      <div className="modal-box access-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="access-top-row">
          <span className="access-pill">הרשאה מקומית מוגבלת</span>
          <button
            type="button"
            className="modal-close-x"
            onClick={onCancel}
            aria-label="סגירת חלון אישור גישה"
          >
            ✕
          </button>
        </div>

        <h2 id="local-access-title" className="access-title">
          אישור גישה לבחירת קובץ מקומי
        </h2>

        <p className="quiet access-desc">
          {isMale
            ? `המערכת מבקשת גישה מקומית לבחירת ${modeLabel} מהמכשיר לצורך בדיקה בדפדפן בלבד. התמונה לא נשמרת בשרת.`
            : `המערכת מבקשת גישה מקומית לבחירת ${modeLabel} מהמכשיר לצורך בדיקה בדפדפן בלבד. התמונה לא נשמרת בשרת.`}
        </p>

        <label className="access-session-box">
          <input
            type="checkbox"
            checked={rememberForSession}
            onChange={(e) => setRememberForSession(e.target.checked)}
          />
          <div>
            <div className="access-session-title">אשר תמיד להפעלה הנוכחית</div>
            <div className="access-session-sub">
              (מתאפס אוטומטית ביציאה מהירה, בניקוי מלא או בסגירת הדפדפן)
            </div>
          </div>
        </label>

        <div className="access-actions">
          <button type="button" className="btn-secondary" onClick={onCancel}>
            ביטול
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onConfirm(rememberForSession)}
          >
            אישור ובחירת קובץ
          </button>
        </div>
      </div>
    </div>
  );
}