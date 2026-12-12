# Prelegal frontend

A Next.js app for drafting the Common Paper **Mutual Non-Disclosure Agreement** (Jira PL-3). It starts with a placeholder sign-in page (`/`) that lets anyone in (Jira PL-4).
The user answers an AI assistant's questions in a chat (Jira PL-5), sees the agreement update
live beside it, and downloads the completed agreement as a PDF.

## How it works

- `src/app/nda/page.tsx` is the NDA creator. `src/lib/nda/template.ts` reads `../templates/Mutual-NDA-coverpage.md` and
  `../templates/Mutual-NDA.md` (the repository's shared templates) at build time.
- `src/lib/nda/parse.ts` parses them into a template model. It throws if the markdown
  structure changes, so a changed template fails the build instead of producing a wrong agreement.
- `src/components/NdaChat.tsx` sends the conversation and current field values to
  `POST /api/chat` (`src/lib/chat.ts`); the AI's reply comes back with all fields updated.
- `src/lib/nda/build.ts` fills the template in with the field values (`buildNda`). The live
  HTML preview (`NdaPreview`) and the PDF (`NdaPdf`, using `@react-pdf/renderer`) both
  render the same document, so the download matches what is on screen.
- The legal text is used word for word. Blank fields show as `[blank]` in the preview and as
  lines to fill in by hand in the PDF. Signature and date lines are always left for signing.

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
