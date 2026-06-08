/* dashboard.js — Mission Control HTML dashboard (clean build).
   KarParts360 branding. No duplicate reports. 900px charts. */

function buildDashboardHtml(data) {
  var D = JSON.stringify(data);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>KarParts360 Dashboard${data.supplier ? ' — '+data.supplier : ''}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f0f2f5;color:#1a1a2e}
.header{background:linear-gradient(135deg,#1a1a2e 0%,#2d2d4e 100%);padding:18px 28px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.header img{height:22px}.header h1{color:#f8b133;font-size:20px;font-weight:700}
.header .badge{background:#f8b133;color:#1a1a2e;padding:3px 12px;border-radius:12px;font-size:11px;font-weight:700}
.header .date{color:rgba(255,255,255,.6);font-size:12px;margin-left:auto}
.tabs{display:flex;background:#1a1a2e;padding:0 28px;gap:2px}
.tab{padding:10px 22px;color:rgba(255,255,255,.6);cursor:pointer;border:none;background:none;font-size:13px;font-weight:600;border-bottom:3px solid transparent;transition:.2s}
.tab:hover{color:#fff}.tab.active{color:#f8b133;border-bottom-color:#f8b133}
.content{max-width:1400px;margin:0 auto;padding:24px}
.pane{display:none}.pane.active{display:block}
.panel{background:#fff;border-radius:10px;box-shadow:0 1px 4px rgba(0,0,0,.06);margin-bottom:18px;overflow:hidden}
.panel-hdr{display:flex;align-items:center;padding:14px 18px;cursor:pointer;user-select:none;gap:8px;background:#fafafa;border-bottom:1px solid #eee}
.panel-hdr h3{font-size:13px;font-weight:700;flex:1}.panel-hdr .chev{transition:transform .2s;font-size:14px;color:#999}
.panel-hdr.collapsed .chev{transform:rotate(-90deg)}.panel-body{padding:16px 20px}.panel-body.hidden{display:none}
.section-title{font-size:14px;font-weight:700;color:#1a1a2e;margin:24px 0 10px;padding-bottom:6px;border-bottom:2px solid #f8b133}
.report-block{font-size:13px;line-height:2;color:#1a1a2e;margin-bottom:4px}
.report-block b{color:#1a1a2e}.report-label{font-size:15px;font-weight:700;color:#f8b133;margin-bottom:8px}
.filter-note{font-size:11px;color:#888;margin-top:8px;padding-top:8px;border-top:1px solid #eee}
table.pivot{width:100%;border-collapse:collapse;font-size:12px}
table.pivot th{background:#f8b133;color:#fff;text-align:left;padding:8px 12px;cursor:pointer;user-select:none;white-space:nowrap}
table.pivot th:hover{background:#e09a1a}
table.pivot th.asc::after{content:' \\25B2';opacity:.7}table.pivot th.desc::after{content:' \\25BC';opacity:.7}
table.pivot td{padding:7px 12px;border-bottom:1px solid #f0f0f0}
table.pivot td:nth-child(n+2){text-align:right}
table.pivot tr:hover td{background:#fef9ee}
table.pivot tr.grand td{font-weight:700;background:#fafafa;border-top:2px solid #f8b133}
.up-text{color:#27ae60}.down-text{color:#e74c3c}
.tooltip{position:fixed;background:#1a1a2e;color:#fff;padding:6px 10px;border-radius:6px;font-size:11px;pointer-events:none;display:none;z-index:99;white-space:nowrap}
.btn-row{display:flex;gap:10px;margin-top:16px;flex-wrap:wrap}
.btn{padding:8px 16px;border:none;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;transition:.15s}
.btn-outline{background:#fff;color:#f8b133;border:1.5px solid #f8b133}.btn-outline:hover{background:#fef9ee}
.grid-2{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:18px}
.grid-2 .col{background:#fff;border-radius:10px;padding:18px;box-shadow:0 1px 4px rgba(0,0,0,.06)}
.grid-2 .col h3{font-size:14px;font-weight:700;margin-bottom:4px;color:#f8b133}
.grid-2 .col .desc{font-size:10px;color:#888;margin-bottom:10px;line-height:1.4}
.grid-2 .col .row{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #f5f5f5;font-size:13px}
.grid-2 .col .row .k{color:#666}.grid-2 .col .row .v{font-weight:600}
.chart-ctrl{display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:10px 0;font-size:12px}
.chart-ctrl select{padding:4px 8px;border:1px solid #ddd;border-radius:4px;font-size:12px}
.view-sw{display:inline-flex;border:1px solid #ddd;border-radius:4px;overflow:hidden}
.view-sw button{padding:5px 12px;border:none;background:#fff;cursor:pointer;font-size:11px;font-weight:600;color:#666}
.view-sw button.active{background:#f8b133;color:#fff}
.filter-row{display:flex;flex-wrap:wrap;gap:6px;padding:6px 0;font-size:11px}
.filter-row label{display:flex;align-items:center;gap:3px;cursor:pointer;padding:2px 6px;background:#f5f5f5;border-radius:4px}
.grand-line{font-size:12px;font-weight:700;padding:8px 0;color:#1a1a2e;border-top:1px solid #eee;margin-top:8px}
@media(max-width:720px){.grid-2{grid-template-columns:1fr}}
</style></head><body>
<div class="header">
  <img src="https://www.karparts360.com/var/images/logo/163.30/public/images/simplecms/logo_Company_logo_desktop_version_2.png" alt="" onerror="this.style.display='none'">
  <h1>Price Update Dashboard</h1>
  <span id="sBadge" class="badge" style="display:none"></span>
  <span class="date" id="dateLabel"></span>
</div>
<div class="tabs" id="tabs"></div>
<div class="content" id="content"></div>
<div class="tooltip" id="tip"></div>
<script>
var DATA=${D};
var $=function(s){return document.querySelector(s)};
var $$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var pct=function(n){return n==null?'\\u2014':(n*100).toFixed(2)+'%'};
var rpt=function(n){return n==null?'\\u2014':n.toFixed(2)+'%'};
var dir=function(n){return n==null||n===0?'flat':n>0?'up':'down'};
var dirLabel=function(n){return n==null||n===0?' in price':n>0?' increase in price':' decrease in price'};
var nonZero=function(c){return c.filter(function(g){return g.avg!=null&&Math.abs(g.avg*100)>=0.005})};
var COLORS=['#f8b133','#34495e','#e67e22','#2980b9','#27ae60','#8e44ad','#c0392b','#16a085','#d35400','#2c3e50','#7f8c8d','#f39c12'];
$('#dateLabel').textContent=DATA.date;
if(DATA.supplier){var b=$('#sBadge');b.textContent=DATA.supplier;b.style.display='';}
var tabDefs=[{id:'overview',label:'Overview'},{id:'general',label:'General'},{id:'big3',label:'Big 3'}];
$('#tabs');tabDefs.forEach(function(t){var b=document.createElement('button');b.className='tab'+(t.id==='overview'?' active':'');b.textContent=t.label;b.setAttribute('data-tab',t.id);$('#tabs').appendChild(b)});
var content=$('#content');

// ---- MERGED SUMMARY PANEL (text report + filter info, one clean panel per tab) ----
function summaryPanel(key,includeNsf){
  var all=DATA.allReports&&DATA.allReports[key];
  var fi=DATA.filterInfo&&DATA.filterInfo[key];
  if(!all)return'';
  var supplier=DATA.supplier||'Price Update';
  var m=all.no;
  var h='<div class="panel" style="border-left:4px solid #f8b133"><div class="panel-body">';
  h+='<div class="report-label">'+supplier+(key==='big3'?' (Big 3)':'')+'</div>';
  h+='<div class="report-block">';
  h+='1. Total Golden SKUs (All) \\u2013 <b>'+m.totalSkus.toLocaleString()+' SKUs</b><br>';
  h+='&nbsp;&nbsp;&nbsp;Total Golden SKUs (With Price Changes) \\u2013 <b>'+m.skusWithChange.toLocaleString()+' SKUs</b><br>';
  h+='2. Total Price change \\u2013 <b>'+rpt(m.totalPriceChange)+dirLabel(m.totalPriceChange)+'</b><br>';
  h+='3. How many golden SKUs have price change \\u2013 <b>'+m.skusWithChange.toLocaleString()+' SKUs</b><br>';
  h+='4. Price change in affected SKUs \\u2013 <b>'+rpt(m.affectedPriceChange)+dirLabel(m.affectedPriceChange)+'</b>';
  h+='</div>';
  if(includeNsf&&all.nsf){var n=all.nsf;
    h+='<div class="report-label" style="margin-top:14px">'+supplier.toUpperCase()+' NSF</div>';
    h+='<div class="report-block">';
    h+='1. Total Golden SKUs (All) \\u2013 <b>'+n.totalSkus.toLocaleString()+' SKUs</b><br>';
    h+='&nbsp;&nbsp;&nbsp;Total Golden SKUs (With Price Changes) \\u2013 <b>'+n.skusWithChange.toLocaleString()+' SKUs</b><br>';
    h+='2. Total Price change \\u2013 <b>'+rpt(n.totalPriceChange)+dirLabel(n.totalPriceChange)+'</b><br>';
    h+='3. How many golden SKUs have price change \\u2013 <b>'+n.skusWithChange.toLocaleString()+' SKUs</b><br>';
    h+='4. Price change in affected SKUs \\u2013 <b>'+rpt(n.affectedPriceChange)+dirLabel(n.affectedPriceChange)+'</b>';
    h+='</div>';
  }
  if(fi){h+='<div class="filter-note">Showing '+fi.shown+' of '+fi.total+' SKUs ('+fi.excluded+' with 0.00% change excluded)</div>';}
  h+='</div></div>';
  return h;
}

// ---- COLLAPSIBLE PIVOT TABLE ----
var pivotId=0;
function pivotPanel(title,groups){
  var pid='piv'+(pivotId++);var cats=nonZero(groups.categories.slice());var grand=groups.grand;
  var sortCol='count',sortDir='desc';
  function sorted(){var arr=cats.slice();arr.sort(function(a,b){if(a.label==='(blank)')return 1;if(b.label==='(blank)')return -1;var va=sortCol==='label'?a.label:sortCol==='avg'?(a.avg||0):a.count;var vb=sortCol==='label'?b.label:sortCol==='avg'?(b.avg||0):b.count;if(typeof va==='string')return sortDir==='asc'?va.localeCompare(vb):vb.localeCompare(va);return sortDir==='asc'?va-vb:vb-va});return arr}
  function render(){
    var s=sorted();var h='<table class="pivot"><thead><tr><th data-col="label" class="'+(sortCol==='label'?sortDir:'')+'">Row Labels</th><th data-col="avg" class="'+(sortCol==='avg'?sortDir:'')+'">Average of Price Change</th><th data-col="count" class="'+(sortCol==='count'?sortDir:'')+'">Count</th><th>Non-NSF</th><th>NSF</th></tr></thead><tbody>';
    s.forEach(function(g){var d=dir(g.avg);h+='<tr><td>'+g.label+'</td><td class="'+(d==='up'?'up-text':d==='down'?'down-text':'')+'">'+pct(g.avg)+'</td><td>'+g.count+'</td><td>'+(g.nonNsfCount||0)+'</td><td>'+(g.nsfCount||0)+'</td></tr>'});
    h+='<tr class="grand"><td>Grand Total</td><td>'+pct(grand.avg)+'</td><td>'+grand.count+'</td><td>'+(grand.nonNsfCount||0)+'</td><td>'+(grand.nsfCount||0)+'</td></tr></tbody></table>';
    var el=document.getElementById('tbody-'+pid);if(el){el.innerHTML=h;el.querySelectorAll('th[data-col]').forEach(function(th){th.setAttribute('data-pivid',pid)})}
  }
  window['pvRender_'+pid]=render;window['pvState_'+pid]={sortCol:sortCol,sortDir:sortDir,setSortCol:function(c){if(sortCol===c)sortDir=sortDir==='asc'?'desc':'asc';else{sortCol=c;sortDir=c==='label'?'asc':'desc'};render()}};
  setTimeout(render,0);
  return '<div class="panel"><div class="panel-hdr"><h3>'+title+'</h3><span class="chev">&#9660;</span></div><div class="panel-body"><div id="tbody-'+pid+'"></div></div></div>';
}

// ---- INTERACTIVE CHART (900px) ----
var chartWidgets={};var cwId=0;
function chartWidget(groups){
  var id='cw'+(cwId++);var allCats=nonZero(groups.categories.slice());var grand=groups.grand;
  var state={filter:{},sort:'count-desc',showLabels:false,view:'bar'};
  allCats.forEach(function(g){state.filter[g.label]=true});
  chartWidgets[id]=state;
  function getVisible(){
    var vis=allCats.filter(function(g){return state.filter[g.label]});
    var p=state.sort.split('-');var col=p[0],d=p[1];
    vis.sort(function(a,b){if(a.label==='(blank)')return 1;if(b.label==='(blank)')return -1;var va=col==='count'?a.count:col==='avg'?(a.avg||0):a.label;var vb=col==='count'?b.count:col==='avg'?(b.avg||0):b.label;if(typeof va==='string')return d==='asc'?va.localeCompare(vb):vb.localeCompare(va);return d==='asc'?va-vb:vb-va});
    return vis;
  }
  function renderBar(vis){
    var W=900,H=340,pL=44,pR=12,pT=14,pB=90;var n=vis.length||1;var maxC=Math.max(1,Math.max.apply(null,vis.map(function(c){return c.count})));
    var bw=(W-pL-pR)/n;var svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="max-width:900px"><line x1="'+pL+'" y1="'+(H-pB)+'" x2="'+(W-pR)+'" y2="'+(H-pB)+'" stroke="#ddd"/>';
    vis.forEach(function(c,i){
      var x=pL+i*bw;var h=(c.count/maxC)*(H-pB-pT);var y=H-pB-h;
      var ah=Math.min(Math.abs((c.avg||0)*100)/(maxC>0?maxC:1)*(H-pB-pT)*5,H-pB-pT);var ay=(c.avg||0)>=0?H-pB-ah:H-pB;
      svg+='<rect x="'+(x+bw*.1)+'" y="'+ay+'" width="'+(bw*.35)+'" height="'+Math.max(ah,1)+'" fill="#34495e" rx="2" data-tip="'+c.label+' \\u2014 Avg: '+pct(c.avg)+'"/>';
      svg+='<rect x="'+(x+bw*.5)+'" y="'+y+'" width="'+(bw*.35)+'" height="'+Math.max(h,1)+'" fill="#f8b133" rx="2" data-tip="'+c.label+' \\u2014 Count: '+c.count+' (Non-NSF: '+(c.nonNsfCount||0)+', NSF: '+(c.nsfCount||0)+')"/>';
      if(state.showLabels){svg+='<text x="'+(x+bw*.27)+'" y="'+(ay-4)+'" font-size="9" text-anchor="middle" fill="#34495e">'+pct(c.avg)+'</text>';svg+='<text x="'+(x+bw*.67)+'" y="'+(y-4)+'" font-size="9" text-anchor="middle" fill="#b8860b">'+c.count+'</text>';}
      svg+='<text x="'+(x+bw/2)+'" y="'+(H-pB+14)+'" font-size="10" text-anchor="end" transform="rotate(-40 '+(x+bw/2)+' '+(H-pB+14)+')" fill="#666">'+c.label+'</text>';
    });
    svg+='<rect x="'+(W-220)+'" y="4" width="10" height="10" fill="#34495e" rx="1"/><text x="'+(W-205)+'" y="13" font-size="10" fill="#666">Avg Price Change</text>';
    svg+='<rect x="'+(W-220)+'" y="20" width="10" height="10" fill="#f8b133" rx="1"/><text x="'+(W-205)+'" y="29" font-size="10" fill="#666">Count of Inventory</text>';
    return svg+'</svg>';
  }
  function renderPie(vis){
    var total=vis.reduce(function(a,c){return a+c.count},0)||1;
    var W=600,H=360,cx=200,cy=180,r=150;var angle=-Math.PI/2;
    var svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="max-width:600px">';
    vis.forEach(function(c,i){
      var slice=c.count/total*Math.PI*2;var x1=cx+r*Math.cos(angle);var y1=cy+r*Math.sin(angle);
      angle+=slice;var x2=cx+r*Math.cos(angle);var y2=cy+r*Math.sin(angle);
      var large=slice>Math.PI?1:0;var col=COLORS[i%COLORS.length];
      svg+='<path d="M '+cx+','+cy+' L '+x1.toFixed(1)+','+y1.toFixed(1)+' A '+r+','+r+' 0 '+large+',1 '+x2.toFixed(1)+','+y2.toFixed(1)+' Z" fill="'+col+'" data-tip="'+c.label+': '+c.count+' ('+pct(c.avg)+')"/>';
      svg+='<rect x="'+(W-180)+'" y="'+(10+i*20)+'" width="10" height="10" fill="'+col+'" rx="1"/><text x="'+(W-165)+'" y="'+(19+i*20)+'" font-size="11" fill="#666">'+c.label+' ('+c.count+')</text>';
    });
    return svg+'</svg>';
  }
  function renderTable(vis){
    var h='<table class="pivot"><thead><tr><th>Row Labels</th><th>Avg Price Change</th><th>Count</th><th>Non-NSF</th><th>NSF</th></tr></thead><tbody>';
    vis.forEach(function(c){h+='<tr><td>'+c.label+'</td><td>'+pct(c.avg)+'</td><td>'+c.count+'</td><td>'+(c.nonNsfCount||0)+'</td><td>'+(c.nsfCount||0)+'</td></tr>'});
    h+='<tr class="grand"><td>Grand Total</td><td>'+pct(grand.avg)+'</td><td>'+grand.count+'</td><td>'+(grand.nonNsfCount||0)+'</td><td>'+(grand.nsfCount||0)+'</td></tr></tbody></table>';
    return h;
  }
  function render(){
    var el=document.getElementById('chartarea-'+id);if(!el)return;
    var vis=getVisible();
    if(state.view==='bar')el.innerHTML=renderBar(vis);
    else if(state.view==='pie')el.innerHTML=renderPie(vis);
    else el.innerHTML=renderTable(vis);
    var gt=document.getElementById('gt-'+id);
    if(gt)gt.innerHTML='Grand Total (all data): Avg '+pct(grand.avg)+' | Count '+grand.count+' (Non-NSF: '+(grand.nonNsfCount||0)+', NSF: '+(grand.nsfCount||0)+')';
    document.querySelectorAll('[data-cwview][data-cwid="'+id+'"]').forEach(function(b){b.className=b.getAttribute('data-cwview')===state.view?'active':''});
  }
  window['cwRender_'+id]=render;window['cwState_'+id]=state;
  setTimeout(render,0);
  var sortOpts='<option value="count-desc">Count \\u2193</option><option value="count-asc">Count \\u2191</option><option value="avg-desc">Avg \\u2193</option><option value="avg-asc">Avg \\u2191</option><option value="label-asc">A-Z</option>';
  var filters='';allCats.forEach(function(g){filters+='<label><input type="checkbox" checked data-cwfilter="'+g.label+'" data-cwid="'+id+'"> '+g.label+' ('+g.count+')</label>'});
  return '<div class="panel"><div class="panel-hdr"><h3>Interactive Chart</h3><span class="chev">&#9660;</span></div><div class="panel-body">'+
    '<div class="chart-ctrl">'+
    '<label>Sort: <select data-cwsort data-cwid="'+id+'">'+sortOpts+'</select></label>'+
    '<label><input type="checkbox" data-cwlabels data-cwid="'+id+'"> Value labels</label>'+
    '<span class="view-sw"><button data-cwview="bar" data-cwid="'+id+'" class="active">Bar</button><button data-cwview="pie" data-cwid="'+id+'">Pie</button><button data-cwview="table" data-cwid="'+id+'">Table</button></span>'+
    '</div>'+
    '<div class="filter-row">'+filters+'</div>'+
    '<div id="chartarea-'+id+'"></div>'+
    '<div class="grand-line" id="gt-'+id+'"></div>'+
    '</div></div>';
}

// ---- EXPORT ----
function doExport(key,type){
  var headers,rows;
  if(type==='pivot'){headers=['Row Labels','Average of Price Change','Count','Non-NSF','NSF'];rows=nonZero(DATA.pivots[key].categories).map(function(g){return[g.label,pct(g.avg),g.count,g.nonNsfCount||0,g.nsfCount||0]});var gr=DATA.pivots[key].grand;rows.push(['Grand Total',pct(gr.avg),gr.count,gr.nonNsfCount||0,gr.nsfCount||0])}
  else{headers=['Inventory Number','Attribute7Value','CS1','CS2','Big 3 Cost','Total Cost','Price Change'];rows=DATA.skus[key]}
  var csv=headers.join(',')+('\\n');rows.forEach(function(r){csv+=r.map(function(c){var s=String(c==null?'':c);return s.indexOf(',')>=0?'"'+s+'"':s}).join(',')+('\\n')});
  var blob=new Blob([csv],{type:'text/csv'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=key+'_'+type+'.csv';a.click();
}

// ---- BUILD SECTION (General / Big 3 tab) ----
function buildSection(key,label,includeNsf){
  var grp=DATA.pivots[key];
  var html=summaryPanel(key,includeNsf);
  html+='<div class="section-title">Chart by Attribute7Value</div>';
  html+=chartWidget(grp);
  html+='<div class="section-title">Pivot Table</div>';
  html+=pivotPanel(label+' \\u2014 Avg Price Change & Count',grp);
  html+='<div class="btn-row"><button class="btn btn-outline" data-export="'+key+'-pivot">Export Pivot CSV</button><button class="btn btn-outline" data-export="'+key+'-skus">Export All SKUs CSV</button></div>';
  return html;
}

// ---- BUILD OVERVIEW (redesigned: compact, no duplicates) ----
function buildOverview(){
  var row=function(k,v){return'<div class="row"><span class="k">'+k+'</span><span class="v">'+v+'</span></div>'};
  var all=DATA.allReports||{};var html='';

  // 1. Summary Reports (one for General, one for Big 3)
  html+=summaryPanel('general',false);
  html+=summaryPanel('big3',true);

  // 2. Non-NSF vs NSF Breakdown
  function nsfCol(title,desc,metrics){
    var h='<div class="col"><h3>'+title+'</h3><div class="desc">'+desc+'</div>';
    if(metrics&&metrics.totalSkus>0){h+=row('Total SKUs',metrics.totalSkus)+row('Price Change',rpt(metrics.totalPriceChange))+row('SKUs w/ Change',metrics.skusWithChange)+row('Affected Avg',rpt(metrics.affectedPriceChange))}
    else{h+='<div style="font-size:11px;color:#999;padding:6px 0">No SKUs in this group</div>'}
    return h+'</div>';
  }
  html+='<div class="section-title">General \\u2014 Non-NSF vs NSF</div>';
  html+='<div class="grid-2">';
  html+=nsfCol('Non-NSF','Attribute6Value = blank or \\'No\\'. Standard parts.',all.general?all.general.no:null);
  html+=nsfCol('NSF','Attribute6Value = \\'Yes\\'. NSF-sourced parts.',all.general?all.general.nsf:null);
  html+='</div>';
  html+='<div class="section-title">Big 3 \\u2014 Non-NSF vs NSF</div>';
  html+='<div class="grid-2">';
  html+=nsfCol('Non-NSF','Same cost logic as General for Non-NSF parts.',all.big3?all.big3.no:null);
  html+=nsfCol('NSF','Big 3 cost from Partslink (min-cost-wins).',all.big3?all.big3.nsf:null);
  html+='</div>';

  // 3. Count-descending tables with Non-NSF/NSF columns
  function descTable(title,groups,desc){
    var cats=nonZero(groups.categories.slice()).sort(function(a,b){if(a.label==='(blank)')return 1;if(b.label==='(blank)')return -1;return b.count-a.count});
    var t='<div class="panel"><div class="panel-hdr"><h3>'+title+'</h3><span class="chev">&#9660;</span></div><div class="panel-body">';
    if(desc){t+='<div style="font-size:11px;color:#888;margin-bottom:10px">'+desc+'</div>';}
    t+='<table class="pivot"><thead><tr><th>Row Labels</th><th>Avg Price Change</th><th>Count</th><th>Non-NSF</th><th>NSF</th></tr></thead><tbody>';
    cats.forEach(function(g){t+='<tr><td>'+g.label+'</td><td>'+pct(g.avg)+'</td><td>'+g.count+'</td><td>'+(g.nonNsfCount||0)+'</td><td>'+(g.nsfCount||0)+'</td></tr>'});
    var gr=groups.grand;
    t+='<tr class="grand"><td>Grand Total</td><td>'+pct(gr.avg)+'</td><td>'+gr.count+'</td><td>'+(gr.nonNsfCount||0)+'</td><td>'+(gr.nsfCount||0)+'</td></tr>';
    return t+'</tbody></table></div></div>';
  }
  html+='<div class="section-title">By Count of Inventory (Descending)</div>';
  html+=descTable('General',DATA.pivots.general,'Sorted by count. Non-NSF and NSF breakdown per category.');
  html+=descTable('Big 3',DATA.pivots.big3,'Big 3 cost computation. NSF parts use Partslink-sourced costs.');
  return html;
}

// ---- RENDER ----
var panes=[{id:'overview',html:buildOverview()},{id:'general',html:buildSection('general','General',false)},{id:'big3',html:buildSection('big3','Big 3',true)}];
panes.forEach(function(p,i){var div=document.createElement('div');div.id='pane-'+p.id;div.className='pane'+(i===0?' active':'');div.innerHTML=p.html;content.appendChild(div)});

// ---- EVENT DELEGATION ----
var tip=$('#tip');
document.addEventListener('click',function(e){
  var tab=e.target.closest('[data-tab]');
  if(tab){$$('.tab').forEach(function(x){x.classList.remove('active')});tab.classList.add('active');$$('.pane').forEach(function(x){x.classList.remove('active')});var p=document.getElementById('pane-'+tab.getAttribute('data-tab'));if(p)p.classList.add('active');return}
  var hdr=e.target.closest('.panel-hdr');
  if(hdr){hdr.classList.toggle('collapsed');hdr.nextElementSibling.classList.toggle('hidden');return}
  var th=e.target.closest('th[data-pivid]');
  if(th){var pid=th.getAttribute('data-pivid');var col=th.getAttribute('data-col');var st=window['pvState_'+pid];if(st)st.setSortCol(col);return}
  var vb=e.target.closest('[data-cwview]');
  if(vb){var cid=vb.getAttribute('data-cwid');var st=window['cwState_'+cid];if(st){st.view=vb.getAttribute('data-cwview');window['cwRender_'+cid]()}return}
  var exp=e.target.closest('[data-export]');
  if(exp){var parts=exp.getAttribute('data-export').split('-');doExport(parts[0],parts[1]);return}
});
document.addEventListener('change',function(e){
  var sel=e.target.closest('[data-cwsort]');
  if(sel){var cid=sel.getAttribute('data-cwid');var st=window['cwState_'+cid];if(st){st.sort=sel.value;window['cwRender_'+cid]()}return}
  var filt=e.target.closest('[data-cwfilter]');
  if(filt){var cid=filt.getAttribute('data-cwid');var st=window['cwState_'+cid];if(st){st.filter[filt.getAttribute('data-cwfilter')]=filt.checked;window['cwRender_'+cid]()}return}
  var lbl=e.target.closest('[data-cwlabels]');
  if(lbl){var cid=lbl.getAttribute('data-cwid');var st=window['cwState_'+cid];if(st){st.showLabels=lbl.checked;window['cwRender_'+cid]()}return}
});
document.addEventListener('mouseover',function(e){if(e.target.dataset&&e.target.dataset.tip){tip.textContent=e.target.dataset.tip;tip.style.display='block'}});
document.addEventListener('mousemove',function(e){if(tip.style.display==='block'){tip.style.left=(e.clientX+12)+'px';tip.style.top=(e.clientY-30)+'px'}});
document.addEventListener('mouseout',function(e){if(e.target.dataset&&e.target.dataset.tip)tip.style.display='none'});
</script></body></html>`;
}
module.exports={buildDashboardHtml:buildDashboardHtml};
