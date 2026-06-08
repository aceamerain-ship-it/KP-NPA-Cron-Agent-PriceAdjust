/* pivot.js — inject native PivotTable (no chart) into .xlsx Summary sheets.
   K1:M live PivotTable + P1:R static table. Chart lives in the HTML dashboard. */
const fs = require('fs');
const JSZip = require('jszip');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FIELD_NAMES = ['Inventory Number','Attribute7Value','Field3','CS1','CS2','Big 3 Cost','Total Cost','Price Change'];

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

function pivotCacheDefinition(groups, sheetName, records) {
  const labels = groups.categories.map(g => g.label === '(blank)' ? null : g.label);
  const items = labels.map(l => l === null ? '<m/>' : '<s v="' + esc(l) + '"/>').join('');
  const blank = labels.some(l => l === null) ? ' containsBlank="1"' : '';
  const n = records.length;
  const pcs = records.map(r => r.pc).filter(v => v != null);
  const hasNum = pcs.length > 0;
  const anyBlankInv = records.some(r => r.inv == null);
  const minMax = hasNum ? ' minValue="' + Math.min(...pcs) + '" maxValue="' + Math.max(...pcs) + '"' : '';
  const fields = FIELD_NAMES.map((nm, i) => {
    if (i === 0) return '<cacheField name="' + esc(nm) + '" numFmtId="0"><sharedItems' + (anyBlankInv ? ' containsBlank="1"' : '') + '/></cacheField>';
    if (i === 1) return '<cacheField name="' + esc(nm) + '" numFmtId="0"><sharedItems' + blank + ' count="' + labels.length + '">' + items + '</sharedItems></cacheField>';
    if (i === 2) return '<cacheField name="' + esc(nm) + '" caption="' + esc(nm) + '" numFmtId="0"><sharedItems containsBlank="1"/></cacheField>';
    if (i === 7) return '<cacheField name="' + esc(nm) + '" numFmtId="0"><sharedItems containsString="0" containsBlank="1"' + (hasNum ? ' containsNumber="1"' + minMax : '') + '/></cacheField>';
    return '<cacheField name="' + esc(nm) + '" numFmtId="0"><sharedItems containsBlank="1"/></cacheField>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<pivotCacheDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1" refreshedBy="KarParts360" createdVersion="8" refreshedVersion="8" minRefreshableVersion="3" recordCount="' + n + '">' +
    '<cacheSource type="worksheet"><worksheetSource ref="A1:H' + (n + 1) + '" sheet="' + esc(sheetName) + '"/></cacheSource>' +
    '<cacheFields count="8">' + fields + '</cacheFields></pivotCacheDefinition>';
}

function pivotCacheRecords(records) {
  const rows = records.map(rec => {
    const f0 = rec.inv == null ? '<m/>' : '<s v="' + esc(rec.inv) + '"/>';
    const f1 = '<x v="' + rec.idx + '"/>';
    const f7 = rec.pc == null ? '<m/>' : '<n v="' + rec.pc + '"/>';
    return '<r>' + f0 + f1 + '<m/><m/><m/><m/><m/>' + f7 + '</r>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<pivotCacheRecords xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" count="' + records.length + '">' + rows + '</pivotCacheRecords>';
}

function pivotTableXml(groups, name, cacheId) {
  const n = groups.categories.length;
  const loc = 'K1:M' + (n + 2);
  const ordered = sortByCount(groups.categories, 'asc');
  const itemRefs = ordered.map(o => '<item x="' + o._i + '"/>').join('') + '<item t="default"/>';
  const rowItems = ordered.map((o, k) => k === 0 ? '<i><x/></i>' : '<i><x v="' + k + '"/></i>').join('') + '<i t="grand"><x/></i>';
  const pivotFields = FIELD_NAMES.map((nm, i) => {
    if (i === 0 || i === 7) return '<pivotField dataField="1" showAll="0"/>';
    if (i === 1) return '<pivotField axis="axisRow" showAll="0"><items count="' + (n + 1) + '">' + itemRefs + '</items></pivotField>';
    return '<pivotField showAll="0"/>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<pivotTableDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" name="' + esc(name) + '" cacheId="' + cacheId + '" applyNumberFormats="0" applyBorderFormats="0" applyFontFormats="0" applyPatternFormats="0" applyAlignmentFormats="0" applyWidthHeightFormats="1" dataCaption="Values" updatedVersion="8" minRefreshableVersion="3" useAutoFormatting="1" itemPrintTitles="1" createdVersion="8" indent="0" outline="1" outlineData="1" multipleFieldFilters="0">' +
    '<location ref="' + loc + '" firstHeaderRow="0" firstDataRow="1" firstDataCol="1"/>' +
    '<pivotFields count="8">' + pivotFields + '</pivotFields>' +
    '<rowFields count="1"><field x="1"/></rowFields>' +
    '<rowItems count="' + (n + 1) + '">' + rowItems + '</rowItems>' +
    '<colFields count="1"><field x="-2"/></colFields>' +
    '<colItems count="2"><i><x/></i><i i="1"><x v="1"/></i></colItems>' +
    '<dataFields count="2"><dataField name="Average of Price Change" fld="7" subtotal="average" baseField="1" baseItem="0"/><dataField name="Count of Inventory Number" fld="0" subtotal="count" baseField="0" baseItem="0"/></dataFields>' +
    '<pivotTableStyleInfo name="PivotStyleMedium4" showRowHeaders="1" showColHeaders="1" showRowStripes="0" showColStripes="0" showLastColumn="1"/>' +
    '<extLst><ext xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main" uri="{962EF5D1-5CA2-4c93-8EF4-DBF5C05439D2}"><x14:pivotTableDefinition xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main" hideValuesRow="1"/></ext></extLst>' +
    '</pivotTableDefinition>';
}

function sheetPathFor(wbXml, relsXml, name) {
  const tag = [...wbXml.matchAll(/<sheet[^>]*\/>/g)].map(x => x[0]).find(t => t.includes('name="' + name + '"'));
  if (!tag) throw new Error('sheet not found: ' + name);
  const rid = (tag.match(/r:id="([^"]+)"/) || [])[1];
  const rm = relsXml.match(new RegExp('Relationship[^>]*Id="' + rid + '"[^>]*Target="([^"]+)"'));
  if (!rm) throw new Error('rel not found for ' + name);
  return 'xl/' + rm[1].replace(/^\//, '');
}

async function injectPivots(xlsxPath, configs) {
  const zip = await JSZip.loadAsync(fs.readFileSync(xlsxPath));
  let contentTypes = await zip.file('[Content_Types].xml').async('string');
  let workbook = await zip.file('xl/workbook.xml').async('string');
  let workbookRels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  let maxRid = Math.max(0, ...[...workbookRels.matchAll(/Id="rId(\d+)"/g)].map(m => +m[1]));
  const ctOverrides = [], pivotCacheEntries = [], definedNames = [];

  for (let k = 0; k < configs.length; k++) {
    const cfg = configs[k];
    const idx = k + 1, cacheId = idx, pivotName = 'PivotTable' + idx;
    if (!cfg.groups || !cfg.groups.categories.length || !cfg.records || !cfg.records.length) {
      console.warn('  Skipping pivot for "' + cfg.sheetName + '" (no data).'); continue;
    }
    const sheetPath = sheetPathFor(workbook, workbookRels, cfg.sheetName);
    const sheetFile = sheetPath.split('/').pop();

    zip.file('xl/pivotCache/pivotCacheDefinition' + idx + '.xml', pivotCacheDefinition(cfg.groups, cfg.sheetName, cfg.records));
    zip.file('xl/pivotCache/pivotCacheRecords' + idx + '.xml', pivotCacheRecords(cfg.records));
    zip.file('xl/pivotCache/_rels/pivotCacheDefinition' + idx + '.xml.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotCacheRecords" Target="pivotCacheRecords' + idx + '.xml"/></Relationships>');
    zip.file('xl/pivotTables/pivotTable' + idx + '.xml', pivotTableXml(cfg.groups, pivotName, cacheId));
    zip.file('xl/pivotTables/_rels/pivotTable' + idx + '.xml.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotCacheDefinition" Target="../pivotCache/pivotCacheDefinition' + idx + '.xml"/></Relationships>');

    var relPath = 'xl/worksheets/_rels/' + sheetFile + '.rels';
    var sheetRels = zip.file(relPath) ? await zip.file(relPath).async('string')
      : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    var sMax = Math.max(0, ...[...sheetRels.matchAll(/Id="rId(\d+)"/g)].map(m => +m[1]));
    var pivRid = 'rId' + (sMax + 1);
    sheetRels = sheetRels.replace('</Relationships>',
      '<Relationship Id="' + pivRid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotTable" Target="../pivotTables/pivotTable' + idx + '.xml"/></Relationships>');
    zip.file(relPath, sheetRels);

    definedNames.push('<definedName name="_xlnm._FilterDatabase" localSheetId="' + cfg.localSheetId + '" hidden="1">\'' + esc(cfg.sheetName) + '\'!$P$1:$R$' + (cfg.groups.categories.length + 1) + '</definedName>');
    ctOverrides.push(
      '<Override PartName="/xl/pivotCache/pivotCacheDefinition' + idx + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheDefinition+xml"/>',
      '<Override PartName="/xl/pivotCache/pivotCacheRecords' + idx + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheRecords+xml"/>',
      '<Override PartName="/xl/pivotTables/pivotTable' + idx + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.pivotTable+xml"/>');
    maxRid += 1;
    pivotCacheEntries.push('<pivotCache cacheId="' + cacheId + '" r:id="rId' + maxRid + '"/>');
    workbookRels = workbookRels.replace('</Relationships>',
      '<Relationship Id="rId' + maxRid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotCacheDefinition" Target="pivotCache/pivotCacheDefinition' + idx + '.xml"/></Relationships>');
  }

  contentTypes = contentTypes.replace('</Types>', ctOverrides.join('') + '</Types>');
  if (!/<pivotCaches>/.test(workbook)) {
    var dn = definedNames.length ? '<definedNames>' + definedNames.join('') + '</definedNames>' : '';
    var pc = '<pivotCaches>' + pivotCacheEntries.join('') + '</pivotCaches>';
    if (/<calcPr[^>]*/.test(workbook)) {
      workbook = workbook.replace(/<calcPr/, dn + '<calcPr');
      workbook = workbook.replace(/(<calcPr[^>]*\/>|<\/calcPr>)/, '$1' + pc);
    } else {
      workbook = workbook.replace('</sheets>', '</sheets>' + dn + pc);
    }
  }
  zip.file('xl/workbook.xml', workbook);
  zip.file('xl/_rels/workbook.xml.rels', workbookRels);
  fs.writeFileSync(xlsxPath, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

module.exports = { injectPivots, sortByCount };
