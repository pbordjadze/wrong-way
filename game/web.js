// The website's copy is the plain one: driving, the score and the looks (Paul, 2026-12-31 ET: "get rid of most of the
// text and quirky messaging and just leave core gameplay and the looks"). server.js marks the page it serves with
// class="web"; the app's one-file build has no such mark and keeps everything. index.html hides the rest by .full.
export const WEB = !!globalThis.document?.body?.classList.contains('web');
