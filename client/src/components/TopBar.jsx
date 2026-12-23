import { useEffect, useRef, useState } from 'react';
import logoUrl from '../assets/herproof-logo.png';
import darkLogoUrl from '../assets/herproof-logo-dark.png';
import HotlineFab from './HotlineFab.jsx';
import { LANGUAGE_META, SUPPORTED_LANGUAGES, t } from '../lib/i18n.js';

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M20 7v5h-5M4.8 9a7.5 7.5 0 0 1 12.7-2L20 12M4 17v-5h5m10.2 3a7.5 7.5 0 0 1-12.7 2L4 12" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H5.9v5.2A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4v-5.2H5.9a20 20 0 0 0 0 17.8l6.9-5.2Z" />
      <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.9 15.1l6.9 5.2c1.6-4.7 6-8.2 11.2-8.2Z" />
    </svg>
  );
}

export default function TopBar({ locale = 'he', onLanguageChange, onReset, onQuickExit }) {
  const [languageOpen, setLanguageOpen] = useState(false);
  const languageButtonRef = useRef(null);

  useEffect(() => {
    if (!languageOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setLanguageOpen(false);
        languageButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [languageOpen]);

  return (
    <header className="topbar" dir={LANGUAGE_META[locale].dir}>
      <div className="topbar__inner">
        <div className="topbar__main-controls">
          <a className="topbar__brand" href="#top" aria-label="HerProof">
            <img
              src={logoUrl}
              alt="" aria-hidden="true"
              className="topbar__logo topbar__logo--light"
            />
            <img
              src={darkLogoUrl}
              alt=""
              aria-hidden="true"
              className="topbar__logo topbar__logo--dark"
            />
          </a>

          <nav className="topbar__actions" aria-label={t(locale, 'quickActions')}>
            <button
              type="button"
              className="topbar__btn topbar__btn--reset"
              onClick={onReset}
              aria-label={t(locale, 'reset')}
            >
              <ResetIcon />
              <span className="topbar__btn-label">{t(locale, 'reset')}</span>
            </button>

            <button
              type="button"
              className="topbar__btn topbar__btn--exit"
              onClick={onQuickExit}
              aria-label={t(locale, 'quickExit')}
            >
              <GoogleIcon />
              <span className="topbar__btn-label">{t(locale, 'quickExit')}</span>
            </button>
          </nav>
        </div>

        <div className="topbar__utility">
          <div className="language-picker" dir="ltr">
            <button
              ref={languageButtonRef}
              type="button"
              className="topbar__btn topbar__btn--language"
              aria-expanded={languageOpen}
              aria-controls="language-options"
              onClick={() => {
                setLanguageOpen((open) => !open);
              }}
            >
              <GlobeIcon />
              <span>{LANGUAGE_META[locale].label}</span>
            </button>
            {languageOpen && (
              <div className="language-picker__menu" id="language-options" role="group" aria-label={t(locale, 'language')}>
                {SUPPORTED_LANGUAGES.map((code) => (
                  <button key={code} type="button" aria-current={locale === code ? 'true' : undefined} onClick={() => { onLanguageChange?.(code); setLanguageOpen(false); }}>
                    {LANGUAGE_META[code].label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <HotlineFab locale={locale} />
        </div>
      </div>
    </header>
  );
}
