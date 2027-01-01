# US Cyberattack Monitor

Public dashboard. Everything in the `site` folder is published; nothing private belongs in this repository.

## What updates by itself
The **Update and publish** job (Actions tab) runs every morning.

| Source | Updates | Needs a secret |
|---|---|---|
| Comparitech, SEC EDGAR | Daily | No |
| SEC "Other Events" filings (`api/sec-other.json`, found by `scripts/sec-other.mjs`) | Daily; new ones are marked "not yet checked" on the SEC page (`sec.js`) until someone reads them, removes the `auto` mark and adds a `kind` | No |
| Our World in Data (three Security Flaws charts) | Checked daily; new data about monthly | No |
| Cloudflare Radar | Daily | `CLOUDFLARE_RADAR_TOKEN` |
| Ransomware.live | Weekly | `RANSOMWARE_LIVE_API_KEY` |
| Cloudflare worldwide totals (chart and table: `radar-totals.json`; the two large figures above them: typed into `activity.html`) | By hand, when Cloudflare posts a quarterly DDoS report | No |
| University of Maryland, HHS, CSIS | By hand | No |
| "Compare months at the same age" chart and table on `documented.html` (`maryland-ages.json`: the counts in each monthly University of Maryland release) | By hand, with each release | No |
| NCUA credit union totals (`credit-unions.json`) | By hand, once a year | No |
| FinCEN bank and credit union reports (`fincen.json`) | By hand, when FinCEN posts a new year | No |

Every page shares `theme.css` (colors, top bar, menu, title area, side box and footer) and has the same layout: a green bar, a title, cream cards on the left and a pale green side box with the notes on the right. Change a color there and the whole site follows. Pages then add either `home.css` or `style.css`.

The home page (`index.html`), Compare sources (`compare.html`) and Financial sector attacks (`financial.html`) share `home.js` and `home.css`, and read the same data files as the other pages. Compare sources and Financial compare the same months for every source, ending with the latest month that all sources have finished. So they move forward only after the by-hand files are updated too. The home page is a feed of wide cards, one for the latest monthly report (typed into `index.html`, so update its text, links and date with each new report) and one for each source, with topic buttons and an order choice on top. Each card shows a chart, a number and a few of the source notes, which are read from `sources.html` by section and bullet position. The Media Reports card has its own text, `MEDIA_TEXT` in `home.js`, written by the owner. If you reorder the bullets there, check `renderFeed` in `home.js`. Each card runs to its own source's latest full month, so its months can differ from Compare sources, which keeps the same months for every row. Cloudflare is a weekly share, and NCUA and FinCEN are yearly totals. The whole card links to its page (`.words h2 a::after` in `home.css`). The card headlines and the line below each are the owner's wording: do not reword them.

The date lists and the tick-one-or-more lists on the source pages are `range` and `picker` in `periods.js`. When two to four things are ticked, `lines` gives each its own line, with an option to add them together.

Every page has the same five tabs: Home, Data (a menu of the data pages, grouped by topic), Reports, Sources and About. A new data page needs a link in that menu on every page.

`sources.html` holds the owner's descriptions of the sources, corrected and turned into bullet points by AI at the owner's request. CSIS and FinCEN are marked "Written by AI" because AI drafted them. The notes beside the charts repeat some of those bullets: when a bullet changes, change the matching notes too. Do not add new claims to the owner's notes without approval. The About text was drafted by AI from what the owner said, and its footer says so.

If a source fails, the last good data stays up and the page shows a warning. If a source's secret is missing, its pages say "Not updating yet" with the date the data stops. That note goes away by itself after the first update that works.

Add secrets under **Settings > Secrets and variables > Actions**. Never put a key in a file.

## Monthly report
Each month has one page, `site/report-YYYY-MM.html`, written by AI and marked so. To add one, copy the newest report page, then update the list in `reports.html` (newest first) and the "Latest report" box in `index.html`. Old reports are not changed later: revised counts go in the next report. Each source section opens with its latest figure, the one before and the change; there is no summary table. The Maryland section leads with an estimate of what the newest month will show two releases later (November as of February), with a range and a note on the method. Maryland figures appear as totals only, never as a list of events. Name an organization only when it confirmed or disclosed the attack itself. A report needs a preview and the owner's approval like any other change.

## Previewing a change before it is published
Everything on the `main` branch is live. So never push a site change straight to `main`:

1. Put the change on its own branch and open a pull request.
2. A few minutes later the whole site, with that change included, is at `/preview/<pull request number>/`. The page `/preview/` lists every change that is waiting.
3. Merge the pull request only after the owner approves it. Merging publishes it and removes the preview. Closing it without merging throws the change away.

The daily data refresh does not wait for approval. Previews are not secret: anyone who has the link can open them. Pull requests from copies (forks) of this repository are never previewed.

## Never add to this repository
Maryland event-level records or workbooks, the HHS CSV files, or the ChatGPT migration ZIP.
