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

const TRANSLATIONS = {
  en: {
    edited: ['Most of this image matches the original, with only part of it changed.', 'We found your original image. This means someone took your image and edited it. This is not your fault.'],
    manyChanges: ['There are many differences.', 'The image may have been cropped or edited in several places. This is not your fault.'],
    heavilyEdited: ['We found the original, and much of the image was changed.', 'We found your original image. Most of the shared image is different, which means someone edited it extensively. This is not your fault.'],
    notFound: ['We did not find the original among the images you selected.', 'The original may not be among these images. This does not mean the shared image was not edited. You can try again and choose more images from your gallery.'],
    noChanges: ['We did not find significant differences.', 'The shared image looks very similar to yours, and we did not find significant edits. Someone may have shared your image without permission. Very small edits may not be detected.'],
  },
  ar: {
    edited: ['يتطابق معظم هذه الصورة مع الأصل، وقد عُدّل جزء منها فقط.', 'وجدنا صورتك الأصلية. هذا يعني أن أحدهم أخذ صورتك وعدّلها. هذا ليس خطأك.'],
    manyChanges: ['هناك اختلافات كثيرة.', 'ربما قُصّت الصورة أو عُدّلت في مواضع متعددة. هذا ليس خطأك.'],
    heavilyEdited: ['وجدنا الصورة الأصلية، وقد عُدّل جزء كبير من الصورة.', 'وجدنا صورتك الأصلية. يختلف معظم ما تم تداوله عنها، ما يعني أن أحدهم عدّلها كثيرًا. هذا ليس خطأك.'],
    notFound: ['لم نعثر على الصورة الأصلية بين الصور التي اخترتها.', 'قد لا تكون الصورة الأصلية ضمن هذه الصور. هذا لا يعني أن الصورة المتداولة لم تُعدّل. يمكنك المحاولة مجددًا واختيار صور أكثر من المعرض.'],
    noChanges: ['لم نعثر على اختلافات ملحوظة.', 'تبدو الصورة المتداولة شديدة الشبه بصورتك، ولم نعثر على تعديلات ملحوظة. ربما شارك أحدهم صورتك دون إذنك. قد لا نكتشف التعديلات الصغيرة جدًا.'],
  },
};

export function getMessage(assessment, locale = 'he') {
  let key;
  if (!assessment || !assessment.isSource) key = 'notFound';
  else {
  const changedPercent = Number(assessment.changedPercent);
  const samePercent = Number(assessment.samePercent);
    if (Number.isFinite(changedPercent) && changedPercent < 1) key = 'noChanges';
    else if (Number.isFinite(samePercent) && samePercent >= 60) key = 'edited';
    else if (Number.isFinite(samePercent) && samePercent >= 35) key = 'manyChanges';
    else key = 'heavilyEdited';
  }
  if (locale === 'he') return MESSAGES[key];
  const [title, body] = TRANSLATIONS[locale][key];
  return { title, body };
}
