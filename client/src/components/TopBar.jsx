import React from 'react';
import logoUrl from '../assets/herproof-logo.png';

export default function TopBar({ onReset, onQuickExit }) {
  return (
    <header className="topbar" dir="rtl">
      <div className="topbar__inner">
        <div className="topbar__brand">
          <img
            src={logoUrl}
            alt="HerProof — האמת שלך. ההוכחה שלך."
            className="topbar__logo"
          />
        </div>

        <nav className="topbar__actions" aria-label="פעולות מהירות">
          <button
            type="button"
            className="topbar__btn topbar__btn--reset"
            onClick={onReset}
          >
            ניקוי והתחלה מחדש
          </button>

          <button
            type="button"
            className="topbar__btn topbar__btn--exit"
            onClick={onQuickExit}
          >
            <span>מעבר מהיר לגוגל</span>
            <span aria-hidden="true">↗</span>
          </button>
        </nav>
      </div>
    </header>
  );
}