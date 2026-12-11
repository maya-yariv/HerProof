import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import explainRouter from './routes/explain.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10kb' })); // Only numbers and text. The server never receives images.

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/explain', explainRouter);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`HerProof server on http://localhost:${PORT}`));
