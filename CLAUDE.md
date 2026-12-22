# HerProof

A tool for teenage girls whose fake image was spread (for example, an AI-generated nude made from a regular photo of them).
It finds, in the girl's own gallery, the original photo the fake was made from, and shows exactly what was edited.
QueenB BeSafe hackathon, 23.12.2026. Team of 4. The whole site is in Hebrew (RTL).

## The rule that must never break
**No image, and no data derived from an image (vectors, pixels), ever leaves the device.**
All processing runs in the browser. Do not add `fetch`, forms, libraries or external services that send such data.
If a task seems to require sending such data, stop and ask.

## How it works
1. The girl picks the image that was spread, then many photos from her gallery.
2. `lib/findOriginal.js`: a MobileNetV2 model (ONNX, runs in the browser) finds the 5 most similar photos.
3. `lib/compare.js`: smart alignment with OpenCV.js (ORB + RANSAC), with a fallback alignment if it fails. Then an 8x8 block comparison and noise filtering.
4. The candidate with the highest identity percentage is the "likely original". The girl can pick a different one.
5. A proof image with the edited areas covered, and an explanation from `lib/messages.js`.

## Decisions already made
- **No LLM for image results.** Explanations for the girl are pre-written in `lib/messages.js`. Never write "the image is real", only "no differences were found".
- **Chat uses OpenAI** through `/api/chat`: text only, never images or image-derived data; requests set `store: false`. `client/api/chat.js` (Vercel Function) is the deployed version; it needs `OPENAI_API_KEY` in Vercel and only accepts requests from the production site and its own preview URLs.
- **The Express server (`server/`)** is only a local copy of the chat route. `client/api/chat.js` is what's deployed, so change both together. Still waiting for the organizers on whether to keep `server/` or delete it.
- **Web only** (no native app). PWA if there is time.
- **Hebrew only.** In the UI say "בחרי תמונה" (choose), not "העלי" (upload).
- **Opening screen:** one screen ("את לא לבד"), one button, and a small link for a friend who received someone else's image.

## Contracts between files (do not change without telling the team)
- `compare(original, fake)` returns a comparison object.
- `findEdits(L, sensitivity)` returns `{ mask, samePercent, changedPercent }`.
- `searchGallery(fake, files, onProgress)` returns `{ candidates, best, scanned, seconds }`.
- `getMessage(edits)` returns `{ title, body }`.

## File ownership
| Files | Role |
| --- | --- |
| `lib/findOriginal.js`, `workers/` | AI search |
| `lib/compare.js`, `lib/loadOpenCV.js` | Comparison |
| `App.jsx`, `components/`, `App.css`, `index.html` | Site and design |
| `lib/messages.js`, `components/NextSteps.jsx` | Content |

## Running
```
cd client
npm install
npm run dev     # http://localhost:5173
npx vite build  # check that everything builds
```

## Testing
- No automated tests yet. After a change, `npx vite build` must pass, and test one image pair by hand.
- **Never use intimate images**, not in tests and not in the demo.

## Working
- Every task on its own branch. Changes reach `main` only through a Pull Request.
- Small, focused changes. Do not touch files unrelated to the task.
- Code comments are written in English. User-facing text stays in Hebrew.
- `client/public/opencv.js` (11MB) and `client/public/model/` are third-party files: do not read or edit them.