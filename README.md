# HerProof

**HerProof finds the image a fake was made from and shows exactly what was edited, without any image ever leaving the phone.**

A project for QueenB's BeSafe hackathon (23.12.2026).

## How it works
1. The girl uploads the image that was distributed.
2. She selects images from her gallery. An AI model (MobileNetV2) finds the 5 most similar ones.
3. A precise comparison determines which of them is the original and marks the edited regions.
4. She gets a proof image with the edited regions covered, an explanation, and next steps.

**Core principle:** all image processing happens in the browser. The server only receives numbers, never images.

## Running locally
Requires [Node.js](https://nodejs.org) version 20 or later.

```bash
# Terminal 1: the server
cd server
npm install
npm run dev        # http://localhost:5000

# Terminal 2: the website
cd client
npm install
npm run dev        # http://localhost:5173
```

Open http://localhost:5173 in your browser.

## Project structure
```
client/                      The website (React + Vite)
  public/model/feat_q.onnx   The AI model (MobileNetV2, 2.3MB)
  src/App.jsx                Main screen and flow
  src/components/            ImageDrop, Candidates, Result, NextSteps
  src/lib/image.js           Image helpers
  src/lib/compare.js         Alignment, comparison, marking and proof image
  src/lib/findOriginal.js    AI search for the original in the gallery
server/                      Server (Express)
  index.js
  routes/explain.js          Explanation in Hebrew (currently fixed text, later an LLM)
```

## Division of work
Search the code for `TODO (Role X)`: that's where each person's tasks are marked.

| Role | Main files | First tasks |
| --- | --- | --- |
| 1. AI search | `lib/findOriginal.js` | Web Worker, storing vectors in IndexedDB, measuring on the test set, Instagram ZIP |
| 2. Comparison | `lib/compare.js` | **Top priority:** feature-point alignment (OpenCV.js), because a screenshot with different framing doesn't align today. Then SSIM |
| 3. Website | `App.jsx`, `components/`, `App.css` | Design per Figma, screens, testing on phones |
| 4. Server and content | `server/`, `components/NextSteps.jsx` | LLM integration, PDF report, verifying all guidance on the "What to do now" page |

## Known limitations
- **Alignment:** works when the distributed image is the same photo, even if slightly scaled or shifted. A screenshot with substantially different cropping or framing doesn't align yet (a task for Role 2).
- **Compression:** WhatsApp may cause false marks at high sensitivity (SSIM will help).
- **No original:** if the image was generated from scratch, there's nothing to compare against. That's the next stage, not part of the hackathon.

## Rules
- **Never use intimate images**: not in tests, not in the demo, and not in the test set. Only ordinary images, objects, landscapes, or photos of ourselves fully clothed.
- Everyone works on their own branch, and only working code is merged into `main`, through a Pull Request.
- API keys are stored only in `server/.env`, which is never pushed to GitHub. Example: `server/.env.example`.
