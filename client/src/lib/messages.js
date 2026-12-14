// Explanations shown to the girl after the comparison.
// Written in advance (no AI) and reviewed with a school counselor before the hackathon.
// TODO (role 4): finalize the texts and review them with a counselor.
//
// Rules:
// - Never say "the image is real". Only "we found no differences".
// - 2–3 sentences, calm tone, no technical words.

export const MESSAGES = {
  edited: {
    title: 'רוב התמונה זהה למקור, ורק חלק ממנה שונה',
    body: 'מצאנו את התמונה המקורית שלך. זה אומר שמישהו לקח תמונה אמיתית שלך וערך אותה. זה לא את, וזה לא באשמתך.',
  },
  manyChanges: {
    title: 'יש הרבה הבדלים',
    body: 'ייתכן שהתמונה נחתכה או נערכה בהרבה מקומות. כדאי לנסות תמונה מקורית אחרת מתוך המועמדות.',
  },
  tooDifferent: {
    title: 'התמונות שונות מדי בשביל השוואה',
    body: 'כנראה שזו לא התמונה שממנה נוצר הזיוף. אפשר לבחור תמונה אחרת מתוך המועמדות.',
  },
  noChanges: {
    title: 'לא מצאנו הבדלים משמעותיים',
    body: 'התמונות כמעט זהות. אם את בטוחה שנעשתה עריכה, נסי להעלות את הרגישות.',
  },
};

/** Picks an explanation based on the findEdits result */
export function getMessage(edits) {
  if (edits.changedPercent < 1) return MESSAGES.noChanges;
  if (edits.samePercent >= 60) return MESSAGES.edited;
  if (edits.samePercent >= 35) return MESSAGES.manyChanges;
  return MESSAGES.tooDifferent;
}
