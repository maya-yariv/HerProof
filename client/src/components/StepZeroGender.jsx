export default function StepZeroGender({ locale = 'he', theme, onSelectTheme, onContinue }) {
  const isMale = theme === 'male';
  const copy = locale === 'en' ? {
    body: 'If someone edited an image of you and shared it without your consent, we’re here to help. We’ll compare it with possible originals in your browser, without uploading your files to an external server, and offer practical next steps.',
    prompt: 'Which pronouns should we use for you?', optional: '(Optional)', female: 'She / her', male: 'He / him', skip: 'Skip', continue: 'Continue', principles: 'How we support you', local: 'Private by design', localText: 'Your images stay in your browser and are not uploaded to a server.', gentle: 'A gentler experience', blur: 'Sensitive images are blurred by default and only shown when you choose.', report: 'You’re not alone', reportText: 'You can create a clear comparison report and find support options.',
  } : locale === 'ar' ? {
    body: 'إذا عدّل أحدهم صورة لكِ ونشرها من دون موافقتك، فنحن هنا لمساعدتك. سنقارنها بصور أصلية محتملة في متصفحك، من دون رفع ملفاتك إلى خادم خارجي، ونقترح خطوات عملية تالية.',
    prompt: 'بأي صيغة تفضّلين أن نخاطبك؟', optional: '(اختياري)', female: 'صيغة المؤنث', male: 'صيغة المذكر', skip: 'تخطّي', continue: 'متابعة', principles: 'كيف نساندك', local: 'خصوصيتك أولًا', localText: 'تبقى صورك في متصفحك ولا تُرفع إلى أي خادم.', gentle: 'تجربة أكثر مراعاة', blur: 'تظهر الصور الحساسة ضبابية تلقائيًا، ولا تُعرض إلا إذا اخترتِ ذلك.', report: 'لستِ وحدك', reportText: 'يمكنك إنشاء تقرير واضح عن المقارنة والعثور على خيارات للدعم.',
  } : {
    body: 'אם מישהו ערך תמונה שלך והפיץ אותה בלי הסכמתך — אנחנו כאן איתך. נשווה אותה לתמונות מקור אפשריות ישירות בדפדפן, בלי להעלות קבצים לשרת חיצוני, ונציע צעדים מעשיים להמשך.',
    prompt: 'איך נוח לך שנפנה אליך?', optional: '(אפשר לדלג)', female: 'נקבה', male: 'זכר', skip: 'דילוג והמשך', continue: 'המשך', principles: 'עקרונות הליווי שלנו', local: 'הפרטיות שלך נשמרת במכשיר', localText: 'התמונות נשארות בדפדפן שלך ולא מועלות לשרת.', gentle: 'חוויה רגישה יותר', blur: 'תמונות רגישות מוצגות מטושטשות כברירת מחדל ונחשפות רק לפי בחירתך.', report: 'את לא לבד', reportText: 'אפשר ליצור דוח השוואה מסודר ולמצוא אפשרויות לקבלת תמיכה.',
  };

  const handleSkip = () => {
    onSelectTheme('female');
    onContinue();
  };

  return (
    <section className="step-zero-wrapper">
      <div className="step-zero-hero">
        <h1>
          {locale === 'en' ? 'You’re not alone' : locale === 'ar' ? (isMale ? 'لست وحدك' : 'لستِ وحدك') : (isMale ? 'אתה לא לבד' : 'את לא לבד')}{' '}
          <span className="soft-heart" aria-hidden="true">🩷</span>
        </h1>
        <p className="step-zero-lead">
          {copy.body}
        </p>
      </div>

      <div className="step-zero-box">
        <h2 className="step-zero-box-title">
          {copy.prompt}{' '}
          <span className="step-zero-optional">{copy.optional}</span>
        </h2>

        <div className="step-zero-pills">
          <button
            type="button"
            className={`pill-choice ${theme === 'female' ? 'selected' : ''}`}
            onClick={() => onSelectTheme('female')}
          >
            {copy.female}
          </button>

          <button
            type="button"
            className={`pill-choice ${theme === 'male' ? 'selected' : ''}`}
            onClick={() => onSelectTheme('male')}
          >
            {copy.male}
          </button>
        </div>

        <div className="step-zero-skip-wrap">
          <button type="button" className="link-skip" onClick={handleSkip}>
            {copy.skip}
          </button>
        </div>
      </div>

      <div className="step-zero-next-row">
        <button type="button" className="btn-primary" onClick={onContinue}>
          {copy.continue} {locale === 'en' ? '→' : '←'}
        </button>
      </div>

      <div className="highlight-cards-grid" aria-label={copy.principles}>
        <div className="highlight-mini-card">
          <div className="highlight-mini-title">{copy.local}</div>
          <p className="highlight-mini-text">
            {copy.localText}
          </p>
        </div>

       <div className="highlight-mini-card">
          <div className="highlight-mini-title">{copy.gentle}</div>
          <p className="highlight-mini-text">
            {copy.blur}
          </p>
        </div>

        <div className="highlight-mini-card">
          <div className="highlight-mini-title">
            {locale === 'en' ? 'You’re not alone' : locale === 'ar' ? (isMale ? 'لست وحدك' : 'لستِ وحدك') : (isMale ? 'אתה לא לבד' : 'את לא לבד')}
          </div>
          <p className="highlight-mini-text">
            {copy.reportText}
          </p>
        </div>
      </div>
    </section>
  );
}
