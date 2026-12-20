# Third-party notices

The core TriView question bank, teaching figures, workshop and UI do not require these libraries. They are bundled only for the optional **AI 教材助教** browser-side file parsing, Markdown sanitisation, math typesetting, and printable PDF export. JavaScript builds are embedded as lazily decoded data in `js/ai-vendor-data.js`; KaTeX woff2 fonts are in `js/vendor/fonts/`. The single-file build inlines them so it works offline without a CDN.

| Component | Version | Project / license | Local licence copy |
|---|---|---|---|
| PDF.js (`pdfjs-dist`) | 3.11.174 | Mozilla · Apache-2.0 · https://github.com/mozilla/pdf.js | `js/vendor/licenses/pdfjs-LICENSE.txt` |
| JSZip | 3.10.1 | Stuart Knightley / contributors · MIT or GPL-3.0-or-later · https://github.com/Stuk/jszip | `js/vendor/licenses/jszip-LICENSE.markdown` |
| marked | 12.0.2 | Christopher Jeffrey and contributors · MIT · https://github.com/markedjs/marked | `js/vendor/licenses/marked-LICENSE.md` |
| DOMPurify | 3.1.6 | Cure53 / Dr.-Ing. Mario Heiderich · MPL-2.0 OR Apache-2.0 · https://github.com/cure53/DOMPurify | `js/vendor/licenses/dompurify-LICENSE.txt` |
| KaTeX | 0.16.11 | Khan Academy / contributors · MIT · https://github.com/KaTeX/KaTeX | `js/vendor/licenses/katex-LICENSE.txt` |
| html2canvas | 1.4.1 | Niklas von Hertzen / contributors · MIT · https://github.com/niklasvh/html2canvas | `js/vendor/licenses/html2canvas-LICENSE.txt` |
| jsPDF | 4.2.1 | parallax / contributors · MIT · https://github.com/parallax/jsPDF | `js/vendor/licenses/jspdf-LICENSE.txt` |

DOMPurify is used to sanitise model-generated Markdown before it enters the page. Model-drawn SVG figures are accepted only inside fenced `svg` blocks, parsed as SVG, sanitised with DOMPurify, stripped of scripts/external references/embedded foreign content and restricted to vector shapes and text. External links in model answers open in a new tab with `noopener noreferrer`; remote images and active content are not rendered. html2canvas rasterises only the generated print layout into A4 page images; jsPDF assembles those pages into a downloadable PDF in the browser. PDF.js and JSZip process files only in the user's browser. The project does not include a model, an API key, or a server that receives uploaded files.
