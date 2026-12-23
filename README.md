# HerProof

HerProof is a web app in Hebrew, English, and Arabic. It lets a user compare an image that was shared with possible original images selected from their device. It presents similar candidates, helps compare them and mark areas that appear different, and suggests possible next steps.

HerProof provides an initial visual check and guidance only. It does not identify who created or shared an image, prove who edited it, or provide legal, professional, or forensic evidence or advice.

## Using the app

1. Choose a language and a form of address. Hebrew and Arabic use right-to-left layout; English uses left-to-right layout.
2. Choose the image that was shared. Its preview is blurred by default.
3. Choose one possible original image, multiple images, a folder, or a ZIP file containing images. A local search ranks possible images and shows up to five candidates.
4. Select a candidate and compare it with the shared image. Review the marked areas and download a comparison report as a PDF.
5. Open the next steps for options such as saving a record, talking to someone you trust, reporting content on a platform, contacting support, and tools that may help limit image sharing. The downloadable guide is available in all three languages.

The chat can answer questions about using the app and provide general support. Links and phone numbers in the next steps open external services. HerProof does not submit reports for you or guarantee that content will be removed.

The app also has an accessibility panel with display options, text enlargement, heading and link highlighting, and a text magnifier.

## Privacy and safety

- Image files stay in the browser. Image loading, search, alignment, comparison, marking, and report creation happen locally; images are not sent to the HerProof server.
- Image search uses a local ONNX model in the browser. Image comparison uses OpenCV.js and a local fallback method.
- The chat receives text only. Messages are sent through the site server to OpenAI to generate a reply; images and files are not sent to chat. OpenAI requests use `store: false`.
- Chat history stays in the page while it is open. Refreshing the page or clearing the chat removes it from the view.
- The selected language is saved in `localStorage`; the current workflow step is saved for the browser session.
- Do not use intimate or identifying images for development, demos, support, or testing. Use ordinary, non-sensitive images such as landscapes, objects, or other non-sensitive photos.

## Technology

- **Frontend:** React 19, Vite 6, JavaScript, and JSX.
- **Image search:** ONNX Runtime Web, the `client/public/model/feat_q.onnx` model, and a Web Worker.
- **Comparison and alignment:** OpenCV.js, the `client/public/compare-core.js` engine, and a Web Worker.
- **User files:** JSZip for extracting images from ZIP files and creating evidence ZIP files.
- **PDFs:** static guide PDFs by language and a comparison report generated in the browser.
- **Local server:** Node.js and Express.
- **Chat in deployment:** the Vercel function in `client/api/chat.js`. The current project has no database or user accounts.

## Project structure

```text
HerProof/
├── client/
│   ├── api/chat.js                 # Chat function for Vercel deployment
│   ├── public/
│   │   ├── model/feat_q.onnx       # Local image search model
│   │   ├── opencv.js               # OpenCV.js
│   │   └── compare-core.js         # Alignment, comparison, assessment, and proof image
│   ├── src/
│   │   ├── App.jsx                 # App state, workflow, and image selection
│   │   ├── App.css                 # Styling and RTL/LTR layout
│   │   ├── components/             # Workflow, results, chat, and accessibility UI
│   │   ├── lib/i18n.js             # Languages, direction, and UI strings
│   │   ├── lib/findOriginal.js     # Candidate search orchestration
│   │   ├── lib/compare.js          # Interface to the comparison engine
│   │   ├── lib/evidence.js         # Evidence ZIP creation
│   │   └── assets/                 # Logos and guide PDFs
│   └── vite.config.js              # Dev server and local API proxy
└── server/
    ├── index.js                   # Local Express server
    └── routes/
        ├── chat.js                # Local chat API
        └── explain.js             # Explanation based on comparison percentages
```

## Guide PDFs

Stage 4 imports the language-specific files from `client/src/assets/`:

| Language | App asset | Downloaded filename |
| --- | --- | --- |
| Hebrew | `HerProof-guide-he.pdf` | `HerProof-הנחיות.pdf` |
| English | `HerProof-guide-en.pdf` | `HerProof-guide-en.pdf` |
| Arabic | `HerProof-guide-ar.pdf` | `HerProof-guide-ar.pdf` |

`output/pdf/` keeps the selected guide PDFs and the Hebrew reference PDF and preview image. When a guide changes, update the matching app asset and the copy in `output/pdf/` so they stay in sync.

## Prerequisites

- Node.js 20 or later.
- pnpm.
- An OpenAI API key is required for full chat replies. Local image processing does not require an API key.

## Install and run locally

Copy `server/.env.example` to `server/.env` and set the OpenAI API key there. Do not put the key in a variable prefixed with `VITE_`, in source code, or in Git.

```dotenv
OPENAI_API_KEY=your_openai_api_key
PORT=5000
```

In the first terminal, start the API server:

```bash
cd server
pnpm install
pnpm run dev
```

The Express server listens on `http://localhost:5000` by default.

In a second terminal, start the website:

```bash
cd client
pnpm install
pnpm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` requests to the local server on port 5000. Images, the model, and PDFs are served through Vite; do not open `index.html` directly as a file.

## Build and preview locally

```bash
cd client
pnpm run build
pnpm run preview
```

The `build` command creates the production site in `client/dist`. The current `package.json` files do not define an automated test command; app behavior is checked manually in a browser.

## API

The local server exposes these endpoints:

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Checks server availability and returns `{ "ok": true }`. |
| `POST /api/chat` | Accepts text messages, gender, and language, then sends the request to OpenAI. The request is limited to 20 messages and 2,000 characters per message. |
| `POST /api/explain` | Accepts `samePercent` and `changedPercent` and returns a fixed explanation. This endpoint exists on the server but is not currently connected to the UI. |

For a Vercel deployment, `client/api/chat.js` provides the chat endpoint. Set `OPENAI_API_KEY` in the Vercel project environment. During local development, the Express server reads the same variable from `server/.env`.

## Known limitations

- A similar candidate is not necessarily the original image. Search and comparison results are visual indicators and should be reviewed carefully.
- Matching depends on image quality, cropping, compression, and differences between versions. The fallback alignment may be less accurate than OpenCV alignment.
- The search model and local libraries load in the browser. The first run may take longer while they initialize.
- The guide provides general information. External sites may show some content in another language depending on the service and its available translations.

## Contributing

- For UI changes, update strings in all supported languages in `client/src/lib/i18n.js`. Check RTL in Hebrew and Arabic and LTR in English.
- For chat changes, update both `server/routes/chat.js` and `client/api/chat.js` so local development and Vercel deployment behave consistently.
- For comparison workflow changes, check one image, multiple images, a folder, and a ZIP file, along with proof image and report generation.
- Do not add API keys, sensitive images, or personal information to Git.
