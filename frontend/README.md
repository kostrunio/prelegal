# Prelegal frontend

A Next.js app for drafting the Common Paper agreements listed in `../templates/documents.json`
(Jira PL-6). Users sign up or sign in at `/` and find their saved documents at `/documents/` (Jira PL-7).
At `/create/` the user tells an AI assistant what they need in a chat; it picks the document
(or offers the closest one it supports), asks for the fields, and the agreement updates live
beside the chat. The completed agreement downloads as a PDF.

## How it works

- `src/lib/documents/template.ts` reads `documents.json` and each document's standard terms at
  build time. `parse.ts` parses the terms into nested clauses; it throws if the markdown has
  another shape, so a changed template fails the build instead of producing a wrong agreement.
- `src/components/DocumentChat.tsx` sends the conversation, the chosen document and its field
  values to `POST /api/chat` (`src/lib/chat.ts`), which returns the document and updated fields.
- `src/lib/documents/build.ts` generates the cover page (key terms and the signature table for
  the document's two parties) and adds the standard terms. The live HTML preview
  (`DocumentPreview`) and the PDF (`DocumentPdf`, using `@react-pdf/renderer`) render the same
  document, so the download matches what is on screen.
- The standard terms are used word for word. Blank fields show as `[blank]` in the preview and
  as lines to fill in by hand in the PDF. Signature and date lines are left for signing.

## Commands

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end tests (Playwright), against the FastAPI backend on port 3100, AI chat mocked
npm run build      # static export to out/
```

Before the first end-to-end run, install the browser with `npx playwright install chromium`.

## License

The agreement text comes from [Common Paper](https://commonpaper.com) under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); see `../templates/LICENSE.txt`.
