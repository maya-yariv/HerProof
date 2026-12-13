# HerProof Web Flow — Detailed Discussion and Decision Record

## Purpose and status of this document

This document is a detailed, shareable record of the HerProof web-flow discussion. It is intended to help the project team understand what was requested, what has been agreed, why important technical constraints exist, and what remains undecided.

It is a planning document, not a specification of code that is already implemented. The proposed flow has not been built or tested. No application code was changed while preparing this record.

The words **Agreed**, **Current constraint**, **Proposal**, and **Open** are used to distinguish decisions from ideas that still need confirmation.

---

## 1. Product vision and experience

HerProof is intended to help a person who has encountered a manipulated or fake image:

- identify a likely original image from images they choose from their own gallery;
- compare the original with the circulated image;
- see which regions the current algorithm detected as changed;
- receive supportive next steps regardless of whether a source image was found.

The experience should feel private, understandable, personal, and supportive. It should not imply that an algorithm can make a legal determination or guarantee that an image is admissible evidence.

### One browser flow, not pop-up windows

**Agreed:** The experience consists of successive pages or screens inside the same website and browser tab. When “window,” “dialog,” or “popup” was used in the original discussion, it meant a new screen in the flow, not a separate browser window.

The user should be able to move back and forward, and skip screens where appropriate. The final completion screen must still be reachable if the user skips a step, has no source image, or gets no search results.

### High-level route

```text
Welcome and profile
        ↓
Circulated image and incident details
        ↓
Choose source-image method
        ↓
Who knows about this?
        ↓
 ┌──────────────────────────────────────────────────────────────┐
 │ Upload source manually → visible comparison                 │
 │ Search selected gallery → candidates → choose one → compare │
 │ Skip / no usable source / no results → completion           │
 └──────────────────────────────────────────────────────────────┘
        ↓
Completion: result or no-result state + NextSteps + report
```

The search and candidate steps may be separate screens or states within the same part of the flow. Their precise visual layout is not finalized. The key distinction is that the user should see gallery-search results and choose a candidate before the full comparison result is shown.

---

## 2. Screen-by-screen requirements

### Screen 1 — Welcome, personal details, and support

**Agreed requirements**

- Opening headline: **“Find the image the fake was created from.”**
- Supporting copy should explain that the user uploads the circulated image, selects images from their gallery, and HerProof looks for a likely source and shows detected edits.
- Ask for the user's first name. It is required to continue normally.
- Last name is optional.
- Ask gender using a single-choice control, with these choices:
  - Female
  - Male
  - Prefer not to say
- If “Prefer not to say” is chosen, use feminine Hebrew wording, because the target audience is primarily girls.
- Use the first name to make the support text feel personal. Include the last name only if provided.
- Keep a route to skip the welcome screen, allowing someone who does not want to provide a name to continue.
- The supportive message should convey **“You are not alone; we are here with you.”** The wording should adapt grammatically to the selected gender. The later wording discussed was approximately **“Don’t worry, you’re not alone; we’re here with you.”**

**Still to write/confirm**

- Final Hebrew wording for the headline, supporting copy, validation, and personalized message.
- Whether a skipped welcome screen should also skip gender selection and default to feminine wording, or ask gender separately. The agreed fallback for “prefer not to say” is feminine; the skip-without-profile fallback needs to be specified.

### Screen 2 — Circulated image and incident information

**Agreed requirements**

- Reuse the existing image-selection experience: a visible drop area where the user can click to choose a file or drag a file onto it.
- The image is the one that was circulated.
- Add a text field headed **“Incident description”** for an optional account of what happened.
- Add an optional multi-select question asking where the image was discovered.
- Suggested platform options discussed: WhatsApp, Telegram, TikTok, Instagram, Facebook, and Other.
- If “Other” is selected, let the user provide a description and preserve it in any summary/report where platform details are included.

**Privacy**

- Choosing a file should make it available to browser-side processing. The app must not upload that image to the HerProof server.
- Do not use intimate images in tests, demos, or sample data. Use ordinary, non-sensitive images.

### Screen 3 — Source-image method

**Agreed requirements**

Offer these choices:

1. **“I have the original”** — choose one source image from the device.
2. **“Search my gallery”** — choose multiple images for local search.
3. **Skip** — continue without selecting a source.

**Explicitly out of current scope**

- Do not add social-network search in this version.
- Do not add Instagram/Facebook/TikTok log-in or permission requests.
- Social-network search was discussed as a possible future idea, not an approved first-version feature.

### Screen 4 — Who knows about this?

Ask **“Who knows about this right now?”** Choices:

- Only me
- Friends
- Parents
- Partner
- Staff member
- Other

**Agreed selection behavior**

- This is a multi-select question.
- “Only me” is exclusive: it cannot be selected at the same time as any other option.
- The “Other” support-circle option may need a text field; the exact reporting behavior for that text has not been finalized.

The user wanted a supportive heading similar to **“Don’t go through this alone.”**

### Gallery-search screen/state

When gallery search is selected:

- Show a search/loading state so it is clear the site is working.
- Show progress while scanning images.
- If results exist, show up to five candidate images.
- Let the user select the candidate that seems most likely to be the source.
- Provide a choice equivalent to **“None of these images is the right one.”**
- In the product discussion, “search again” means that none of the candidates matched the circulated image, so the user needs to search again with another or expanded set of images. It must not be presented as though the current candidates already produced a confirmed source.
- Provide a skip route to completion when the user has no suitable source or does not want to continue.
- Handle an empty results list explicitly; never access or display an undefined “best” image.

**Important accuracy requirement**

The search phase already performs internal comparisons as part of ranking. The interface should explain that accurately. It is not correct to say that no comparisons happen until the later visible comparison screen.

### Candidate choice

The existing project already has a `Candidates` component displaying candidate images. The future flow should adapt or reuse this component rather than duplicate it unnecessarily.

Expected behavior:

- Show the available candidates, up to five.
- Make the selected candidate clear.
- Do not automatically treat a candidate as user-confirmed merely because the search algorithm considers it “best.”
- Let the user explicitly choose one, choose none, search again with other images, or skip.
- The exact wording and screen boundary between “search progress” and “candidate choice” remain implementation/design decisions.

### Visible comparison screen

The user clarified that the prominent, user-facing comparison should happen on the later comparison screen (referred to in the conversation as screen 7), after a source is chosen.

Show:

- a clear “working/comparing” state;
- the source image and circulated image after comparison;
- marked or covered changed regions using the project's existing comparison visualization;
- a result explanation that accurately reflects the algorithm output.

Do not claim to show progress through individual internal comparison functions unless those functions actually provide progress updates. The current comparison call is synchronous, so the browser may not repaint a changing progress message while the function is executing.

### Completion screen

The completion screen is required for every route, including:

- a comparison was performed and results are available;
- no source image was found;
- the user skipped source search;
- no image was uploaded;
- the gallery search returned no candidates;
- the user said none of the candidates was appropriate.

The completion page must clearly distinguish these cases. A no-source state is not a comparison result, and must not say or imply that an image comparison occurred.

Every completion state must include the existing next-step guidance.

---

## 3. Support, privacy, and legal language

### Persistent support and privacy text

The user wants the following kinds of messages to remain visible throughout the screens, either near the top or bottom:

- Support message: **“You are not alone; we are here with you.”** Personalized by first name when available and adapted to gender.
- Privacy message: **“Everything runs on your device. No image is sent anywhere.”**
- A disclaimer that HerProof's output is not legal advice, expert opinion, or a legal determination, and that it does not guarantee admissibility as evidence.

The exact final Hebrew disclaimer wording has not been recorded as a finalized sentence. The approved meaning is the important part: results are for illustration/support, are not expert or legal conclusions, and are not guaranteed to be admissible evidence.

### Important privacy wording nuance

The product promise is specifically that **images are not sent to the server** and image analysis happens in the browser. It should not accidentally be expanded to a claim that the website makes no network requests at all:

- The current client loads a model asset from the site.
- The current HTML loads Heebo from Google Fonts.
- The client currently calls `/api/explain` with percentages, although it does not send images in that request.

The proposal is to remove the explanation request from the new user flow by moving fixed text explanations into a client-side `messages.js` module. That makes the image-analysis flow independent of the explanation endpoint. If external fonts or static assets remain, the copy should still be precise: images stay on the device and are not uploaded.

### Email and the privacy promise

Email was part of the early product idea. The user specified that if an email is sent, it should contain only the source image and the censored/covered image.

However, sending images by email necessarily transmits them through an email provider or mail infrastructure. Therefore an email feature cannot honestly be covered by an unconditional “no image is sent anywhere” promise. Email is **not part of the current first-version scope**. If it is revisited, it needs a separate, clear explanation and explicit user consent. The previously stated email-content restriction (only the source and censored/covered image) should be reconfirmed before implementation.

---

## 4. Result categories and explanation content

The result should distinguish:

1. No source was found or provided — no comparison was performed.
2. A comparison found no meaningful differences.
3. A comparison found substantial identity with localized differences.
4. A comparison found many differences.
5. The images were too different for a meaningful source match.

The current `Result.jsx` has four comparison verdict branches based on `changedPercent` and `samePercent`:

- `changedPercent < 1`: no meaningful differences.
- `samePercent >= 60`: most of the image is identical, with some difference.
- `samePercent >= 35`: many differences.
- Otherwise: images are too different for a clear comparison.

These are current code thresholds, not a scientific or legal confidence scale. Explanatory copy should avoid claiming certainty beyond what the algorithm establishes.

The user previously referred to `messages.js` containing fixed explanations for four comparison states. The proposed approach is to centralize the static text in that client-side module and choose the matching explanation from the comparison values. No final wording for those messages has been approved.

---

## 5. Existing technical architecture and behavior

This section describes the current code as inspected during the discussion, not a proposed implementation that has already been applied.

### Current client structure

- `client/src/main.jsx` mounts the React app and imports the main CSS.
- `client/src/App.jsx` currently renders a single page with:
  - the circulated-image upload;
  - source upload and gallery search;
  - model status and search progress;
  - candidate list;
  - comparison result;
  - `NextSteps`.
- `client/src/components/ImageDrop.jsx` provides click-to-select and drag/drop file input, with optional multiple-file selection and preview.
- `client/src/components/Candidates.jsx` shows candidate images, similarity and identity percentages, and the algorithm's current “likely source” label.
- `client/src/components/Result.jsx` computes and renders the comparison, changed-region overlay, sensitivity control, proof image, and explanation request.
- `client/src/components/NextSteps.jsx` contains the current practical support guidance.
- `client/src/lib/image.js` decodes images and creates canvases/thumbnails.
- `client/src/lib/findOriginal.js` loads the ONNX model, embeds images, ranks gallery images, and selects top candidates for comparison.
- `client/src/lib/compare.js` aligns two images, calculates a block-based difference map, filters small regions, and provides helpers for painting edits and generating a proof image.

### Existing server behavior

- `server/index.js` serves a health route and mounts the `/api/explain` route.
- `server/routes/explain.js` validates two numeric percentages and returns fixed Hebrew text. It currently does not receive images.
- `Result.jsx` currently sends `samePercent` and `changedPercent` to `/api/explain`; that is a network request, but not an image upload.
- The proposed new flow stops using that endpoint for explanations, but does not delete the server files. Keeping unused server code is preferable to deleting it without explicit approval.

---

## 6. Algorithm contracts and why they must be preserved

The user explicitly instructed that the existing search and comparison algorithm logic must not be changed. The intent is to call the existing algorithms from the new UI, not replace or rewrite them.

### `searchGallery(fake, files, onProgress, topK = 5)`

Located in `client/src/lib/findOriginal.js`.

Current behavior:

1. Embeds the circulated image.
2. Decodes and embeds each selected gallery file.
3. Ranks images by embedding similarity.
4. Takes the top candidates (five by default).
5. Calls `compare` and `findEdits` for those candidates to calculate `samePercent`.
6. Chooses `best` based on the candidate with the greatest `samePercent`.
7. Returns candidates and search metadata such as scanned count and duration.
8. Calls `onProgress(done, total)` as files are scanned.

The progress callback reports gallery scanning. It does **not** report progress through the internal top-candidate comparisons.

### `compare(original, fake)`

Located in `client/src/lib/compare.js`.

Current behavior includes image alignment (using OpenCV.js when available, with an existing fallback), calculating image differences, and returning a comparison object. This is synchronous.

### `findEdits(comparison, sensitivity)`

Located in `client/src/lib/compare.js`.

Current behavior returns the edit mask and values such as `samePercent` and `changedPercent`. `Result.jsx` uses these to create the visual result.

### Accepted repeated work

There are two comparison-related moments:

- Search internally compares its top candidates to rank them.
- After the user explicitly chooses a candidate, the visible result screen runs the comparison again to construct the result and visualization.

The user chose to preserve the existing algorithm and contract, accepting this repeated work. Do not silently remove the internal candidate comparison or change the search function's behavior to make the screens appear more separated.

### Synchronous comparison and honest progress

Because `compare` is synchronous, a UI label can be set immediately before calling it and updated after it returns, but it may not visibly animate during the computation. A genuine staged progress display would require additional engineering, such as a Web Worker or algorithm changes, and must be discussed separately. Do not show a sequence of algorithm stages as though each is being reported live when it is not.

The existing `findOriginal.js` already lists future ideas such as a Web Worker, IndexedDB vector caching, alternative embedding models, and searching Instagram export ZIPs. These are future work, not approved for the current flow.

---

## 7. Proposed component/state design

This describes a proposed organization, not code that has been created.

### `App.jsx` as the flow coordinator

The redesigned `App.jsx` would own the current wizard state and pass relevant values and actions to individual screens. Candidate state may include:

- current screen and navigation history;
- profile (first name, optional surname, gender);
- circulated image;
- incident description and selected platforms;
- source mode (manual upload, gallery, skipped);
- chosen source image and gallery files;
- support-circle selections;
- search progress and results;
- selected candidate;
- comparison state and errors.

Keep sensitive values in memory for the active flow unless the user approves a separate persistence feature. Back and skip actions should preserve values already entered, unless the user explicitly restarts or clears them.

### Suggested component boundaries

- Shared wizard shell: common branding, progress/navigation, persistent privacy/disclaimer/support content.
- Welcome/profile component.
- Incident-details component.
- Source-choice component.
- Support-circle component.
- Search-progress/results component.
- Candidate-selection component (reuse/adapt existing `Candidates.jsx`).
- Comparison-progress component.
- Completion component.
- Existing `ImageDrop.jsx`, reused for image selection.
- Existing `NextSteps.jsx`, reused for the final guidance.
- Existing `Result.jsx`, adapted so it displays the calculated result without making a server request for static explanation text.

Use the repository's existing patterns and avoid introducing unnecessary dependencies or abstractions.

### Result display and avoiding duplicate report content

The earlier proposed draft had a risk of rendering `Result` twice in print output. The corrected design must render the comparison result only once in the completion document. A no-comparison completion state should omit `Result` rather than pass fake or missing images to it.

---

## 8. Report and next-step guidance

### Guidance is mandatory for every outcome

The user explicitly corrected the earlier idea of leaving the advice area blank. Keep the existing `NextSteps.jsx` content and show it:

- in the browser completion screen;
- in the report/print output;
- even if no image was uploaded;
- even if the gallery search found no candidates;
- even if no comparison was performed.

The heading discussed for that section is **“So, what can I do now?”** (Hebrew: “אז מה עושים עכשיו?”).

### PDF/download approach

The initial proposal uses the browser's print capability and print-specific CSS. The user can choose “Save as PDF” in the browser print dialog.

This approach:

- avoids adding a PDF dependency in the first version;
- can include the completion content and guidance;
- is not an automatic direct PDF download.

A one-click PDF export is a separate open implementation decision.

### Report contents

Name, incident details, and platform information were discussed as possible report content. The exact final report contents still need confirmation. In particular, decide whether to include:

- first and last name;
- incident description;
- platforms where the image was found;
- selected source image;
- circulated image with changed regions covered;
- comparison percentages/explanation;
- next-step guidance and disclaimer.

If a report is generated without a comparison, it should state that no comparison was performed rather than invent a result.

---

## 9. Visual identity, language, and accessibility

### Logo and references

The user shared two image references for a possible logo and color direction. The concept includes HerProof branding, image cards, and a shield/check motif, with the Hebrew tagline:

**“האמת שלך. ההוכחה שלך.”** — “Your truth. Your proof.”

The image references are design inspiration, not files that have been added to the repository. Do not reference a guessed logo path until an approved asset is supplied and placed in the project.

### Color direction

The suggested direction was:

- female: purple-dominant with green/mint accents;
- male: green-dominant with purple accents;
- prefer not to say: same palette as female.

This was discussed as a design idea, not implemented or finalized. Any palette should maintain a consistent HerProof identity, readable contrast, and clear states; gender selection should not make core controls or status colors ambiguous.

### Font direction

The current site uses Heebo, loaded from Google Fonts in `client/index.html`. Assistant, Rubik, and Noto Sans Hebrew were discussed as readable alternatives. No replacement has been selected.

If the privacy statement is intended to be especially strict, consider whether an externally loaded font is acceptable or whether a local font asset should be used. This is separate from the rule that user images must not be uploaded.

### Accessibility and responsive layout

The new screens should retain keyboard-visible focus, labels for inputs, clear error messages, sufficient contrast, and layouts that work on phones. These are validation expectations; no new accessibility implementation has yet been made.

---

## 10. Repository documentation and team process

### README

Update `README.md` only after implementation, and only to describe behavior that is actually present. Keep shipped functionality separate from ideas that are still planned. Do not claim that a proposed wizard or privacy change is already implemented.

### Deferred ideas document

A separate backlog document (suggested path: `docs/proposed-ideas.md`) can hold ideas excluded from the current scope:

- social-network search or account integration;
- email delivery;
- direct PDF generation;
- PWA behavior;
- Web Worker-based search/comparison;
- cached image embeddings in IndexedDB;
- alternative models or algorithm improvements;
- platform-specific guidance and other future support features.

This backlog is a proposal; it has not been created as part of the application code.

### Collaboration and review

The team guidance discussed is:

- each role/contributor works on their own branch;
- changes reach `main` through a Pull Request;
- another teammate reviews the Pull Request before approval/merge.

Algorithm-contract changes are especially important to discuss with the relevant contributors before merging.

---

## 11. Decisions by status

### Agreed product requirements

- A multi-screen flow in one browser tab, with back/forward and skip behavior.
- Personalized first-name support; surname optional.
- First name required to proceed normally, with a way to skip the welcome screen.
- Single-choice gender selection; “prefer not to say” uses feminine Hebrew.
- Circulated image upload, optional incident description, and optional multi-select discovery platforms.
- Source choices: upload original, search selected gallery, or skip.
- No social-network search in the current version.
- Support-circle options include only me, friends, parents, partner, staff member, and other; “only me” is exclusive.
- Gallery candidates are user-selectable; “none is right” means search again with other images or skip.
- The user-facing full comparison occurs after candidate selection, although the existing search internally compares top candidates.
- A completion screen and the existing next-step guidance appear for every outcome.
- Images must not be uploaded as part of browser-side analysis.
- Existing search/comparison algorithm logic and function contracts must be preserved.
- The report/result must not be represented as legal evidence or a legal determination.
- No intimate images in testing, demos, or sample data.

### Current implementation facts

- The existing app is currently a single-page experience, not the proposed wizard.
- `searchGallery` internally compares top candidates and returns a likely best candidate.
- `compare` is synchronous.
- The search progress callback reports scanning, not the candidate comparisons.
- The current result component sends percentages (not images) to `/api/explain`.
- Current server files can remain even if the new flow stops calling the explanation route.
- Current print proposal opens a print dialog; it is not a direct PDF download.

### Proposals, not yet implemented or finalized

- A shared wizard shell and separate screen components.
- A client-side `messages.js` for fixed comparison explanations.
- A gender-dependent palette.
- Replacing or locally bundling the current font.
- Adding a logo asset.
- Browser print styling for the completion report.
- Creating a deferred-ideas document and updating the README after implementation.

### Explicitly excluded from current scope

- Social-network search and account authorization.
- Emailing the report/images.
- Changing the existing search or comparison algorithm.
- Deleting server files.
- Claiming live internal comparison progress without actual progress support.

---

## 12. Open decisions for the team

Before implementation, the team should agree on:

1. Exact Hebrew strings for all screens, errors, support statements, and disclaimer.
2. What happens to gender and personal wording if the user skips profile entry.
3. Whether “Other” in the support-circle list requires free text.
4. Exact report fields and which images are included in each outcome.
5. Whether print-to-PDF is sufficient or a true one-click PDF download is required.
6. Whether the palette proposal is approved and how to ensure accessible contrast.
7. Whether to retain externally loaded Heebo or bundle a font locally.
8. The approved logo asset and location.
9. How a “new search” lets the user add/select a different set of gallery images.
10. Whether future email is worth revisiting, given that email necessarily transmits image data.
11. Whether a future non-blocking comparison implementation (for example, a Worker) is in scope. It must be handled without changing current algorithm behavior unless separately approved.

---

## 13. Implementation and verification checklist

When the team explicitly approves implementation, verify at least the following:

### Navigation and form state

- Each screen advances, goes back, and skips as intended.
- Going backward does not erase previously entered values.
- Skipping profile works without a name; normal submission enforces the required first name.
- The handling of missing profile/gender follows an agreed default.

### Input and selection behavior

- ImageDrop still supports click and drag/drop, including multiple files for gallery search.
- Platform selections are multi-select and “Other” text is retained.
- Support-circle selections are multi-select, except “Only me” is exclusive.
- Manual source, gallery search, skip, retry with a new set, no candidates, and “none is suitable” paths all work.

### Search and comparison correctness

- `findOriginal.js` and `compare.js` remain unchanged unless the team explicitly approves a separate algorithm task.
- Gallery candidates are not silently treated as user-confirmed.
- The UI accurately explains internal top-candidate comparison during search.
- Search progress is not misrepresented as comparison-stage progress.
- A chosen candidate receives the full visible comparison.
- The comparison result is rendered once, with existing changed-region coverage and proof generation intact.
- No-image/no-source states do not imply that a comparison took place.

### Privacy, report, and content

- No image is sent to the server in the new flow.
- The new result explanation no longer calls `/api/explain`, if that client-side change is approved.
- Server files are not deleted without separate approval.
- Privacy wording accurately distinguishes local image processing from other site network requests.
- The support message and disclaimer appear throughout as agreed.
- `NextSteps` appears on the web completion screen and in print/PDF output for every outcome.
- Report content is accurate and contains no fabricated result.
- Email is absent from the first version unless separately approved with clear consent and privacy disclosure.

### Visual, accessibility, and build

- Logo references point only to an asset that exists.
- Chosen fonts and palettes load correctly and maintain readable contrast.
- The interface works on mobile and supports keyboard focus and accessible labels.
- Run the smallest relevant tests/build first, then broader checks if required.
- Review the branch in a Pull Request and have another teammate approve it before merging to `main`.

---

## 14. Repository state and scope of this record

This document records discussion and proposed direction only. It does not claim that the flow, components, styles, messages, README changes, or backlog have been implemented.

During the prior repository inspection, these pre-existing worktree items were observed and were not changed as part of the discussion:

- `client/package-lock.json` was modified.
- `examples/` was untracked.
- `server/.env.example` was untracked.

The detailed record itself is a standalone Markdown deliverable. No application code was changed for it.

## Addendum: Later flow decision (2026-12-13)

The user later decided to remove gallery search entirely. This supersedes the earlier gallery-search and candidate-selection requirements above. The original-source upload and the visible comparison remain in the product.

The current six screens are:

1. Welcome and profile. Skipping this screen goes to the circulated-image upload, not to incident details.
2. Circulated-image upload. If no image is available or the user skips, finish without a comparison.
3. Incident details, support circle, and platforms. These fields are optional; continuing or skipping proceeds to the original-image upload.
4. Original-image upload only. No gallery search or source-mode choices appear. Continuing requires both the circulated image and the original image.
5. Comparison loading screen.
6. Completion. Show comparison results only when a comparison ran and found a match; always show recommendations.

If the circulated image is missing at the source-upload step, return the user to that required upload instead of silently stopping. The six-step count is intentional after removing gallery scanning and candidate selection; it does not mean the original-image upload or comparison-result view was removed.

## Addendum: Gallery-search flow restored (2026-12-13)

The user subsequently clarified that gallery search should remain available. The previous removal decision is superseded. Stage 4 now offers:

- Upload one known original image manually.
- Search the gallery by selecting multiple images or by selecting a whole folder.

Gallery search shows up to five candidates. Selecting one starts the visible comparison. “None of these images is suitable” searches the remaining files from the same selection without reopening the picker. Keep one global skip action; do not add a duplicate skip button inside the screen. The flow therefore returns to eight progress steps: welcome, circulated image, incident details, source choice, gallery scan, candidate choice, comparison, and completion.

The stage-2 copy remains the latest user wording: “יש לך את התמונה?” with a smaller “אם לא, לחצי על דילוג” hint, and no separate yes/no buttons. Skipping the welcome screen must still lead to the circulated-image upload so a comparison cannot start without the circulated image.
