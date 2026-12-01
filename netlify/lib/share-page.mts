// The pages a word shared from the app opens: wordhound.ca/w/petrichor for one word, and
// wordhound.ca/l?w=petrichor,susurrus for a list. Only the words travel in the link, never a reader's own
// definitions or sentences, and nothing is stored.

export interface SharedWord {
  word: string;
  pos?: string;
  definition?: string;
  origin?: string;
  ipa?: string;
}

/** Whether text could be a word, or a short phrase like "en masse". */
export const isLookupWord = (word: string) => /^\p{L}[\p{L} '’-]{0,38}\p{L}$/u.test(word);

/** The most words a list link carries; the app shares no more than this. */
export const MAX_LIST = 50;

/** Set once the app is on the App Store: shows Safari's app banner and a link to the app. */
const APP_STORE_ID = "";

/** A word as it arrives in a link: lowercase, curly apostrophes made straight. */
export const normalize = (word: string) => word.trim().toLowerCase().replace(/’/g, "'");

/** The words of a list link (?w=petrichor,susurrus), each checked, without repeats, at most MAX_LIST. */
export function listWords(param: string | null): string[] {
  const words = (param ?? "").split(",").map(normalize).filter(isLookupWord);
  return [...new Set(words)].slice(0, MAX_LIST);
}

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** **Bold** and *italics*, kept as Markdown in the word bank, as HTML. */
export const styled = (s: string) =>
  escape(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<i>$1</i>");

/** Plain text for link previews: the Markdown marks dropped. */
const plain = (s: string) => s.replace(/\*+/g, "");

const numbers = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const count = (n: number) => numbers[n] ?? String(n);

export function wordPage(w: SharedWord, url: string): string {
  const meta = [w.ipa ? `/${escape(w.ipa)}/` : "", w.pos ? `<i>${escape(w.pos)}</i>` : ""].filter(Boolean).join("");
  const blocks = [
    w.origin ? `<div class="share-block"><p class="share-label">Origin</p><p>${styled(w.origin)}</p></div>` : "",
  ].join("");
  const description = w.definition ? `${w.word}: ${plain(w.definition)}. Shared from Wordhound.` : `${w.word}, a word shared from Wordhound.`;
  return page({
    title: `${w.word} — Wordhound™`,
    ogTitle: w.word,
    description,
    url,
    appArgument: url,
    body: `<div class="share-section"><div class="share-inner">
  <span class="eyebrow">A word shared from Wordhound</span>
  <h1 class="share-word">${escape(w.word)}</h1>
  ${meta ? `<p class="share-meta">${meta}</p>` : ""}
  ${w.definition ? `<p class="share-def">${styled(w.definition)}</p>` : ""}
  ${blocks}
</div></div>
${cta("Add to my words")}`,
  });
}

export function listPage(words: SharedWord[], url: string): string {
  const n = words.length;
  const heading = `${count(n)} word${n === 1 ? "" : "s"}, collected while reading`;
  const items = words.map((w) =>
    `<li><a href="/w/${encodeURIComponent(w.word)}"><span class="w">${escape(w.word)}${w.pos ? `<i>${escape(w.pos)}</i>` : ""}</span>` +
    (w.definition ? `<span class="d">${styled(w.definition)}</span>` : "") + `</a></li>`).join("");
  return page({
    title: `${heading} — Wordhound™`,
    ogTitle: heading,
    description: words.slice(0, 8).map((w) => w.word).join(", ") + (n > 8 ? "…" : "") + ". Shared from Wordhound.",
    url,
    appArgument: url,
    body: `<div class="share-section"><div class="share-inner">
  <span class="eyebrow">Words shared from Wordhound</span>
  <h1 class="share-word share-word-list">${heading}</h1>
  <ul class="share-list">${items}</ul>
</div></div>
${cta(n === 1 ? "Add it to my words" : `Add all ${n} to my words`)}`,
  });
}

export function notFoundPage(): string {
  return page({
    title: "Word not found — Wordhound™",
    ogTitle: "Wordhound",
    description: "A vocabulary bookmark for the words you meet in books.",
    url: "https://wordhound.ca/",
    body: `<div class="share-section"><div class="share-inner">
  <span class="eyebrow">Wordhound</span>
  <h1 class="share-word share-word-list">This link doesn't lead to a word</h1>
  <p class="body-text">It may have been cut short when it was shared.</p>
</div></div>
${cta()}`,
  });
}

/** Get-the-app for those without it; the app opens these links itself once installed. */
function cta(addLabel?: string): string {
  const get = APP_STORE_ID && addLabel
    ? `<a class="btn btn--rose" href="https://apps.apple.com/app/id${APP_STORE_ID}">${addLabel}</a>` : "";
  return `<div class="share-cta"><div class="share-inner">
  <h2>Collect the words you find in books</h2>
  <p class="body-text">Wordhound™ is a vocabulary bookmark for readers, writers, and thinkers. Jot down new words as you read. When you set your book down, look them up and write their meanings — this forms the first step in remembering them. The app reads your handwriting and keeps every word, so you can practise them later and welcome them into your active vocabulary.</p>
  <div class="share-buttons">${get}<a class="btn" href="/">Discover Wordhound</a></div>
</div></div>`;
}

interface PageParts { title: string; ogTitle: string; description: string; url: string; appArgument?: string; body: string }

function page(p: PageParts): string {
  const d = escape(p.description);
  const banner = APP_STORE_ID
    ? `<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}${p.appArgument ? `, app-argument=${escape(p.appArgument)}` : ""}">` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.title}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${escape(p.url)}">
${banner}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Wordhound™">
<meta property="og:url" content="${escape(p.url)}">
<meta property="og:title" content="${escape(p.ogTitle)}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="https://wordhound.ca/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escape(p.ogTitle)}">
<meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="https://wordhound.ca/og-image.png">
<link href="https://fonts.googleapis.com/css2?family=Aboreto&family=Figtree:ital,wght@0,300;0,400;0,500;0,600;1,300&display=swap" rel="stylesheet">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/share.css">
</head>
<body>
<nav>
  <a href="/" class="nav-logo" aria-label="Wordhound home">
    <img class="hound-mark" src="/img/hound-bold-ink.svg" alt="" width="46" height="35">
    <span class="nav-name">WORDHOUND™</span>
  </a>
  <ul class="nav-links" id="navLinks">
    <li><a href="/">Home</a></li>
    <li><a href="/about.html">About</a></li>
    <li><a href="/stocklist.html">Stocklist</a></li>
    <li><a href="/contact.html">Contact</a></li>
  </ul>
  <button class="nav-toggle" id="navToggle" onclick="toggleNav()" aria-label="Menu" aria-expanded="false">
    <span></span><span></span><span></span>
  </button>
</nav>
${p.body}
<footer>
  <div class="footer-brand">
    <img class="hound-mark" src="/img/hound-bold-ink.svg" alt="" width="34" height="26">
    <div class="footer-logo">WORDHOUND™</div>
  </div>
  <ul class="footer-links">
    <li><a href="/privacy.html">Privacy</a></li>
  </ul>
  <p class="footer-copy">© 2026 Wordhound · Vancouver, Canada</p>
</footer>
<script>
function toggleNav() {
  const links = document.getElementById('navLinks');
  const toggle = document.getElementById('navToggle');
  const open = links.classList.toggle('open');
  toggle.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
}
</script>
</body>
</html>`;
}
