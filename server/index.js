import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import explainRouter from './routes/explain.js';
import chatRouter from './routes/chat.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '128kb' })); // Allows the maximum text history even when Hebrew uses multiple UTF-8 bytes per character.

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/explain', explainRouter);
app.use('/api/chat', chatRouter);
app.use((error, req, res, next) => {
  if (!req.path.startsWith('/api/') || ![400, 413].includes(error.status)) return next(error);
  const message = error.status === 413
    ? 'הבקשה ארוכה מדי. קצרי את ההודעה ונסי שוב.'
    : 'מבנה הבקשה אינו תקין.';
  return res.status(error.status).json({ error: message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`HerProof server on http://localhost:${PORT}`));
