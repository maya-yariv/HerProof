export default function WelcomeModal({ onClose }) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      onClick={onClose}
    >
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-header-spacer" aria-hidden="true" />
          <h2 id="welcome-title">ברוכה הבאה ל-HerProof</h2>
          <button
            type="button"
            className="modal-close-x"
            onClick={onClose}
            aria-label="סגירת חלון פתיחה"
          >
            ✕
          </button>
        </div>

        <p className="quiet">
          אנחנו כאן כדי לעזור לך לבדוק בפרטיות מלאה אם תמונה נערכה מתמונה מקורית שלך, להפיק הוכחה מסודרת, ולדעת בדיוק למי ואיך אפשר לפנות.
        </p>

        <div className="welcome-highlight-box">
          <ul className="welcome-list">
            <li>
              <strong>פרטיות מוחלטת:</strong> שום תמונה לא עולה לענן או לשרת — הכול קורה אצלך בדפדפן.
            </li>
            <li>
              <strong>הגנה רגשית:</strong> תמונות רגישות עולות מטושטשות כברירת מחדל.
            </li>
            <li>
              <strong>יציאה מהירה:</strong> כפתור "מעבר מהיר לגוגל" זמין למעלה בכל רגע.
            </li>
          </ul>
        </div>

        <div className="modal-actions-center">
          <button type="button" className="btn-primary" onClick={onClose}>
            הבנתי, נתחיל
          </button>
        </div>
      </div>
    </div>
  );
}