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

/** Picks an explanation based on the assessMatch result */
export function getMessage(assessment) {
  if (!assessment.isSource) return MESSAGES.notFound;
  if (assessment.changedPercent < 1) return MESSAGES.noChanges;
  if (assessment.samePercent >= 60) return MESSAGES.edited;
  if (assessment.samePercent >= 35) return MESSAGES.manyChanges;
  return MESSAGES.heavilyEdited;
}
