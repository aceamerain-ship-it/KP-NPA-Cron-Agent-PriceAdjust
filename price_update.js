/* =========================================================================
   KarParts360 — Price Update Processor (CLI edition)
   Ported verbatim from "Price Update Tool" HTML (by Lawrence Tan).
   Runs General + Big 3 in one pass, writes one .xlsx with two sheets.
   ========================================================================= */

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx-js-style'); // drop-in for SheetJS that also writes cell styles (fills)
// Sort categories by count (used for materializing K:M and P:R tables).
function sortByCount(categories, dir) {
  const arr = categories.map((g, i) => ({ ...g, _i: i }));
  arr.sort((a, b) => {
    if (a.label === '(blank)') return 1;
    if (b.label === '(blank)') return -1;
    if (a.count !== b.count) return dir === 'asc' ? a.count - b.count : b.count - a.count;
    return a.label.localeCompare(b.label);
  });
  return arr;
}
const { buildDashboardHtml } = require('./dashboard');

/* ========================== CONFIG — EDIT HERE ==========================
   These replace the dropdowns from the original tool. Change a value here
   and it changes everywhere. Names must match the spreadsheet headers
   EXACTLY (case + spaces), or the lookup silently falls back to Seller Cost.
   ======================================================================== */
const CONFIG = {
  // Where the input files live. Default: an "input" folder next to this script.
  // To pin an absolute path, set e.g.  INPUT_DIR: 'C:\\\\Users\\\\you\\\\PriceUpdate\\\\input'
  INPUT_DIR: process.env.PU_INPUT_DIR || path.join(__dirname, 'input'),
  OUTPUT_DIR: process.env.PU_OUTPUT_DIR || path.join(__dirname, 'output'),

  // How files are told apart inside INPUT_DIR (case-insensitive substring).
  // Checked most-specific first so "Price" never steals the Partslink file.
  KEYWORDS: { partslink: 'partslink', price: 'price', ca: 'ca' },

  // Hardcoded CA columns the engine relies on.
  CA_INVENTORY: 'Inventory Number',
  CA_SELLER_COST: 'Seller Cost',
  CA_BIG3_FLAG: 'Attribute6Value',     // value 'Yes' marks a Big 3 row
  BIG3_FLAG_YES: 'Yes',

  // The frozen "dropdown" mappings.
  CS1: { caMatch: 'Attribute1Value', srcMatch: 'ItemID',    srcFetch: 'Unit Price' },
  CS2: { caMatch: 'Attribute2Value', srcMatch: 'ItemID',    srcFetch: 'Unit Price' },
  NSF: { caMatch: 'Attribute3Value', srcMatch: 'Partslink', srcFetch: 'Cost' },
};
/* ===================== END CONFIG ====================== */

const norm = (v) => (v == null ? '' : v.toString().trim().toLowerCase());
const isPair = (inv) => inv.includes('PLX-') || inv.includes('PAIR-');

// Parse anything into a finite number, or null. Strips $ , % and spaces.
// Never returns NaN — callers can treat null as "no value".
function toNum(v) {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = v.toString().trim().replace(/[$,%\s]/g, '');
  if (s === '') return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

// Counters for a "warn but continue" run summary.
const warnings = { badSellerCost: 0, badCS: 0, badPartslink: 0, missingCols: [] };

// Check a dataset for required headers; record (don't throw) any that are missing.
function preflight(label, rows, requiredCols) {
  const have = new Set(rows.length ? Object.keys(rows[0]) : []);
  const missing = requiredCols.filter(c => !have.has(c));
  if (missing.length) {
    warnings.missingCols.push({ label, missing });
    console.warn(`  WARNING: ${label} is missing column(s): ${missing.join(', ')} — affected values will fall back/blank.`);
  }
  return have;
}

// Flexible header finder: exact match → normalized match → partial match → null.
// Strict rule: always locate headers by NAME, not by column position.
function findHeader(actualHeaders, expectedName) {
  if (actualHeaders.includes(expectedName)) return expectedName;
  const nrm = s => s.toLowerCase().replace(/[\s_\-]/g, '');
  const target = nrm(expectedName);
  const exact = actualHeaders.find(h => nrm(h) === target);
  if (exact) { console.log(`  Header "${expectedName}" → matched as "${exact}"`); return exact; }
  const partial = actualHeaders.find(h => nrm(h).includes(target) || target.includes(nrm(h)));
  if (partial) { console.log(`  Header "${expectedName}" → partial match "${partial}"`); return partial; }
  return null;
}

// Resolve pricelist/partslink headers: update CONFIG if actual headers differ from expected.
function resolveHeaders(priceData, partslinkData) {
  if (priceData.length) {
    const ph = Object.keys(priceData[0]);
    const matchCol = findHeader(ph, CONFIG.CS1.srcMatch);
    const fetchCol = findHeader(ph, CONFIG.CS1.srcFetch);
    if (matchCol && matchCol !== CONFIG.CS1.srcMatch) { CONFIG.CS1.srcMatch = CONFIG.CS2.srcMatch = matchCol; }
    if (fetchCol && fetchCol !== CONFIG.CS1.srcFetch) { CONFIG.CS1.srcFetch = CONFIG.CS2.srcFetch = fetchCol; }
    if (!matchCol) console.warn('  WARNING: Pricelist has no column matching "' + CONFIG.CS1.srcMatch + '" — CS1/CS2 lookups will all miss.');
    if (!fetchCol) console.warn('  WARNING: Pricelist has no column matching "' + CONFIG.CS1.srcFetch + '" — CS1/CS2 values will be blank.');
  }
  if (partslinkData.length) {
    const plh = Object.keys(partslinkData[0]);
    const matchCol = findHeader(plh, CONFIG.NSF.srcMatch);
    const fetchCol = findHeader(plh, CONFIG.NSF.srcFetch);
    if (matchCol && matchCol !== CONFIG.NSF.srcMatch) CONFIG.NSF.srcMatch = matchCol;
    if (fetchCol && fetchCol !== CONFIG.NSF.srcFetch) CONFIG.NSF.srcFetch = fetchCol;
    if (!matchCol) console.warn('  WARNING: Partslink file has no column matching "' + CONFIG.NSF.srcMatch + '".');
    if (!fetchCol) console.warn('  WARNING: Partslink file has no column matching "' + CONFIG.NSF.srcFetch + '".');
  }
}

// Detect supplier from pricelist filename.
function detectSupplier(priceFileName) {
  const name = (priceFileName || '').toLowerCase();
  if (name.includes('tyc')) return 'TYC';
  if (name.includes('depo')) return 'Depo';
  if (name.includes('eagle')) return 'Eagle';
  return null;
}

// Fill the named columns (header + all data cells) with solid yellow.
function fillColumnsYellow(ws, headerNames) {
  if (!ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  const yellow = { fill: { patternType: 'solid', fgColor: { rgb: 'FFFF00' } } };
  const headerRow = range.s.r;

  // Locate target columns by matching the header cell text.
  const targetCols = [];
  for (let c = range.s.c; c <= range.e.c; c++) {
    const cell = ws[XLSX.utils.encode_cell({ r: headerRow, c })];
    if (cell && headerNames.includes(cell.v)) targetCols.push(c);
  }

  // Paint header + every data cell in those columns (create blanks so the fill shows).
  for (const c of targetCols) {
    for (let r = range.s.r; r <= range.e.r; r++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (!ws[addr]) ws[addr] = { t: 's', v: '' };
      ws[addr].s = Object.assign({}, ws[addr].s, yellow);
    }
  }
}

function readSheet(file) {
  const wb = XLSX.readFile(file, { cellDates: false });
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
}

/* Find the three input files by keyword. If several match a keyword, newest wins. */
function locateFiles(dir) {
  if (!fs.existsSync(dir)) throw new Error(`Input folder not found: ${dir}`);
  const files = fs.readdirSync(dir)
    .filter(f => /\.(xlsx|xls)$/i.test(f) && !f.startsWith('~$'))
    .map(f => {
      const full = path.join(dir, f);
      return { name: f, full, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime); // newest first

  const pick = (kw, pool) => pool.find(f => f.name.toLowerCase().includes(kw)) || null;

  // Resolve most-specific keyword first and remove it from the pool.
  let pool = [...files];
  const partslink = pick(CONFIG.KEYWORDS.partslink, pool);
  pool = pool.filter(f => f !== partslink);
  const price = pick(CONFIG.KEYWORDS.price, pool);
  pool = pool.filter(f => f !== price);
  const ca = pick(CONFIG.KEYWORDS.ca, pool);

  return { ca, price, partslink };
}

/* Core row processor — mirrors runProcess() from the HTML, parameterised by mode. */
function processRows(caData, priceData, partslinkData, isBig3) {
  const pm = {}, p2 = {}, p3 = {};

  priceData.forEach(r => {
    const k = r[CONFIG.CS1.srcMatch];
    if (k != null) pm[norm(k)] = r[CONFIG.CS1.srcFetch];
    const k2 = r[CONFIG.CS2.srcMatch];
    if (k2 != null) p2[norm(k2)] = r[CONFIG.CS2.srcFetch];
  });

  if (isBig3) {
    partslinkData.forEach(r => {
      const keyPL = r[CONFIG.NSF.srcMatch];
      const raw = r[CONFIG.NSF.srcFetch];
      const valPL = toNum(raw);
      if (raw != null && raw !== '' && valPL == null) warnings.badPartslink++;
      const cost = valPL == null ? 0 : valPL;
      const nk = norm(keyPL);
      if (nk) { if (!(nk in p3) || cost < p3[nk]) p3[nk] = cost; } // min-cost-wins
    });
  }

  return caData.map(r => {
    const inv = (r[CONFIG.CA_INVENTORY] || '').toString();
    const sellerRaw = r[CONFIG.CA_SELLER_COST];
    const sellerCost = toNum(sellerRaw);
    if (sellerRaw != null && sellerRaw !== '' && sellerCost == null) warnings.badSellerCost++;

    // ---- CS1 ----
    const k1 = norm(r[CONFIG.CS1.caMatch]);
    let cs1 = '';
    if (k1 in pm) {
      const v = toNum(pm[k1]);
      if (v == null) { warnings.badCS++; cs1 = ''; }
      else cs1 = v.toFixed(3);
    } else {
      cs1 = isPair(inv)
        ? (sellerCost != null ? (sellerCost / 2).toFixed(3) : '')
        : (sellerCost != null ? sellerCost.toFixed(3) : '');
    }

    // ---- CS2 (pairs only) ----
    let cs2 = '';
    if (isPair(inv)) {
      const k2 = norm(r[CONFIG.CS2.caMatch]);
      const v2 = (k2 in p2) ? toNum(p2[k2]) : null;
      cs2 = v2 != null
        ? v2.toFixed(3)
        : (sellerCost != null ? (sellerCost / 2).toFixed(3) : '');
    }

    // ---- Big 3 Cost (Big 3 mode + flagged rows only) ----
    let b3 = '';
    if (isBig3 && r[CONFIG.CA_BIG3_FLAG] === CONFIG.BIG3_FLAG_YES) {
      const nca = norm(r[CONFIG.NSF.caMatch]);
      const val = p3[nca];
      if (val != null) b3 = inv.includes('PLX-') ? (val * 2).toFixed(3) : val.toFixed(3);
      else b3 = sellerCost != null ? sellerCost.toFixed(3) : '';
    }

    // ---- Total ----
    const cs1n = toNum(cs1), cs2n = toNum(cs2);
    const total = (isBig3 && r[CONFIG.CA_BIG3_FLAG] === CONFIG.BIG3_FLAG_YES)
      ? b3
      : (cs1n != null ? (cs1n + (cs2n != null ? cs2n : 0)).toFixed(2) : '');

    // ---- Price Change ----
    const totalN = toNum(total);
    const pc = (totalN != null && sellerCost != null && sellerCost !== 0)
      ? (((totalN - sellerCost) / sellerCost) * 100).toFixed(2) + '%'
      : '';

    return { ...r, CS1: cs1, CS2: cs2, 'Big 3 Cost': b3, 'Total Cost': total, 'Price Change': pc };
  });
}

/* =========================================================================
   REPORTS
   For each output sheet we build a matching "<name> reports" sheet.
   Rows are split by Attribute6Value:
     - "No"  group = Attribute6Value blank OR not exactly "Yes"
     - "NSF" group = Attribute6Value === "Yes"
   Price Change parsing: strip "%"; blank / N/A / NaN  ->  treated as 0.00%.
   ========================================================================= */

// Parse a "Price Change" cell. valid=false means blank/N/A/NaN (treated as 0).
function parsePC(v) {
  if (v === null || v === undefined) return { valid: false, num: 0 };
  const s = v.toString().trim();
  if (s === '' || /^n\/?a$/i.test(s) || /nan/i.test(s)) return { valid: false, num: 0 };
  const n = parseFloat(s.replace('%', '').replace(/,/g, ''));
  if (isNaN(n)) return { valid: false, num: 0 };
  return { valid: true, num: n };
}

const isYesFlag = (v) => norm(v) === 'yes';

// Format an average with a direction indicator, e.g. "-0.03% decrease in price".
function fmtPct(avg) {
  const s = avg.toFixed(2) + '%';
  if (avg < 0) return s + ' decrease in price';
  if (avg > 0) return s + ' increase in price';
  return s + ' no change in price';
}

// Compute the 4 metrics for one group of rows.
function groupMetrics(rows) {
  const parsed = rows.map(r => parsePC(r['Price Change']));
  const total = rows.length;                                  // every row, no skipping
  const sumAll = parsed.reduce((a, p) => a + (p.valid ? p.num : 0), 0); // N/A -> 0
  const avgAll = total ? sumAll / total : 0;
  const affected = parsed.filter(p => p.valid && p.num !== 0); // exclude 0.00% / N/A / NaN
  const sumAff = affected.reduce((a, p) => a + p.num, 0);
  const avgAff = affected.length ? sumAff / affected.length : 0;
  return {
    totalSkus: total,
    totalPriceChange: avgAll,
    skusWithChange: affected.length,
    affectedPriceChange: avgAff,
  };
}

// Build the report object (No group + NSF group) for one output sheet.
function buildReport(rows) {
  const noGroup = rows.filter(r => !isYesFlag(r[CONFIG.CA_BIG3_FLAG]));
  const nsfGroup = rows.filter(r => isYesFlag(r[CONFIG.CA_BIG3_FLAG]));
  return { no: groupMetrics(noGroup), nsf: groupMetrics(nsfGroup) };
}

// Turn a report into the single-row, 8-column table + a bullet summary panel.
function reportSheet(rep, includeNsf) {
  const row = {
    'Total Golden SKUs': rep.no.totalSkus,
    'Total Price change': fmtPct(rep.no.totalPriceChange),
    'SKUs with price change': rep.no.skusWithChange,
    'Price changes in affected SKUs': fmtPct(rep.no.affectedPriceChange),
  };
  if (includeNsf) {
    row['Total Golden SKUs-NSF'] = rep.nsf.totalSkus;
    row['Total Price change-NSF'] = fmtPct(rep.nsf.totalPriceChange);
    row['SKUs with price change-NSF'] = rep.nsf.skusWithChange;
    row['Price changes in affected SKUs-NSF'] = fmtPct(rep.nsf.affectedPriceChange);
  }
  const ws = XLSX.utils.json_to_sheet([row]);

  const bullets = [
    [''],
    ['SUMMARY'],
    [`• Total Golden SKUs (No):  ${rep.no.totalSkus}`],
    [`• Total Price change (No):  ${fmtPct(rep.no.totalPriceChange)}`],
    [`• SKUs with price change (No):  ${rep.no.skusWithChange}`],
    [`• Price changes in affected SKUs (No):  ${fmtPct(rep.no.affectedPriceChange)}`],
  ];
  if (includeNsf) {
    bullets.push(
      [''],
      [`• Total Golden SKUs-NSF (Yes):  ${rep.nsf.totalSkus}`],
      [`• Total Price change-NSF (Yes):  ${fmtPct(rep.nsf.totalPriceChange)}`],
      [`• SKUs with price change-NSF (Yes):  ${rep.nsf.skusWithChange}`],
      [`• Price changes in affected SKUs-NSF (Yes):  ${fmtPct(rep.nsf.affectedPriceChange)}`],
    );
  }
  XLSX.utils.sheet_add_aoa(ws, bullets, { origin: -1 });
  return ws;
}

// Parse "3.10%" -> 0.031 (fraction). Blank/N/A/NaN -> null.
function pcFraction(v) {
  const p = parsePC(v);
  return p.valid ? p.num / 100 : null;
}

// Group summary rows by Attribute7Value for the pivot.
// Average of Price Change = mean of numeric Price Change fractions (blanks ignored).
// Count of Inventory Number = count of rows (every row has an inventory number).
function computeGroups(rows) {
  const map = new Map();
  const order = [];
  rows.forEach(r => {
    const label = (r['Attribute7Value'] == null || r['Attribute7Value'].toString().trim() === '')
      ? '(blank)' : r['Attribute7Value'].toString();
    if (!map.has(label)) { map.set(label, { sum: 0, n: 0, count: 0, nonNsfCount: 0, nsfCount: 0 }); order.push(label); }
    const g = map.get(label);
    const invPresent = r['Inventory Number'] != null && r['Inventory Number'].toString().trim() !== '';
    const isNsf = isYesFlag(r[CONFIG.CA_BIG3_FLAG]);
    if (invPresent) {
      g.count += 1;
      if (isNsf) g.nsfCount += 1; else g.nonNsfCount += 1;
    }
    const f = pcFraction(r['Price Change']);
    if (f != null) { g.sum += f; g.n += 1; }
  });
  const labels = [...map.keys()].filter(l => l !== '(blank)').sort((a, b) => a.localeCompare(b));
  if (map.has('(blank)')) labels.push('(blank)');
  const categories = labels.map(l => {
    const g = map.get(l);
    return { label: l, avg: g.n ? g.sum / g.n : null, count: g.count, nonNsfCount: g.nonNsfCount, nsfCount: g.nsfCount };
  });
  const totalSum = [...map.values()].reduce((a, g) => a + g.sum, 0);
  const totalN = [...map.values()].reduce((a, g) => a + g.n, 0);
  const totalCount = [...map.values()].reduce((a, g) => a + g.count, 0);
  const totalNonNsf = [...map.values()].reduce((a, g) => a + g.nonNsfCount, 0);
  const totalNsf = [...map.values()].reduce((a, g) => a + g.nsfCount, 0);
  const indexOf = {};
  categories.forEach((c, i) => { indexOf[c.label] = i; });
  return { categories, grand: { avg: totalN ? totalSum / totalN : null, count: totalCount, nonNsfCount: totalNonNsf, nsfCount: totalNsf }, indexOf };
}

// Build a summary data sheet: A=Inventory Number, B=Attribute7Value, C=blank,
// D=CS1, E=CS2, F=Big 3 Cost, G=Total Cost, H=Price Change (numeric %, for the pivot).
// Also materializes the grouped pivot result at K1:M.. (always-visible, correct numbers).
// Strict rule: only include rows with real price changes (not 0.00% or -0.00%).
function hasRealChange(r) {
  const pc = pcFraction(r['Price Change']);
  return pc != null && Math.abs(pc * 100) >= 0.005;
}

function buildSummarySheet(allRows) {
  // Filter out 0.00% / -0.00% Price Change rows from the A:H source data.
  const filtered = allRows.filter(hasRealChange);
  const totalCount = allRows.length;
  const filteredCount = filtered.length;
  const excludedCount = totalCount - filteredCount;

  const header = ['Inventory Number', 'Attribute7Value', '', 'CS1', 'CS2', 'Big 3 Cost', 'Total Cost', 'Price Change'];
  const aoa = [header];
  filtered.forEach(r => {
    aoa.push([
      r['Inventory Number'] != null ? r['Inventory Number'] : '',
      r['Attribute7Value'] != null ? r['Attribute7Value'] : '',
      '',
      r['CS1'], r['CS2'], r['Big 3 Cost'], r['Total Cost'],
      pcFraction(r['Price Change']),   // numeric fraction or null
    ]);
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Format Price Change (col H) cells as percentage where numeric.
  const pctFmt = '0.00%';
  for (let i = 1; i < aoa.length; i++) {
    const addr = XLSX.utils.encode_cell({ r: i, c: 7 });
    if (ws[addr] && typeof ws[addr].v === 'number') ws[addr].z = pctFmt;
  }

  fillColumnsYellow(ws, ['Total Cost', 'Price Change']);

  // Compute groups from FILTERED data only (meaningful averages like 3.32%).
  const groups = computeGroups(filtered);
  const pctFmtAvg = (ws2, startRow, col, count) => {
    for (let i = startRow; i < startRow + count; i++) {
      const a = XLSX.utils.encode_cell({ r: i, c: col });
      if (ws2[a] && typeof ws2[a].v === 'number') ws2[a].z = pctFmt;
    }
  };

  // Filter out categories with 0.00% average (strict: only include real changes).
  const hasChange = groups.categories.filter(g => g.avg != null && Math.abs(g.avg * 100) >= 0.005);

  // K1:M — Average/Count by Attribute7Value, sorted by COUNT ASCENDING.
  const asc = sortByCount(hasChange, 'asc');
  const blockK = [['Row Labels', 'Average of Price Change', 'Count of Inventory Number']];
  asc.forEach(g => blockK.push([g.label, g.avg, g.count]));
  blockK.push(['Grand Total', groups.grand.avg, groups.grand.count]);
  XLSX.utils.sheet_add_aoa(ws, blockK, { origin: { r: 0, c: 10 } }); // K1
  pctFmtAvg(ws, 1, 11, asc.length + 1);

  // N1:O — Non-NSF and NSF count breakdown (aligned with K:M rows).
  const blockNO = [['Count Non-NSF', 'Count NSF']];
  asc.forEach(g => blockNO.push([g.nonNsfCount, g.nsfCount]));
  blockNO.push([groups.grand.nonNsfCount, groups.grand.nsfCount]); // Grand Total row
  XLSX.utils.sheet_add_aoa(ws, blockNO, { origin: { r: 0, c: 13 } }); // N1

  // P = blank spacer (column 15)

  // Q1:S — same metrics, sorted by COUNT DESCENDING (shifted from old P:R).
  const desc = sortByCount(hasChange, 'desc');
  const blockQ = [['Row Labels', 'Average of Price Change', 'Count of Inventory Number']];
  desc.forEach(g => blockQ.push([g.label, g.avg, g.count]));
  XLSX.utils.sheet_add_aoa(ws, blockQ, { origin: { r: 0, c: 16 } }); // Q1
  pctFmtAvg(ws, 1, 17, desc.length);

  // Filter count note on the Summary sheet (below K:O table).
  const noteRow = blockK.length + 2;
  XLSX.utils.sheet_add_aoa(ws, [
    [`${filteredCount} of ${totalCount} SKUs shown (${excludedCount} with 0.00% change excluded)`],
  ], { origin: { r: noteRow, c: 10 } });

  return { ws, groups, dataRows: filteredCount, totalRows: totalCount, excludedRows: excludedCount };
}

// Print a bulleted summary to the console.
function logReport(label, rep) {
  console.log(`\n— ${label} —`);
  console.log(`  • Total Golden SKUs:               ${rep.no.totalSkus}`);
  console.log(`  • Total Price change:              ${fmtPct(rep.no.totalPriceChange)}`);
  console.log(`  • SKUs with price change:          ${rep.no.skusWithChange}`);
  console.log(`  • Price changes in affected SKUs:  ${fmtPct(rep.no.affectedPriceChange)}`);
  console.log(`  • Total Golden SKUs-NSF:           ${rep.nsf.totalSkus}`);
  console.log(`  • Total Price change-NSF:          ${fmtPct(rep.nsf.totalPriceChange)}`);
  console.log(`  • SKUs with price change-NSF:      ${rep.nsf.skusWithChange}`);
  console.log(`  • Price changes in affected-NSF:   ${fmtPct(rep.nsf.affectedPriceChange)}`);
}

function main() {
  console.log('KarParts360 Price Update — starting');
  console.log('Input folder :', CONFIG.INPUT_DIR);

  const { ca, price, partslink } = locateFiles(CONFIG.INPUT_DIR);

  console.log('  CA file        :', ca ? ca.name : '(none)');
  console.log('  Pricelist file :', price ? price.name : '(none)');
  console.log('  Partslink file :', partslink ? partslink.name : '(none)');

  if (!ca) throw new Error('No CA file found (filename must contain "CA").');
  if (!price) throw new Error('No Pricelist file found (filename must contain "Price").');
  if (!partslink) throw new Error('No Partslink file found (filename must contain "Partslink") — required for the Big 3 sheet.');

  const caData = readSheet(ca.full);
  const priceData = readSheet(price.full);
  const partslinkData = readSheet(partslink.full);
  if (!caData.length) throw new Error('CA file has no data rows.');

  console.log(`Rows — CA:${caData.length}  Price:${priceData.length}  Partslink:${partslinkData.length}`);

  // Detect supplier from pricelist filename.
  const supplier = detectSupplier(price.name);
  if (supplier) console.log(`Supplier detected: ${supplier}`);

  // Resolve headers: find "ItemID"/"Unit Price" etc. even if columns are reordered or renamed.
  console.log('Resolving headers...');
  resolveHeaders(priceData, partslinkData);

  // Preflight: warn (don't stop) about any missing required columns.
  console.log('Checking columns...');
  preflight('CA file', caData, [
    CONFIG.CA_INVENTORY, CONFIG.CA_SELLER_COST, CONFIG.CA_BIG3_FLAG, 'Attribute7Value',
    CONFIG.CS1.caMatch, CONFIG.CS2.caMatch, CONFIG.NSF.caMatch,
  ]);
  preflight('Pricelist file', priceData, [CONFIG.CS1.srcMatch, CONFIG.CS1.srcFetch]);
  preflight('Partslink file', partslinkData, [CONFIG.NSF.srcMatch, CONFIG.NSF.srcFetch]);

  const general = processRows(caData, priceData, partslinkData, false);
  const big3 = processRows(caData, priceData, partslinkData, true);

  // Build reports from the produced sheets.
  const reports = { general: buildReport(general), big3: buildReport(big3) };

  const wb = XLSX.utils.book_new();
  const wsGeneral = XLSX.utils.json_to_sheet(general);
  const wsBig3 = XLSX.utils.json_to_sheet(big3);
  // Highlight Total Cost (col X) and Price Change (col Y) yellow on both data sheets.
  fillColumnsYellow(wsGeneral, ['Total Cost', 'Price Change']);
  fillColumnsYellow(wsBig3, ['Total Cost', 'Price Change']);

  XLSX.utils.book_append_sheet(wb, wsGeneral, 'General');
  XLSX.utils.book_append_sheet(wb, reportSheet(reports.general, false), 'General reports'); // NSF removed
  const sumGeneral = buildSummarySheet(general);
  XLSX.utils.book_append_sheet(wb, sumGeneral.ws, 'General Summary');
  XLSX.utils.book_append_sheet(wb, wsBig3, 'Big 3');
  XLSX.utils.book_append_sheet(wb, reportSheet(reports.big3, true), 'Big 3 reports');       // NSF kept
  const sumBig3 = buildSummarySheet(big3);
  XLSX.utils.book_append_sheet(wb, sumBig3.ws, 'Big 3 Summary');

  if (!fs.existsSync(CONFIG.OUTPUT_DIR)) fs.mkdirSync(CONFIG.OUTPUT_DIR, { recursive: true });
  const mo = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const d = new Date();
  const dateLabel = `${mo[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  const outName = `Price Update ${dateLabel}.xlsx`;
  const outPath = path.join(CONFIG.OUTPUT_DIR, outName);
  try {
    XLSX.writeFile(wb, outPath);
  } catch (e) {
    if (e && (e.code === 'EBUSY' || e.code === 'EPERM' || e.code === 'EACCES')) {
      throw new Error(`Could not write "${outName}". It may be open in Excel — please close it and run again.`);
    }
    throw e;
  }

  // Build the Mission Control HTML dashboard (uses FILTERED data for cards + pivots).
  const generalFiltered = general.filter(hasRealChange);
  const big3Filtered = big3.filter(hasRealChange);
  const filteredReports = { general: buildReport(generalFiltered), big3: buildReport(big3Filtered) };

  const skuCols = ['Inventory Number', 'Attribute7Value', 'CS1', 'CS2', 'Big 3 Cost', 'Total Cost', 'Price Change'];
  const skuRows = (rows) => rows.filter(hasRealChange).map(r => skuCols.map(c => r[c] != null ? r[c].toString() : ''));
  const htmlPath = path.join(CONFIG.OUTPUT_DIR, `Price Update Dashboard ${dateLabel}.html`);
  try {
    fs.writeFileSync(htmlPath, buildDashboardHtml({
      date: dateLabel,
      supplier: supplier,
      reports: filteredReports,
      allReports: { general: reports.general, big3: reports.big3 },
      pivots: { general: sumGeneral.groups, big3: sumBig3.groups },
      skus: { general: skuRows(general), big3: skuRows(big3) },
      filterInfo: {
        general: { shown: sumGeneral.dataRows, total: sumGeneral.totalRows, excluded: sumGeneral.excludedRows },
        big3: { shown: sumBig3.dataRows, total: sumBig3.totalRows, excluded: sumBig3.excludedRows },
      },
    }), 'utf8');
  } catch (e) {
    console.warn('NOTE: could not write the HTML dashboard (', e.message, ').');
  }

  console.log('\nDone. Output   :', outPath);
  console.log('Dashboard      :', htmlPath);
  console.log(`Filter         : General ${sumGeneral.dataRows}/${sumGeneral.totalRows} SKUs (${sumGeneral.excludedRows} with 0.00% excluded)`);
  console.log(`                 Big 3   ${sumBig3.dataRows}/${sumBig3.totalRows} SKUs (${sumBig3.excludedRows} with 0.00% excluded)`);

  // Warn-but-continue summary of any data issues encountered.
  const w = warnings;
  if (w.missingCols.length || w.badSellerCost || w.badCS || w.badPartslink) {
    console.log('\n⚠  Data notes (file still produced):');
    w.missingCols.forEach(m => console.log(`   - ${m.label}: missing ${m.missing.join(', ')}`));
    if (w.badSellerCost) console.log(`   - ${w.badSellerCost} row(s) had a non-numeric Seller Cost (treated as blank).`);
    if (w.badCS) console.log(`   - ${w.badCS} pricelist lookup value(s) were non-numeric (treated as blank).`);
    if (w.badPartslink) console.log(`   - ${w.badPartslink} Partslink cost value(s) were non-numeric (treated as 0).`);
  } else {
    console.log('\nNo data issues detected.');
  }

  logReport('General', reports.general);
  logReport('Big 3', reports.big3);
}

try {
  main();
} catch (err) {
  console.error('\nERROR:', err.message);
  process.exit(1);
}
