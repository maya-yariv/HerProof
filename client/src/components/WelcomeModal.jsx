export default function WelcomeModal({ onClose, locale = 'he' }) {
  const copy = locale === 'en' ? {
    title: 'Welcome to HerProof', close: 'Close welcome message', intro: 'We’re here to help you privately compare an image with possible originals, create a clear record of the comparison, and find practical next steps.',
    privacy: 'Privacy first:', privacyText: 'Your images stay in your browser and are not uploaded to a server.', emotional: 'A gentler experience:', emotionalText: 'Sensitive images are blurred by default.', exit: 'Quick exit:', exitText: 'The quick exit to Google button is always available at the top.', start: 'Got it, let’s begin',
  } : locale === 'ar' ? {
    title: 'مرحبًا بك في HerProof', close: 'إغلاق رسالة الترحيب', intro: 'نحن هنا لمساعدتك على مقارنة صورة بصور أصلية محتملة بخصوصية، والاحتفاظ بسجل واضح للمقارنة، ومعرفة الخطوات العملية التالية.',
    privacy: 'الخصوصية أولًا:', privacyText: 'تبقى صورك في متصفحك ولا تُرفع إلى أي خادم.', emotional: 'تجربة أكثر مراعاة:', emotionalText: 'تظهر الصور الحساسة ضبابية تلقائيًا.', exit: 'خروج سريع:', exitText: 'يتوفر زر الخروج السريع إلى Google دائمًا أعلى الصفحة.', start: 'حسنًا، لنبدأ',
  } : {
    title: 'ברוכה הבאה ל-HerProof', close: 'סגירת חלון פתיחה', intro: 'אנחנו כאן כדי לעזור לך לבדוק בפרטיות אם תמונה נערכה מתמונה מקורית שלך, להפיק תיעוד מסודר, ולדעת אילו צעדים אפשר לעשות הלאה.',
    privacy: 'פרטיות לפני הכול:', privacyText: 'התמונות נשארות בדפדפן שלך ולא מועלות לשרת.', emotional: 'חוויה רגישה יותר:', emotionalText: 'תמונות רגישות מוצגות מטושטשות כברירת מחדל.', exit: 'יציאה מהירה:', exitText: 'כפתור היציאה המהירה ל־Google זמין תמיד בראש העמוד.', start: 'הבנתי, נתחיל',
  };
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="welcome-title" onClick={onClose}>
      <div className="modal-box" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-header-spacer" aria-hidden="true" />
          <h2 id="welcome-title">{copy.title}</h2>
          <button type="button" className="modal-close-x" onClick={onClose} aria-label={copy.close}>×</button>
        </div>
        <p className="quiet">{copy.intro}</p>
        <div className="welcome-highlight-box"><ul className="welcome-list">
          <li><strong>{copy.privacy}</strong> {copy.privacyText}</li>
          <li><strong>{copy.emotional}</strong> {copy.emotionalText}</li>
          <li><strong>{copy.exit}</strong> {copy.exitText}</li>
        </ul></div>
        <div className="modal-actions-center"><button type="button" className="btn-primary" onClick={onClose}>{copy.start}</button></div>
      </div>
    </div>
  );
}
