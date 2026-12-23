# US Cyberattack Monitor

Public dashboard. Everything in the `site` folder is published; nothing private belongs in this repository.

## What updates by itself
The **Update and publish** job (Actions tab) runs every morning.

| Source | Updates | Needs a secret |
|---|---|---|
| Comparitech, SEC EDGAR | Daily | No |
| Our World in Data (three Security Flaws charts) | Checked daily; new data about monthly | No |
| Cloudflare Radar | Daily | `CLOUDFLARE_RADAR_TOKEN` |
| Ransomware.live | Weekly | `RANSOMWARE_LIVE_API_KEY` |
| University of Maryland, HHS, CSIS | By hand | No |
| NCUA credit union totals (`credit-unions.json`) | By hand, once a year | No |
| FinCEN bank and credit union reports (`fincen.json`) | By hand, when FinCEN posts a new year | No |

The home page (`index.html`, `home.js`, `home.css`) reads these same files and writes its own headline and comparisons. Every row covers the same months, ending with the latest month that all its sources have finished. So it moves forward only after the by-hand files are updated too. The University of Maryland page is `documented.html`.

If a source fails, the last good data stays up and the page shows a warning. If a source's secret is missing, its pages say "Not updating yet" with the date the data stops. That note goes away by itself after the first update that works.

Add secrets under **Settings > Secrets and variables > Actions**. Never put a key in a file.

## Never add to this repository
Maryland event-level records or workbooks, the HHS CSV files, or the ChatGPT migration ZIP.
