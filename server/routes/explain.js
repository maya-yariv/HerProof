// POST /api/explain
// מקבל אחוזים ומגדר, בלי תמונות, ומחזיר הסבר בעברית.
//
// TODO (תפקיד 4): לחבר מודל שפה (LLM) שיכתוב הסבר חם ואישי ודוח רשמי.
//   - מפתח ה-API נשמר רק בקובץ server/.env (LLM_API_KEY=...) ולא עולה ל-GitHub.
//   - לעולם לא לשלוח למודל תמונה, רק אחוזים ומגדר.
//   - אם אין מפתח, משתמשים בהסבר הקבוע שלמטה.

import { Router } from 'express';

const router = Router();

function fallbackText(samePercent, changedPercent, isMale) {
  if (changedPercent < 1) return 'לא מצאנו הבדלים משמעותיים בין שתי התמונות.';
  if (samePercent >= 60) {
    return `${samePercent}% מהתמונה שהופצה זהים לתמונה המקורית שלך, ורק אזור אחד שונה. זה אומר שמישהו לקח תמונה אמיתית שלך וערך אותה. זה לא ${isMale ? 'אתה' : 'את'}, וזה לא באשמתך.`;
  }
  return 'יש הרבה הבדלים בין התמונות. ייתכן שזו לא התמונה המקורית, או שהתמונה נחתכה או נערכה בהרבה מקומות.';
}

router.post('/', async (req, res) => {
  const samePercent = Number(req.body?.samePercent);
  const changedPercent = Number(req.body?.changedPercent);
  const { isMale } = req.body ?? {};
  if (!Number.isFinite(samePercent) || !Number.isFinite(changedPercent) || typeof isMale !== 'boolean') {
    return res.status(400).json({ error: 'samePercent and changedPercent must be numbers, and isMale must be a boolean' });
  }
  // כאן תבוא הקריאה ל-LLM כשיהיה מפתח
  res.json({ text: fallbackText(samePercent, changedPercent, isMale), source: 'fallback' });
});

export default router;
