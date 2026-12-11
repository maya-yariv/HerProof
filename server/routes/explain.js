// POST /api/explain
// Receives only numbers: { samePercent, changedPercent } and returns an explanation in Hebrew.
//
// TODO (Role 4): connect a language model (LLM) to write a warm, personal explanation and a formal report.
//   - The API key is stored only in server/.env (LLM_API_KEY=...) and is never pushed to GitHub.
//   - Never send an image to the model, only the numbers.
//   - If there is no key, use the fixed explanation below.

import { Router } from 'express';

const router = Router();

function fallbackText(samePercent, changedPercent) {
  if (changedPercent < 1) return 'לא מצאנו הבדלים משמעותיים בין שתי התמונות.';
  if (samePercent >= 60) {
    return `${samePercent}% מהתמונה שהופצה זהים לתמונה המקורית שלך, ורק אזור אחד שונה. זה אומר שמישהו לקח תמונה אמיתית שלך וערך אותה. זה לא את, וזה לא באשמתך.`;
  }
  return 'יש הרבה הבדלים בין התמונות. ייתכן שזו לא התמונה המקורית, או שהתמונה נחתכה או נערכה בהרבה מקומות.';
}

router.post('/', async (req, res) => {
  const samePercent = Number(req.body?.samePercent);
  const changedPercent = Number(req.body?.changedPercent);
  if (!Number.isFinite(samePercent) || !Number.isFinite(changedPercent)) {
    return res.status(400).json({ error: 'samePercent and changedPercent must be numbers' });
  }
  // The LLM call goes here once there is a key
  res.json({ text: fallbackText(samePercent, changedPercent), source: 'fallback' });
});

export default router;
