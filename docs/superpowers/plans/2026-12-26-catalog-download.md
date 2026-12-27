# Catalog Download (site) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors download a catalog template as PDF, PNG, SVG or ZIP from the card or the template page, without opening the editor.

**Architecture:** One download dialog per page lives in a client provider inside `CatalogShell`. While it is open, a hidden iframe with the editor's export page builds the file and returns a blob over `postMessage`. Cards and the template page stay server components with a small client button.

**Tech Stack:** Next.js 16, React 19, TypeScript, Vitest + happy-dom.

**Spec:** `docs/superpowers/specs/2026-12-26-catalog-download-design.md`
**Mockup:** https://claude.ai/artifact/VakGsDu4NvNGWheA4fZ9M2
**Before this plan:** `C:\Work\Projects\React\m_p_e\docs\superpowers\plans\2026-12-26-catalog-export-page.md` must be on prod.

## Global Constraints

- Branch `feat/catalog-download`, created with `git checkout --no-track -b feat/catalog-download origin/main`. Do not push; never push to main.
- Do not run `git commit` yourself. At each commit point show the user the command and wait.
- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
- The iframe address is `/editor/export?template=<id>`. Never use `?doc=`: the regular editor would replace the user's document.
- The iframe exists only while the dialog is open.
- Texts in 4 languages: EN, ES, DE, RU. No template title or id in analytics.
- Touch targets at least 44×44 px. Bump `version` to `0.13.0`.

## Review Focus

1. The dialog is closed, or another template is opened, while a file is being built: no file arrives later. Task 1 and Task 3.
2. "Download" is pressed twice: one file. Task 3.
3. The title has only forbidden characters, or is very long: the file still gets a usable name. Task 1.
4. The export page never answers: an error after 60 seconds, and "Try again" works. Task 1 and Task 3.
5. The catalog API returns no `access` or `metadata` (older documents): the button works and the sheet choice comes from `ready`. Task 2 and Task 3.

## Files

| File in `src/features/catalog/` | Responsibility |
|---|---|
| `download/protocol.ts` (new) | Copy of the editor's message types, message validation |
| `download/exporterClient.ts` (new) | Hidden iframe, requests, timeout, cleanup |
| `download/downloadFile.ts` (new) | File name, wait bucket, page size label, saving a blob |
| `download/DownloadProvider.tsx` (new) | Which template is open; renders the single dialog |
| `download/DownloadDialog.tsx`, `.css` (new) | The four dialog states |
| `download/DownloadButton.tsx` (new) | Button for the card and the template page |

---

### Task 1: Talking to the export page

**Files:** create `download/protocol.ts`, `download/exporterClient.ts`, `download/downloadFile.ts` and a `.test.ts` for the last two.

**Interfaces (produces):**

```ts
// protocol.ts: ExportFormat, ExportErrorCode, ExportRequest, ExporterMessage are identical to the editor's src/exportPage/protocol.ts
export function parseExporterMessage(data: unknown): ExporterMessage | null

// exporterClient.ts
export type ExportFailure = ExportErrorCode | 'timeout'
export class ExportError extends Error { readonly reason: ExportFailure }
export type SheetSize = { index: number; widthMm: number; heightMm: number }
export interface Exporter {
  ready: Promise<SheetSize[]>                                                   // rejects with ExportError
  request(format: ExportFormat, sheets: 'all' | number): Promise<Blob>          // waits for ready itself
  dispose(): void                                                               // removes the iframe; pending promises never settle
}
export function createExporter(templateId: string): Exporter
export const EXPORT_TIMEOUT_MS = 60_000

// downloadFile.ts
export function downloadFileName(p: { title: string; format: ExportFormat; sheets: 'all' | number; sheetCount: number; sheetLabel: string }): string
export function waitBucket(ms: number): '0-2s' | '3-5s' | '6-15s' | '16s+'
export function pageSizeLabel(widthMm: number, heightMm: number): string
export function saveBlobUrl(url: string, fileName: string): void
```

- [ ] **Step 1: Write the failing tests.**

`downloadFileName` (`sheetLabel` is the localized "Sheet {n}" with the number filled in, lower-cased by the caller):

| Input | Result |
|---|---|
| `Кроссворд: «Углы»?`, pdf, all, 2 sheets | `Кроссворд «Углы».pdf` |
| `Square`, png, 2, 4 sheets, `sheet 2` | `Square, sheet 2.png` |
| `Square`, png, 1, 1 sheet | `Square.png` |
| `Square`, svg, all, 4 sheets | `Square.zip` |
| `???`, pdf | `math-on-canvas.pdf` |
| 300 letters, pdf | base is 120 characters |

Forbidden characters are `\ / : * ? " < > |` and control characters. Repeated spaces collapse, and leading and trailing dots and spaces go.

`waitBucket`: `2999 → '0-2s'`, `3000 → '3-5s'`, `5999 → '3-5s'`, `6000 → '6-15s'`, `15999 → '6-15s'`, `16000 → '16s+'`.

`pageSizeLabel`, either orientation, tolerance 1 mm: `210×297 → 'A4'`, `297×420 → 'A3'`, `279.4×215.9 → 'Letter'`, `279.4×431.8 → '11×17″'`, `457.2×609.6 → '18×24″'`, `300×115 → '300×115 mm'`.

`exporterClient` (happy-dom, fake timers, messages dispatched as `MessageEvent` with `origin` and `source`):
  - the iframe `src` is `/editor/export?template=a%2Fb` for id `a/b`; it is hidden, has `aria-hidden="true"` and `tabindex="-1"`;
  - `request` called before `ready` is sent after it;
  - `done` with another `requestId`, another origin or another source is ignored;
  - `error` without `requestId` rejects `ready` with its code; with one, rejects that request;
  - silence for 60 s rejects with `timeout`, both before `ready` and for a request;
  - after `dispose()` the iframe is gone and a late `done` resolves nothing.

- [ ] **Step 2:** `npx vitest run src/features/catalog/download`. Expected: FAIL.
- [ ] **Step 3: Implement.** Hide the iframe with zero size and `position: absolute`, **not** `display: none`: some browsers skip layout and font loading in such frames. Attach the `message` listener before adding the iframe.
- [ ] **Step 4:** same command. Expected: PASS.
- [ ] **Step 5: Commit point:** `feat(catalog): client of the editor export page`

### Task 2: Texts, events and data

**Files:**
- Modify: `src/lib/i18n/locales/{en,es,de,ru}/catalog.json`, `src/common/analytics/events.ts`, `types.ts`, `format.ts`, `format.test.ts`, `i18n.test.ts`
- Create: `download/isDownloadable.ts`, `download/isDownloadable.test.ts`

**Interfaces (produces):** `isDownloadable(doc: { access?: string | null }): boolean`; `DocumentSummary.access?: string`; the `download` block of `CatalogStrings`; the four analytics events.

`download` block (ES and DE have the same keys and meaning):

| Key | EN | RU |
|---|---|---|
| `button` | Download | Скачать |
| `buttonFor` | Download: {title} | Скачать: {title} |
| `close` | Close | Закрыть |
| `formatGroup` | Format | Формат |
| `pdfHint` | For printing | Для печати |
| `pngHint` | Picture for slides and chats | Картинка для слайдов и чатов |
| `svgHint` | Vector for editing | Вектор для правки |
| `sheetsGroup` | Which sheets | Какие листы скачать |
| `allSheets` | All sheets (ZIP) | Все листы (ZIP) |
| `sheet` | Sheet {n} | Лист {n} |
| `submit` | Download {format} | Скачать {format} |
| `preparing` | Preparing the file… | Готовим файл… |
| `sheetCount` | Sheets: {count} | Листов: {count} |
| `docLanguage` | Language: {language} | Язык: {language} |
| `free` | Free · no account required | Бесплатно · без регистрации |
| `doneTitle` | Your file is downloading | Файл скачивается |
| `saveAgain` | Didn't download? Save the file | Не скачалось? Сохранить файл |
| `editTitle` | Need your own numbers or words? | Нужны свои числа или слова? |
| `editBody` | Open this sheet in the editor. The template stays as it is, you get your own copy. | Откройте этот лист в редакторе: исходный шаблон не изменится, у вас будет своя копия. |
| `otherFormat` | Another format | Другой формат |
| `errorTitle` | Could not prepare the file | Не удалось подготовить файл |
| `errorBody` | Check your connection and try again, or download it from the editor. | Проверьте интернет и попробуйте ещё раз или скачайте файл из редактора. |
| `retry` | Try again | Попробовать ещё раз |

Events, added to `AnalyticsEvent` and `EVENT_PROP_VALUES`:

```ts
| { name: 'catalog_download_opened'; source: 'card' | 'document' }
| { name: 'catalog_download'; source: 'card' | 'document'; kind: 'pdf' | 'png' | 'svg'; wait_bucket: '0-2s' | '3-5s' | '6-15s' | '16s+' }
| { name: 'catalog_download_failed'; source: 'card' | 'document'; kind: 'pdf' | 'png' | 'svg'; reason: 'not_found' | 'network' | 'render' | 'timeout' }
| { name: 'catalog_download_to_editor'; source: 'card' | 'document' }
```

- [ ] **Step 1: Write the failing tests.**
  - `isDownloadable`: `true` for `{}`, `{ access: null }`, `{ access: 'free' }`; `false` for `{ access: 'premium' }`.
  - `formatSheet({ orientation: 'portrait', pageCount: 2 }, '{count} стр.')` is `'2 стр.'`: "A4" is gone, because the catalog does not know the real size.
  - All four locales have the same `download` keys, and the same placeholders in each.
- [ ] **Step 2:** `npx vitest run src/features/catalog src/common/analytics`. Expected: FAIL.
- [ ] **Step 3: Implement.** Update the comment at the top of `events.ts`: the site-only list now includes the `catalog_download*` events.
- [ ] **Step 4:** same command. Expected: PASS, the PII guard included.
- [ ] **Step 5: Commit point:** `feat(catalog): texts and events for downloads`

### Task 3: The dialog

**Files:** create `download/DownloadProvider.tsx`, `download/DownloadDialog.tsx`, `download/DownloadDialog.css`, `download/DownloadDialog.test.tsx`; modify `components/CatalogShell.tsx` (wrap `children` in the provider), `components/OpenInEditorCTA.tsx` (optional `onClick`).

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces:

```ts
export interface DownloadTarget { documentId: string; title: string; thumbnailUrl: string | null; sheetCount: number | null; language: string }
export type DownloadSource = 'card' | 'document'
export function DownloadProvider(props: { lang: LanguageCode; children: ReactNode }): JSX.Element
export function useDownload(): (target: DownloadTarget, source: DownloadSource) => void   // no-op without a provider
```

Use the native `<dialog>` with `showModal()`, as `DocumentPreview.tsx` does: it gives Escape, the focus trap and focus return. Create the exporter when the dialog opens and call `dispose()` on every way of closing. Layout and sizes follow the mockup; at 640 px and below the dialog sits at the bottom edge.

- [ ] **Step 1: Write the failing tests** (happy-dom, `createExporter` and `track` mocked):
  - opens with PDF chosen; the sheet choice is hidden for PDF and for one-sheet templates;
  - with PNG and 2 sheets: "All sheets (ZIP)", "Sheet 1", "Sheet 2", with "Sheet 1" chosen; choosing all changes the button to "Download ZIP";
  - `sheetCount: null` with `ready` giving 3 sheets: PNG offers 3 sheets;
  - after `ready` the info line shows the size of the first sheet, e.g. "Letter";
  - two clicks on "Download" make one `request`; the button says "Preparing the file…" and has `aria-disabled="true"`;
  - success: the file is saved once under the expected name, `catalog_download` is sent with `kind` and `wait_bucket`, and the "Save the file" link has the same blob URL and `download` name;
  - `ready` rejected: nothing is shown until "Download" is pressed, then the error state with `catalog_download_failed`;
  - "Try again" makes a new exporter and repeats the same request;
  - closing during preparation calls `dispose()`, saves nothing and sends no event;
  - the blob URL is revoked on close and before the next file;
  - the link to the editor is `/editor?doc=<id>` and sends `catalog_download_to_editor`.
- [ ] **Step 2:** `npx vitest run src/features/catalog/download/DownloadDialog.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** The error state never shows `error.message`.
- [ ] **Step 4:** same command, then `npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit point:** `feat(catalog): download dialog`

### Task 4: Buttons on the card and the template page

**Files:** create `download/DownloadButton.tsx`; modify `components/CatalogCard.tsx`, `.css`, `CatalogCard.test.ts`, `components/DocumentView.tsx`, `.css`.

**Interfaces:** consumes `useDownload`, `isDownloadable`; produces `DownloadButton(props: { target: DownloadTarget; source: DownloadSource; label: string; ariaLabel?: string; className: string; iconOnly?: boolean })`.

- [ ] **Step 1: Write the failing tests** in `CatalogCard.test.ts`:
  - the card has a button with `aria-label="Download: Geometry crossword"`;
  - `summary({ access: 'premium' })` has no such button;
  - the card does not contain `A4`.
- [ ] **Step 2:** `npx vitest run src/features/catalog/components`. Expected: FAIL.
- [ ] **Step 3: The card.** Replace `.catalog-card__veil` with a row `.catalog-card__actions` at the bottom of the preview, above the stretched link (`z-index: 2`), without the dark gradient.
  - The 44×44 px download icon is always visible, on the right.
  - "Open in editor" fills the rest of the row on `:hover` and `:focus-within`; with `hover: none` it is always visible; at 480 px and below it is hidden.
  - The empty part of the row lets clicks through to the template page (`pointer-events: none` on the row, `auto` on the buttons).
- [ ] **Step 4: The template page.** Order: "Open in editor", "Download" (54 px, 2 px `--c-accent` border), "Share" (no border). In the bottom bar at 1000 px and below, "Download" is a 52 px icon like "Share". The "Format" fact shows only the orientation, without "A4".
- [ ] **Step 5:** `npx vitest run`, `npm run lint`, `npm run build`. Expected: PASS.
- [ ] **Step 6: Look at it** in the browser at 1280, 768 and 390 px in German, which has the longest words: nothing overlaps, and Tab reaches both buttons on a card.
- [ ] **Step 7: Commit point:** `feat(catalog): download from the card and the template page`

### Task 5: Texts for search

**Files:** modify the four `catalog.json`, `seo/metadata.ts`, `seo/metadata.test.ts`, `src/app/[lang]/catalog/[slug]/page.tsx`.

**Interfaces (produces):** `documentSearchMeta(doc: CatalogDocumentMeta, lang: string): { title: string; description: string }`, used only for `<title>`, the description and Open Graph. `h1` and JSON-LD keep `documentLocalizedMeta`.

| Key | EN | RU |
|---|---|---|
| `doc.metaTitle` | {title}: free PDF, PNG, SVG download | {title}: скачать PDF, PNG, SVG бесплатно |
| `doc.metaDownload` | Download it for free and print, or edit it online. | Скачайте бесплатно и распечатайте или измените онлайн. |
| `doc.howTo.step1` | Ready as it is: download the PDF and print it | Подходит как есть: скачайте PDF и распечатайте |
| `doc.howTo.step2` | Want changes: open it in the editor, you get your own copy | Нужно изменить: откройте в редакторе, у вас будет своя копия |
| `doc.howTo.step3` | Edit the text, numbers and formulas and download your version | Поправьте текст, числа и формулы и скачайте свою версию |

`meta.hubDescription`, `hubIntro`, `categoryHub.metaDescription`, `tagHub.metaDescription`: the last sentence becomes "Download as PDF, PNG or SVG for free, or edit in the editor." / «Скачайте бесплатно в PDF, PNG или SVG или измените в редакторе.»

- [ ] **Step 1: Write the failing tests** for `documentSearchMeta`: RU title is `Квадрат: скачать PDF, PNG, SVG бесплатно`; the description is the template's own description, a space and `metaDownload`; without a description it is `{title}. {metaDownload}`; for `access: 'premium'` the result equals `documentLocalizedMeta`.
- [ ] **Step 2:** `npx vitest run src/features/catalog/seo`. Expected: FAIL.
- [ ] **Step 3:** Implement and use it in `generateMetadata`.
- [ ] **Step 4:** `npx vitest run`, `npm run build`. Expected: PASS.
- [ ] **Step 5: Commit point:** `feat(catalog): search texts mention free download (v0.13.0)`

### Task 6: Check and release

- [ ] **Step 1: Run locally with the real editor.** Start the editor (`npm run dev` in `m_p_e`, port 5173) and the site with `STAGING_API_PROXY` set. Download PDF, PNG, SVG and ZIP from a card and from the template page.
- [ ] **Step 2: Safety check.** Draw something in `/editor`, download three templates from the catalog, return to `/editor`. The drawing is unchanged.
- [ ] **Step 3: On staging** (the user, on real devices): Chrome, Safari on Mac, iPhone, Android. On the iPhone also: PNG of the 18×24″ poster, the PDF of "Around Me" (22 MB), and the "Save the file" link.
- [ ] **Step 4: Failure check.** Block `/editor/export` in DevTools and press "Download": the error appears within 60 seconds, "Try again" works after unblocking.
- [ ] **Step 5:** The user opens and merges the PR, then registers `source`, `kind` and `wait_bucket` as GA4 custom dimensions if they are not there yet.
- [ ] **Step 6: One month later** compare with the spec: over 20% of downloads waiting 6 s or more, or over 3% failed, with at least 100 downloads, means moving to files prepared in advance.

Rollback: revert the site PR. The export page can stay.
