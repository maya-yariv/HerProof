export default function StepZeroGender({ theme, onSelectTheme, onContinue }) {
  const isMale = theme === 'male';

  const handleSkip = () => {
    onSelectTheme('female');
    onContinue();
  };

  return (
    <section className="step-zero-wrapper">
      <div className="step-zero-hero">
        <h1>
          {isMale ? 'אתה לא לבד' : 'את לא לבד'}{' '}
          <span className="soft-heart" aria-hidden="true">🩷</span>
        </h1>
        <p className="step-zero-lead">
          {isMale
            ? 'אם מישהו ערך תמונה שלך והפיץ אותה בלי הסכמתך — אנחנו כאן איתך. נבדוק יחד את התמונה מול המקור ישירות בדפדפן שלך, בלי להעלות שום קובץ לשרת חיצוני, ונכין לך צעדים ברורים להסרה ולתמיכה.'
            : 'אם מישהו ערך תמונה שלך והפיץ אותה בלי הסכמתך — אנחנו כאן איתך. נבדוק יחד את התמונה מול המקור ישירות בדפדפן שלך, בלי להעלות שום קובץ לשרת חיצוני, ונכין לך צעדים ברורים להסרה ולתמיכה.'}
        </p>
      </div>

      <div className="step-zero-box">
        <h2 className="step-zero-box-title">
          איך נוח לך שנדבר?{' '}
          <span className="step-zero-optional">(אפשר גם לדלג)</span>
        </h2>

        <div className="step-zero-pills">
          <button
            type="button"
            className={`pill-choice ${theme === 'female' ? 'selected' : ''}`}
            onClick={() => onSelectTheme('female')}
          >
            נקבה
          </button>

          <button
            type="button"
            className={`pill-choice ${theme === 'male' ? 'selected' : ''}`}
            onClick={() => onSelectTheme('male')}
          >
            זכר
          </button>
        </div>

        <div className="step-zero-skip-wrap">
          <button type="button" className="link-skip" onClick={handleSkip}>
            דילוג והמשך
          </button>
        </div>
      </div>

      <div className="step-zero-next-row">
        <button type="button" className="btn-primary" onClick={onContinue}>
          המשך לשלב הבא ←
        </button>
      </div>

      <div className="highlight-cards-grid" aria-label="עקרונות הליווי שלנו">
        <div className="highlight-mini-card">
          <div className="highlight-mini-title">100% עיבוד מקומי</div>
          <p className="highlight-mini-text">
            התמונות נשארות בזיכרון המכשיר שלך בלבד ולא נשמרות בשום ענן או שרת.
          </p>
        </div>

       <div className="highlight-mini-card">
          <div className="highlight-mini-title">הגנה רגשית מיידית</div>
          <p className="highlight-mini-text">
            {isMale
              ? 'כל תמונה רגישה עולה מטושטשת כברירת מחדל ונחשפת רק אם תבחר בכך.'
              : 'כל תמונה רגישה עולה מטושטשת כברירת מחדל ונחשפת רק אם תבחרי בכך.'}
          </p>
        </div>

        <div className="highlight-mini-card">
          <div className="highlight-mini-title">
            {isMale ? 'אתה לא לבד' : 'את לא לבד'}
          </div>
          <p className="highlight-mini-text">
            {isMale
              ? 'בסיום תקבל דוח מסודר, נוסח מוכן להסרה וחיבור ישיר לגורמי סיוע.'
              : 'בסיום תקבלי דוח מסודר, נוסח מוכן להסרה וחיבור ישיר לגורמי סיוע.'}
          </p>
        </div>
      </div>
    </section>
  );
}