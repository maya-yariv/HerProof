export default function HotlineFab({ locale = 'he' }) {
  const label = locale === 'en' ? 'Call hotline 105 for child online safety' : locale === 'ar' ? 'اتصال مباشر بخط 105 لحماية الأطفال واليافعين على الإنترنت' : 'חיוג ישיר למוקד 105 להגנה על ילדים ובני נוער ברשת';
  const shortLabel = locale === 'en' ? 'Hotline 105' : locale === 'ar' ? 'خط 105 للمساعدة' : 'מוקד 105 לעזרה';
  return (
    <a
      href="tel:105"
      className="topbar__btn topbar__btn--hotline"
      dir={locale === 'en' ? 'ltr' : 'rtl'}
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M6.6 3.5 9 3a1.5 1.5 0 0 1 1.7 1.1l.7 2.8a1.5 1.5 0 0 1-.5 1.5l-1.5 1.2a14 14 0 0 0 5 5l1.2-1.5a1.5 1.5 0 0 1 1.5-.5l2.8.7a1.5 1.5 0 0 1 1.1 1.7l-.5 2.4a2 2 0 0 1-2 1.6A15.5 15.5 0 0 1 4.9 5.5a2 2 0 0 1 1.7-2Z" />
      </svg>
      <span className="topbar__btn-label">{shortLabel}</span>
    </a>
  );
}
