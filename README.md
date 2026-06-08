# KarParts360 — Price Update Processor (CLI)

Automates the "Price Update Tool" so no clicking/dropdowns are needed.
Double-click **`run_price_update.bat`** and it produces one Excel file with two
sheets — **General** and **Big 3** — in the `output` folder.

## One-time setup
1. Install **Node.js** (LTS) from https://nodejs.org — accept the defaults.
2. Keep these together in one folder:
   - `run_price_update.bat`
   - `price_update.js`
3. The first run auto-creates an `input` folder and installs the
   `xlsx-js-style` and `jszip` libraries (needs internet that one time only).

## Each run
1. Drop your three files into the **`input`** folder. They're identified by a
   keyword in the **filename** (case-insensitive):
   - CA listing → filename contains **`CA`**       (e.g. `CA_listing_June.xlsx`)
   - Pricelist  → filename contains **`Price`**    (e.g. `Pricelist_June.xlsx`)
   - Partslink  → filename contains **`Partslink`** (e.g. `Partslink_data.xlsx`)
   If several files match a keyword, the **newest** one is used.
2. Double-click `run_price_update.bat`.
3. Result lands in `output\Price Update <Month> <Day>, <Year>.xlsx`
   (the output folder opens automatically).

## Column mappings (the frozen "dropdowns")
Set near the top of `price_update.js` in the `CONFIG` block. Names must match
the spreadsheet headers **exactly** (spaces and capitalization included), or the
lookup silently falls back to Seller Cost.

| Setting | CA Match        | Source Match | Source Fetch |
|---------|-----------------|--------------|--------------|
| CS1     | Attribute1Value | ItemID       | Unit Price   |
| CS2     | Attribute2Value | ItemID       | Unit Price   |
| NSF     | Attribute3Value | Partslink    | Cost         |

Required CA columns: `Inventory Number`, `Seller Cost`, `Attribute6Value`.

## Stability & error handling
The tool is built to finish and produce a valid file even when inputs are messy:
- **Safe numbers** — Seller Cost and fetched values are parsed safely (handles
  `$`, commas, `%`, spaces, blanks). Non-numeric values never produce `NaN`;
  they're treated as blank and counted in the end-of-run summary.
- **Column preflight** — at startup it checks each file for the required columns
  and prints a clear warning for any that are missing, then continues.
- **Warn but continue** — bad values and missing columns are reported in a
  "Data notes" summary at the end; the file is still produced.
- **Embedded pivot cache** — the pivot ships with a complete data cache (not a
  refresh-on-open stub), so Excel opens a finished pivot without recomputing —
  the most reliable option.
- **Edge cases handled** — all-blank Attribute7Value, a single category, blank
  rows, and missing columns all produce a valid file (only a CA file with zero
  data rows stops, with a clear message).
- **Locked output** — if the previous output is still open in Excel, you get a
  friendly "please close it and run again" message instead of a crash.
- **Graceful pivot fallback** — if the pivot/chart step ever fails, the workbook
  is still saved with the full Summary tables as values.

## Summary sheets + Pivot (new)
Two more sheets are added: **General Summary** and **Big 3 Summary**. Each has
the source data laid out as A=Inventory Number, B=Attribute7Value, C=*(blank)*,
D=CS1, E=CS2, F=Big 3 Cost, G=Total Cost, H=Price Change (G/H highlighted
yellow; Price Change stored as a numeric percentage so it can be averaged).

To the right are **two static tables** (plain cell values, no OOXML pivot parts):
- **K1:M** — grouped by Attribute7Value, with Average of Price Change + Count
  of Inventory Number and a Grand Total, sorted by **Count ascending**.
- **P1:R** — same columns, sorted by **Count descending**.

All interactive pivot/chart functionality lives in the HTML dashboard.
No pivot or chart OOXML is injected into the file — it opens cleanly every time.

## Files in this tool
Keep these together in one folder:
- `run_price_update.bat`, `price_update.js`, `dashboard.js`

## HTML Mission Control Dashboard
The tool produces a **`Price Update Dashboard <date>.html`** file with three tabs:
- **Overview** — side-by-side General vs Big 3 comparison cards + comparison chart.
- **General** — metric cards, collapsible sortable pivot table, interactive bar
  chart with hover tooltips, and export buttons (pivot CSV + full SKU CSV).
- **Big 3** — same layout, plus NSF metric cards.

Self-contained (inline CSS + JS, no external dependencies), KarParts360-branded.

## Report sheets (new)
The workbook now has **four** sheets: `General`, `General reports`, `Big 3`,
`Big 3 reports`. Each reports sheet analyzes the `Price Change` column of its
matching output sheet, split by `Attribute6Value`:

- Columns 1–4 cover the **No / blank** group (blank counts as No).
- Columns 5–8 (the `-NSF` columns) cover the **Yes** group.

| Column | Meaning |
|--------|---------|
| Total Golden SKUs | count of every row in the group (blank/N/A/NaN included, treated as 0.00%) |
| Total Price change | average of all rows; N/A & NaN → 0.00%; tagged increase/decrease/no change |
| SKUs with price change | count excluding 0.00% / N/A / NaN |
| Price changes in affected SKUs | average excluding 0.00% / N/A / NaN; tagged |
| …-NSF versions | same four metrics for the Yes group |

A bullet-point summary panel is appended below the table in each reports sheet.
A standalone **`Price Update Summary <date>.html`** is also written to `output`
(and opened automatically) for an at-a-glance view.

**Direction tag:** negative average → `decrease in price`, positive →
`increase in price`, exactly `0.00%` → `no change in price`.

## Highlighting
On both the `General` and `Big 3` data sheets, the **Total Cost** and
**Price Change** columns (header + all data cells) are filled solid yellow.
This is why the tool uses `xlsx-js-style` (the standard SheetJS build cannot
write cell colors). To change the color, edit the `FFFF00` value in the
`fillColumnsYellow` function; to highlight different columns, edit the header
names passed to it in `main()`.

## Rules (unchanged from the original tool)
- `PLX-` / `PAIR-` inventory numbers are pairs: CS1 falls back to half the
  Seller Cost, and CS2 is computed (second half).
- **Big 3** rows are those with `Attribute6Value = Yes`. Their cost comes from
  the cheapest matching Partslink number (**min-cost-wins**); `PLX-` doubles it.
- **Total Cost** = Big 3 cost for Big-3 rows, otherwise CS1 + CS2.
- **Price Change** = (Total − Seller Cost) / Seller Cost, as a percent.

## Optional: pin a fixed absolute input/output path
By default `input` and `output` sit next to the script. To point elsewhere,
either edit `INPUT_DIR` / `OUTPUT_DIR` in `CONFIG`, or set environment variables
before running: `PU_INPUT_DIR` and `PU_OUTPUT_DIR`.

---
Engine logic ported from the original "Price Update Tool" by Lawrence Tan.
