import React from 'react';

export default function HotlineFab() {
  return (
    <a
      href="tel:105"
      className="hotline-fab"
      dir="rtl"
      aria-label="חיוג ישיר למוקד 105 להגנה על ילדים ונוער ברשת"
      title="חיוג ישיר למוקד 105"
    >
      <span className="hotline-fab__icon" aria-hidden="true">
        📞
      </span>
      <span className="hotline-fab__label">מוקד 105 לעזרה</span>
    </a>
  );
}