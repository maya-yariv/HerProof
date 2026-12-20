// Explanations shown to the girl after the comparison.
// Written in advance (no AI) and reviewed with a school counselor before the hackathon.
// TODO (role 4): finalize the texts and review them with a counselor.
//
// Rules:
// - Never say "the image is real". Only "we found no differences".
// - 2–3 sentences, calm tone, no technical words.

export const MESSAGES = {
  identical: {
    title: 'התמונה שהופצה זהה לחלוטין למקור',
    body: 'מצאנו התאמה מלאה לתמונה המקורית שלך ללא הבדלים שזוהו. ייתכן שמישהו שיתף תמונה שלך בלי רשות, וזה לא באשמתך.',
  },
  edited: {
    title: 'רוב התמונה זהה למקור, ורק חלק ממנה שונה',
    body: 'מצאנו את התמונה המקורית שלך. זה אומר שמישהו לקח תמונה שלך וערך אותה. זה לא את, וזה לא באשמתך.',
  },
  manyChanges: {
    title: 'יש הרבה הבדלים',
    body: 'ייתכן שהתמונה נחתכה או נערכה בהרבה מקומות. זה לא את, וזה לא באשמתך.',
  },
  heavilyEdited: {
    title: 'מצאנו את המקור, ורוב התמונה נערך',
    body: 'מצאנו את התמונה המקורית שלך. רוב התמונה שהופצה שונה ממנה, כלומר מישהו ערך אותה הרבה. זה לא את, וזה לא באשמתך.',
  },
  notFound: {
    title: 'לא מצאנו את המקור בין התמונות שבחרת',
    body: 'ייתכן שהתמונה המקורית לא נמצאת בין התמונות האלה. זה לא אומר שהתמונה שהופצה לא נערכה. אפשר לנסות שוב ולבחור יותר תמונות מהגלריה.',
  },
  noChanges: {
    title: 'לא מצאנו הבדלים משמעותיים',
    body: 'התמונה שהופצה כמעט זהה לתמונה שלך, ולא מצאנו בה עריכה משמעותית. ייתכן שמישהו שיתף תמונה שלך בלי רשות, וזה לא באשמתך. עריכה קטנה מאוד עלולה לא להתגלות.',
  },
};

export function getMessage(assessment) {
  if (!assessment || !assessment.isSource) return MESSAGES.notFound;
  const changedPercent = Number(assessment.changedPercent);
  const samePercent = Number(assessment.samePercent);
  if (Number.isFinite(samePercent) && samePercent >= 100) return MESSAGES.identical;
  if (Number.isFinite(changedPercent) && changedPercent < 1) return MESSAGES.noChanges;
  if (Number.isFinite(samePercent) && samePercent >= 60) return MESSAGES.edited;
  if (Number.isFinite(samePercent) && samePercent >= 35) return MESSAGES.manyChanges;
  return MESSAGES.heavilyEdited;
}
