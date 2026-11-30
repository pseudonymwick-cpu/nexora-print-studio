import './style.css';
import opentype from 'opentype.js';
import { fitImage, effectivePpi, quality, profiles, exportSize, esc, validateProject } from './model.js';

const $ = (s) => document.querySelector(s);
const paths = {
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  download:'M12 3v13m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  text:'M4 5V3h16v2M12 3v18m-4 0h8', image:'M3 3h18v18H3zM3 16l6-6 5 5 3-3 4 4M16 7h.01',
  square:'M4 4h16v16H4z', layers:'m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  check:'m5 12 4 4L19 6', alert:'m12 3 10 18H2L12 3Zm0 6v5m0 3h.01',
  arrow:'M5 12h14m-5-5 5 5-5 5', close:'m6 6 12 12M6 18 18 6',
  undo:'M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12', redo:'m15 4 5 5-5 5m5-5H10a6 6 0 0 0 0 12',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  copy:'M8 8h13v13H8zM16 8V3H3v13h5', up:'m6 14 6-6 6 6', down:'m6 10 6 6 6-6',
  folder:'M3 6h6l2 3h10v11H3zM3 6V4h7l2 2h9v3', lock:'M6 10h12v11H6zM8 10V6a4 4 0 0 1 8 0v4',
  zoom:'M10 5v10m-5-5h10M17 17l5 5M19 10a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  vector:'M4 4h4v4H4zm12 12h4v4h-4zM6 8v10h10M8 6h10v10',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.square}"/></svg>`;
const num = (n) => Number(n.toFixed(2));
const fmt = (n) => new Intl.NumberFormat('de-AT',{maximumFractionDigits:1}).format(n);
let fonts = [], fontCache = new Map();
let state = { version:1, doc:{ name:'Mein Druckmotiv', w:3000, h:1500, background:'#ffffff', transparent:false, profile:'banner' }, items:[] };
let selected = null, history = [], future = [], zoom = 1, dirty = false, busy = false, saveTimer, db;
const selectedItem = () => state.items.find(i => i.id === selected);
const id = () => crypto.randomUUID();
const defaultFont = () => fonts.find(f=>f.name==='Lato')?.id || fonts[0]?.id;

$('#app').innerHTML = `
<header class="topbar">
  <a class="brand" href="/" aria-label="Nexora Print Studio"><span class="brand-mark"><svg viewBox="0 0 30 30" fill="none" aria-hidden="true"><path d="M7 23V7l16 16V7" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg></span><span>NEXORA <b>Print Studio</b><small>DEIN LOKALES DRUCKATELIER</small></span></a>
  <div class="local-tag">${icon('lock')} Nur auf diesem Gerät</div>
  <div class="top-actions"><button id="new-project" class="quiet" aria-label="Neues Projekt">${icon('square')}<span>Neu</span></button><button id="open-project" class="quiet" aria-label="Projekt öffnen">${icon('folder')}<span>Öffnen</span></button><button id="save-project" class="quiet" aria-label="Projekt speichern">${icon('download')}<span>Projekt speichern</span></button><button id="export-open" class="primary" aria-label="Exportieren">Exportieren ${icon('arrow')}</button></div>
</header>
<main class="studio">
  <aside class="left-panel">
    <div class="panel-title"><span class="eyebrow">01 / VORBEREITEN</span><h1>Dein Druckformat.</h1><p>Von der kleinen Karte bis zur großen Plane.</p></div>
    <section class="panel-section"><label for="preset">Formatvorlage</label><select id="preset"><option value="banner">Plane · 300 × 150 cm</option><option value="poster">Poster A2 · 42 × 59,4 cm</option><option value="flyer">Flyer A5 · 14,8 × 21 cm</option><option value="square">Quadrat · 30 × 30 cm</option><option value="custom">Eigenes Format</option></select>
      <div class="two"><label>Breite <span>cm</span><input id="doc-w" type="number" min="1" max="500" step="0.1" value="300"></label><label>Höhe <span>cm</span><input id="doc-h" type="number" min="1" max="500" step="0.1" value="150"></label></div>
      <label for="profile">Wo wird es betrachtet?</label><select id="profile">${Object.entries(profiles).map(([k,p])=>`<option value="${k}" ${k==='banner'?'selected':''}>${p.name}</option>`).join('')}</select>
      <div class="color-row"><label for="background">Hintergrund</label><input id="background" type="color" value="#ffffff"><label class="check-label"><input id="transparent" type="checkbox"> Transparent</label></div><p class="micro">Transparenz betrifft die Arbeitsfläche. Ein Hintergrund im JPG bleibt Teil des Bildes.</p>
    </section>
    <section class="panel-section"><span class="eyebrow">02 / GESTALTEN</span><label class="dropzone" id="dropzone" for="image-input">${icon('upload')}<strong>Bild hinzufügen</strong><span>Hier ablegen oder auswählen</span><small>PNG, JPG, WebP · bis 25 MB</small></label><input id="image-input" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>
    <div class="two add-buttons"><button id="add-text">${icon('text')} Text</button><button id="add-shape">${icon('square')} Fläche</button></div>
    <button id="example" class="sample-link">Geometrisches Beispiel ausprobieren ${icon('arrow')}</button></section>
    <section class="panel-section layer-section"><div class="section-heading"><h2>Elemente</h2><span id="layer-count" class="counter">0</span></div><div id="layers"></div><p class="micro">Oben in der Liste liegt vorne im Motiv.</p></section>
    <div class="local-note">${icon('lock')}<span>Deine Bilder bleiben lokal.<br>Kein Upload. Kein Abo.</span></div>
  </aside>
  <section class="workspace" aria-label="Gestaltungsfläche">
    <div class="workspace-bar"><div><input id="doc-name" aria-label="Projektname" value="Mein Druckmotiv" maxlength="80"><span id="save-state">Neues Projekt</span></div><div class="history"><button id="undo" class="icon-button" aria-label="Rückgängig" title="Rückgängig (Strg+Z)">${icon('undo')}</button><button id="redo" class="icon-button" aria-label="Wiederholen" title="Wiederholen (Strg+Umschalt+Z)">${icon('redo')}</button></div></div>
    <div class="canvas-scroll" id="canvas-scroll"><div class="canvas-wrap" id="canvas-wrap"><div class="ruler ruler-top" id="ruler-top">300 cm</div><div class="ruler ruler-side" id="ruler-side">150 cm</div><div class="artboard"><svg id="canvas" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Druckmotiv-Vorschau" tabindex="0"></svg><div id="empty"><div class="empty-art">${icon('image')}<span class="spark one"></span><span class="spark two"></span></div><span class="eyebrow">DEINE IDEE. DEIN FORMAT.</span><h2>Klein anfangen.<br>Groß drucken.</h2><p>Füge dein erstes Bild hinzu.<br>Wir prüfen, wie groß es werden darf.</p><button id="empty-upload" class="primary">${icon('upload')} Bild auswählen</button></div></div></div></div>
    <div class="canvas-footer"><span id="format-caption">300 × 150 cm <b>·</b> Maßstab 1:1 im PDF</span><div class="zoom-control"><label for="zoom">Ansicht</label><select id="zoom"><option value="1">Einpassen</option><option value="1.5">150 %</option><option value="2">200 %</option><option value="4">400 %</option></select></div></div>
    <div class="quality-strip" id="quality-strip"></div>
  </section>
  <aside class="right-panel"><div class="panel-title"><span class="eyebrow">03 / VERFEINERN</span><h2>Der letzte Schliff.</h2></div><div id="inspector"></div><section class="quality-panel"><div class="section-heading"><h2>Druckcheck</h2>${icon('check')}</div><div id="quality-detail"></div><p class="micro">Prüft Auflösung und Platzierung. Unschärfe, Motivtreue, Farben und Druckmaterial müssen zusätzlich beurteilt werden.</p></section></aside>
</main>
<input id="project-input" type="file" accept=".nexora,.json" hidden>
<dialog id="export-dialog"><div class="dialog-head"><div><span class="eyebrow">BEREIT FÜR DEN NÄCHSTEN SCHRITT</span><h2>Dein Motiv mitnehmen.</h2></div><button class="icon-button" id="export-close" aria-label="Schließen">${icon('close')}</button></div><div id="export-check"></div><label for="export-format">Dateiformat</label><select id="export-format"><option value="pdf">PDF · Druckformat in Originalgröße</option><option value="png">PNG · mit Transparenz möglich</option><option value="jpeg">JPEG · kompakte Bilddatei</option><option value="svg">SVG · Vektoren und eingebettete Bilder</option></select><div id="raster-options"><label for="export-ppi">Ausgabeauflösung (ppi)</label><select id="export-ppi"><option value="60">60 ppi</option><option value="100" selected>100 ppi</option><option value="150">150 ppi</option><option value="300">300 ppi</option></select></div><div id="export-info" class="export-info"></div><p class="micro">PDF: RGB, ohne PDF/X-Zertifizierung und ohne automatischen Beschnitt. Druckerei-Vorgaben vor der Produktion abgleichen. Texte werden im PDF/SVG als Konturen ausgegeben; im gespeicherten Projekt bleiben sie bearbeitbar.</p><label class="check-label export-ack" id="export-ack-wrap"><input id="export-ack" type="checkbox">Ich habe die Hinweise geprüft und möchte trotzdem exportieren.</label><button id="export-run" class="primary wide">${icon('download')} Datei herunterladen</button></dialog>
<div class="toast" id="toast" role="status" aria-live="polite"></div><div id="busy" class="busy" hidden><div class="busy-card"><div class="spinner"></div><strong id="busy-text">Wird vorbereitet …</strong><button id="cancel-trace" hidden>Abbrechen</button></div></div>`;

function toast(message) { $('#toast').textContent = message; $('#toast').classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(()=>$('#toast').classList.remove('show'),5500); }
function setBusy(value, message='Wird vorbereitet …') {
  busy=value; $('#busy').hidden=!value; $('#busy-text').textContent=message;
  $('#export-run').disabled=value; $('#export-run').innerHTML=value?'Datei wird vorbereitet …':`${icon('download')} Datei herunterladen`;
  for(const control of document.querySelectorAll('#export-dialog select, #export-close, #export-ack'))control.disabled=value;
}
function checkpoint() { history.push(structuredClone(state)); if(history.length>20)history.shift(); future=[]; }
function commit() { dirty=true; render(); scheduleSave(); }
function change(fn) { checkpoint(); fn(); commit(); }
function safeAction(fn) { return async (...args)=>{try { await fn(...args); } catch(e) { console.error(e); toast(e.message || 'Das hat nicht funktioniert. Bitte erneut versuchen.'); } }; }
async function getFont(fontId) {
  if (!fontCache.has(fontId)) {
    const meta = fonts.find(f=>f.id===fontId); if(!meta)throw Error('Schrift nicht gefunden.');
    const response=await fetch(meta.file); if(!response.ok)throw Error('Schrift konnte nicht geladen werden.');
    const buffer=await response.arrayBuffer(); const parsed=opentype.parse(buffer);
    const face=new FontFace(fontId,buffer); await face.load(); document.fonts.add(face);
    fontCache.set(fontId,parsed);
  }
  return fontCache.get(fontId);
}
function textGeometry(i) {
  const font=fontCache.get(i.font); if(!font)return { markup:'', box:{x:i.x,y:i.y,w:1,h:i.size} };
  let markup='', minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  i.text.split('\n').forEach((line,n)=>{
    const path=font.getPath(line,i.x,i.y+i.size*(0.95+n*1.25),i.size);
    if(path.commands.length){const b=path.getBoundingBox(); minX=Math.min(minX,b.x1); minY=Math.min(minY,b.y1); maxX=Math.max(maxX,b.x2); maxY=Math.max(maxY,b.y2); markup+=`<path fill="${i.color}" d="${path.toPathData(3)}"/>`;}
  });
  return {markup,box:Number.isFinite(minX)?{x:minX,y:minY,w:maxX-minX,h:maxY-minY}:{x:i.x,y:i.y,w:i.size,h:i.size}};
}
function box(i) { return i.type==='text'?textGeometry(i).box:{x:i.x,y:i.y,w:i.w,h:i.h}; }
function itemMarkup(i, index=0, interactive=false) {
  let content;
  if(i.type==='text')content=textGeometry(i).markup;
  else if(i.type==='shape')content=`<rect x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" fill="${i.color}"/>`;
  else if(i.vector)content=`<g transform="translate(${i.x} ${i.y}) scale(${i.w/i.vector.w} ${i.h/i.vector.h})">${i.vector.paths.map(p=>`<path d="${p.d}" fill="${p.fill}" opacity="${p.opacity}"/>`).join('')}</g>`;
  else content=`<image x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" href="${i.src}" preserveAspectRatio="none"/>`;
  const b=box(i);
  return `<g ${interactive?`data-item="${esc(i.id)}" class="canvas-item"`:''}>${content}${interactive?`<rect x="${b.x}" y="${b.y}" width="${Math.max(b.w,1)}" height="${Math.max(b.h,1)}" fill="transparent" stroke="none"/>`:''}</g>`;
}
function scene({interactive=false,jpeg=false}={}) {
  const d=state.doc;
  let content=(!d.transparent||jpeg)?`<rect width="${d.w}" height="${d.h}" fill="${d.transparent?'#ffffff':d.background}"/>`:'';
  content+=state.items.map((i,n)=>itemMarkup(i,n,interactive)).join('');
  if(interactive && selectedItem()) {const b=box(selectedItem()); content+=`<rect x="${b.x}" y="${b.y}" width="${Math.max(b.w,1)}" height="${Math.max(b.h,1)}" fill="none" stroke="#637d3a" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-dasharray="5 3" pointer-events="none"/>`;}
  return content;
}
function exportSvg(jpeg=false) {return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${state.doc.w}mm" height="${state.doc.h}mm" viewBox="0 0 ${state.doc.w} ${state.doc.h}"><title>${esc(state.doc.name)}</title>${scene({jpeg})}</svg>`;}
function renderCanvas() {
  const d=state.doc, svg=$('#canvas'); svg.setAttribute('viewBox',`0 0 ${d.w} ${d.h}`); svg.innerHTML=scene({interactive:true});
  const area=$('#canvas-scroll'); const maxW=Math.max(200,area.clientWidth-100),maxH=Math.max(180,area.clientHeight-90);
  const width=Math.min(maxW,maxH*d.w/d.h)*zoom;
  $('#canvas-wrap').style.width=`${width}px`; $('.artboard').style.aspectRatio=`${d.w}/${d.h}`;
  $('#empty').hidden=state.items.length>0; $('#ruler-top').textContent=`${fmt(d.w/10)} cm`; $('#ruler-side').textContent=`${fmt(d.h/10)} cm`;
  $('#format-caption').textContent=`${fmt(d.w/10)} × ${fmt(d.h/10)} cm · PDF in Originalgröße`;
}
function render() {
  const d=state.doc;
  $('#preset').value=d.w===3000&&d.h===1500?'banner':d.w===420&&d.h===594?'poster':d.w===148&&d.h===210?'flyer':d.w===300&&d.h===300?'square':'custom';
  $('#doc-w').value=num(d.w/10); $('#doc-h').value=num(d.h/10); $('#doc-name').value=d.name; $('#background').value=d.background; $('#transparent').checked=d.transparent; $('#profile').value=d.profile;
  $('#undo').disabled=!history.length; $('#redo').disabled=!future.length;
  $('#layer-count').textContent=state.items.length;
  $('#layers').innerHTML=state.items.length?[...state.items].reverse().map(i=>`<button class="layer ${i.id===selected?'active':''}" data-select="${esc(i.id)}"><span class="layer-thumb">${i.type==='image'?`<img src="${i.src}" alt="">`:icon(i.type==='text'?'text':'square')}</span><span><strong>${esc(i.type==='text'?(i.text.split('\n')[0]||'Leerer Text'):i.name)}</strong><small>${i.type==='image'?(i.vector?'Vektorisiert':`${i.pw} × ${i.ph} px`):i.type==='text'?'Bearbeitbarer Text':'Vektorfläche'}</small></span></button>`).join(''):'<p class="empty-layers">Dein Motiv beginnt mit einem Bild oder einem Text.</p>';
  renderCanvas(); renderInspector(); renderQuality();
}
function numberField(label, field, value, min=-2000,max=2000,unit='cm') {return `<label>${label}<span>${unit}</span><input data-prop="${field}" type="number" step="0.1" min="${min}" max="${max}" value="${num(value)}"></label>`;}
function renderInspector() {
  const i=selectedItem();
  if(!i){$('#inspector').innerHTML=`<div class="inspector-empty">${icon('layers')}<h3>Alles an seinem Platz.</h3><p>Wähle ein Element im Motiv aus, um Größe, Position oder Schrift zu ändern.</p></div>`;return;}
  $('#inspector').innerHTML=`<section class="panel-section inspector-fields"><div class="section-heading"><h3>${i.type==='text'?'Text bearbeiten':i.type==='image'?'Bild bearbeiten':'Fläche bearbeiten'}</h3><button class="icon-button" id="delete-item" aria-label="Element löschen">${icon('trash')}</button></div>
  ${i.type==='text'?`<label for="text-content">Dein Text</label><textarea id="text-content" rows="3" maxlength="2000">${esc(i.text)}</textarea><label for="font-select">Schriftfamilie · ${fonts.length} lokal</label><select id="font-select">${fonts.map(f=>`<option value="${f.id}" ${i.font===f.id?'selected':''}>${esc(f.name)} · ${esc(f.category)}</option>`).join('')}</select><div class="font-sample" style="font-family:'${i.font}'">Aa Bb Cc · 123</div><div class="two">${numberField('Schriftgröße','size',i.size/10,.1,150)}<label>Textfarbe<input data-prop="color" type="color" value="${i.color}"></label></div>`:''}
  <div class="two">${numberField('Position X','x',i.x/10)}${numberField('Position Y','y',i.y/10)}</div>
  ${i.type!=='text'?`<div class="two">${numberField('Breite','w',i.w/10,.01,2000)}${numberField('Höhe','h',i.h/10,.01,2000)}</div>${i.type==='image'?'<p class="micro">Das Seitenverhältnis bleibt beim Ändern der Größe erhalten.</p>':`<label>Flächenfarbe<input data-prop="color" type="color" value="${i.color}"></label>`}`:''}
  <div class="two"><button id="center-item">Zentrieren</button><button id="duplicate-item">${icon('copy')} Duplizieren</button></div>
  <div class="two"><button id="layer-up">${icon('up')} Nach vorne</button><button id="layer-down">${icon('down')} Nach hinten</button></div>
  ${i.type==='image'?`<div class="inspector-sub"><label>Bild auf das Format setzen</label><div class="two"><button id="fit-image">Ganzes Bild</button><button id="cover-image">Ausfüllen</button></div><p class="micro">„Ausfüllen“ beschneidet überstehende Bereiche. Ein Quadrat wird dabei nicht verzerrt.</p></div><div class="inspector-sub"><div class="section-heading"><h3>Vektorisieren</h3>${icon('vector')}</div><p class="micro">Für Logos und klare Farbflächen. Fotos und weiche Schatten können sich deutlich verändern.</p><label for="trace-colors">Farben im Vektorergebnis</label><select id="trace-colors"><option value="8">8 · einfache Logos</option><option value="16" selected>16 · mehrfarbige Logos</option><option value="32">32 · Illustrationen</option><option value="64">64 · viele Details</option></select><button id="trace" class="wide">${icon('vector')} ${i.vector?'Neu vektorisieren':'Vektoren erzeugen'}</button>${i.vector?'<button id="original" class="wide quiet">Originalbild wiederherstellen</button>':''}<p class="micro">Lokale Basis-Vektorisierung, maximal 1.200 px Kantenlänge. Keine Wiederherstellung fehlender Details.</p></div>`:''}
  </section>`;
  $('#delete-item').onclick=()=>change(()=>{state.items=state.items.filter(a=>a.id!==i.id);selected=null;});
  $('#duplicate-item').onclick=()=>{if(state.items.length>=80)return toast('Maximal 80 Elemente.');change(()=>{const clone={...structuredClone(i),id:id(),x:i.x+state.doc.w*.02,y:i.y+state.doc.h*.02};state.items.push(clone);selected=clone.id;});};
  $('#center-item').onclick=()=>change(()=>{const b=box(i);i.x+=(state.doc.w-b.w)/2-b.x;i.y+=(state.doc.h-b.h)/2-b.y;});
  $('#layer-up').onclick=()=>change(()=>{const n=state.items.indexOf(i);if(n<state.items.length-1)[state.items[n],state.items[n+1]]=[state.items[n+1],state.items[n]];});
  $('#layer-down').onclick=()=>change(()=>{const n=state.items.indexOf(i);if(n>0)[state.items[n],state.items[n-1]]=[state.items[n-1],state.items[n]];});
  document.querySelectorAll('[data-prop]').forEach(input=>input.onchange=()=>{
    const prop=input.dataset.prop;const v=prop==='color'?input.value:Number(input.value)*10;
    if(prop!=='color'&&(!input.checkValidity()||!Number.isFinite(v)||input.value==='')) {renderInspector();return toast('Bitte einen Wert im angegebenen Bereich eingeben.');}
    if(i.type==='image'&&((prop==='w'&&i.h*v/i.w>20000)||(prop==='h'&&i.w*v/i.h>20000))) {renderInspector();return toast('Das Bild würde über 20 Meter groß. Bitte einen kleineren Wert wählen.');}
    change(()=>{if(i.type==='image'&&prop==='w')i.h=i.h*v/i.w;if(i.type==='image'&&prop==='h')i.w=i.w*v/i.h;i[prop]=v;});
  });
  if(i.type==='text') {
    $('#text-content').onchange=e=>change(()=>{i.text=e.target.value;});
    $('#font-select').onchange=safeAction(async e=>{const value=e.target.value;await getFont(value);change(()=>{i.font=value;});});
  }
  if(i.type==='image') {
    $('#fit-image').onclick=()=>change(()=>Object.assign(i,fitImage(i.pw,i.ph,state.doc.w,state.doc.h)));
    $('#cover-image').onclick=()=>{const next=fitImage(i.pw,i.ph,state.doc.w,state.doc.h,'cover');if(Math.max(next.w,next.h)>20000)return toast('Das Seitenverhältnis würde ein sehr großes Bild erzeugen. Bitte „Ganzes Bild“ verwenden.');change(()=>Object.assign(i,next));};
    $('#trace').onclick=safeAction(()=>traceImage(i));
    if($('#original'))$('#original').onclick=()=>change(()=>{delete i.vector;});
  }
}
function findings() {
  const result=[];
  for(const i of state.items){
    const q=quality(i,state.doc.profile); if(q.level!=='good')result.push({level:q.level,text:`${i.name}: ${q.label}${q.ppi?` (${fmt(q.ppi)} ppi im Original)` :''}.`});
    const b=box(i);if(b.x<-.1||b.y<-.1||b.x+b.w>state.doc.w+.1||b.y+b.h>state.doc.h+.1)result.push({level:'warn',text:`${i.name}: Teile liegen außerhalb des Druckformats und werden abgeschnitten.`});
    if(i.type==='text'&&fontCache.has(i.font)&&[...i.text].some(c=>c!=='\n'&&fontCache.get(i.font).charToGlyphIndex(c)===0))result.push({level:'bad',text:`${i.name}: Diese Schrift enthält nicht alle verwendeten Zeichen.`});
  }
  return result;
}
function renderQuality() {
  const issues=findings(), p=profiles[state.doc.profile];
  const level=issues.some(q=>q.level==='bad')?'bad':issues.length?'warn':state.items.length?'good':'empty';
  const heading={bad:'Für dieses Format zu wenig Details',warn:'Vor dem Druck genauer prüfen',good:'Auflösung und Platzierung passen',empty:'Dein Druckcheck wartet auf das erste Motiv'}[level];
  $('#quality-strip').className=`quality-strip ${level}`;
  $('#quality-strip').innerHTML=`${icon(level==='good'?'check':level==='empty'?'image':'alert')}<div><strong>${heading}</strong><span>${level==='good'?'Technischer Basischeck bestanden · keine verbindliche Druckfreigabe.':level==='empty'?'Bild hinzufügen. Format wählen. Qualität einschätzen.':`${issues.length} Hinweis${issues.length===1?'':'e'} · Details rechts im Druckcheck.`}</span></div><span class="quality-pill">${p.target} ppi Ziel</span>`;
  $('#quality-detail').innerHTML=`<div class="check-status ${level}"><span class="status-dot"></span>${level==='good'?'Basischeck: OK':level==='empty'?'Noch kein Motiv':level==='bad'?'Nicht ausreichend':'Prüfung notwendig'}</div><p class="micro">Richtwert: ${p.target} ppi; ab ${p.minimum} ppi bedingt geeignet. Abhängig von Betrachtungsabstand und Druckerei.</p>${state.items.filter(i=>i.type==='image').map(i=>{const q=quality(i,state.doc.profile);return `<div class="quality-item"><strong>${esc(i.name)}</strong><div><span class="${q.level}">${fmt(q.ppi)} ppi</span><small>bei ${fmt(i.w/10)} × ${fmt(i.h/10)} cm</small></div><small>${esc(q.label)}</small></div>`;}).join('')}${issues.map(q=>`<p class="finding ${q.level}">${esc(q.text)}</p>`).join('')}${state.items.length&&!issues.length?'<p class="micro">Texte und Flächen sind Vektoren. Hochskalieren allein erhöht die Detailqualität von Bildern nicht.</p>':''}`;
}
async function decode(src) {const img=new Image();img.src=src;await img.decode();return img;}
async function importImages(files) {
  if(state.items.length+files.length>80)throw Error('Maximal 80 Elemente pro Projekt.');
  const added=[];
  for(const file of files){
    if(!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error('Bitte PNG, JPEG oder WebP auswählen.');
    if(file.size>25*1024*1024)throw Error('Ein Bild darf höchstens 25 MB groß sein.');
    const src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Datei konnte nicht gelesen werden.'));reader.readAsDataURL(file);});
    const img=await decode(src); if(img.naturalWidth*img.naturalHeight>40000000||Math.max(img.naturalWidth,img.naturalHeight)>16000)throw Error('Bitte ein Bild mit höchstens 40 Megapixeln und 16.000 px Kantenlänge verwenden.');
    added.push({id:id(),type:'image',name:file.name.slice(0,200),src,pw:img.naturalWidth,ph:img.naturalHeight,...fitImage(img.naturalWidth,img.naturalHeight,state.doc.w,state.doc.h)});
  }
  change(()=>{state.items.push(...added);selected=added.at(-1)?.id;});
}
async function traceImage(i) {
  const colors=Number($('#trace-colors').value); setBusy(true,'Dein Bild wird lokal vektorisiert …'); $('#cancel-trace').hidden=false;
  let worker;
  try {
    const img=await decode(i.src);const scale=Math.min(1,1200/Math.max(i.pw,i.ph));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(i.pw*scale));canvas.height=Math.max(1,Math.round(i.ph*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=ctx.getImageData(0,0,canvas.width,canvas.height);
    worker=new Worker(new URL('./trace-worker.js',import.meta.url),{type:'module'});
    const svg=await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{worker.terminate();reject(Error('Die Vektorisierung dauerte zu lange. Bitte weniger Farben verwenden.'));},90000);
      worker.onmessage=e=>{clearTimeout(timeout);e.data.error?reject(Error(e.data.error)):resolve(e.data.svg);};
      worker.onerror=()=>{clearTimeout(timeout);reject(Error('Vektorisierung fehlgeschlagen.'));};
      $('#cancel-trace').onclick=()=>{clearTimeout(timeout);worker.terminate();reject(Error('Vektorisierung abgebrochen.'));};
      worker.postMessage({image:data,colors});
    });
    const xml=new DOMParser().parseFromString(svg,'image/svg+xml');
    const traced=[...xml.querySelectorAll('path')].map(p=>({d:p.getAttribute('d'),fill:p.getAttribute('fill'),opacity:Number(p.getAttribute('opacity')??1)}));
    if(!traced.length)throw Error('Keine geeigneten Konturen erkannt.');
    change(()=>{i.vector={w:canvas.width,h:canvas.height,paths:traced};});
    toast(`${traced.length.toLocaleString('de-AT')} Vektorflächen erzeugt. Bitte Kanten und Farben bei starker Vergrößerung vergleichen.`);
  }finally{worker?.terminate();setBusy(false);$('#cancel-trace').hidden=true;}
}
async function initDb(){
  db=await new Promise((resolve,reject)=>{const req=indexedDB.open('nexora-print-studio',1);req.onupgradeneeded=()=>req.result.createObjectStore('projects');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  return new Promise((resolve,reject)=>{const req=db.transaction('projects').objectStore('projects').get('current');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}
function scheduleSave(){
  $('#save-state').textContent='Änderungen werden lokal gesichert …';clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>{
    if(!db){$('#save-state').textContent='Bitte Projektdatei speichern';return;}
    try {const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(structuredClone(state),'current');tx.oncomplete=()=>{$('#save-state').textContent='Lokal zwischengespeichert';};tx.onerror=()=>{$('#save-state').textContent='Speicher voll · Projektdatei speichern';};}catch{$('#save-state').textContent='Bitte Projektdatei speichern';}
  },400);
}
function download(blob,name) {const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
function filename(){return (state.doc.name||'Druckmotiv').replace(/[^a-zA-Z0-9äöüÄÖÜß_-]+/g,'-').slice(0,80);}
function exportInfo(){
  const format=$('#export-format').value,ppi=Number($('#export-ppi').value),s=exportSize(state.doc,ppi);
  $('#raster-options').hidden=!['png','jpeg'].includes(format);
  const raster=['png','jpeg'].includes(format);
  $('#export-info').textContent=raster?`${s.w.toLocaleString('de-AT')} × ${s.h.toLocaleString('de-AT')} Pixel · ${ppi} ppi für dein Druckformat.${format==='jpeg'?' Transparente Bereiche werden weiß.':''}${!s.safe?' Diese Größe überschreitet das lokale Exportlimit (32 Megapixel / 16.000 px pro Kante). Wähle weniger ppi oder exportiere PDF.':''}`:format==='pdf'?`${fmt(state.doc.w/10)} × ${fmt(state.doc.h/10)} cm · Originalgröße 1:1 · Vektortexte bleiben scharf.`:'SVG mit physischer Größe. Enthaltene Rasterbilder werden eingebettet und dadurch nicht zu Vektoren.';
  $('#export-run').disabled=busy||!state.items.length||(raster&&!s.safe)||(findings().length>0&&!$('#export-ack').checked);
}
function openExport(){
  if(!state.items.length)return toast('Füge zuerst ein Bild, einen Text oder eine Fläche hinzu.');
  const issues=findings(); $('#export-check').innerHTML=issues.length?`<div class="export-warning"><strong>${issues.some(q=>q.level==='bad')?'Noch nicht für dieses Format empfohlen':'Bitte vor dem Export prüfen'}</strong>${issues.map(q=>`<p>${esc(q.text)}</p>`).join('')}</div>`:'<div class="export-ok">Auflösung und Platzierung passen. Bitte Motiv und Druckvorgaben zusätzlich prüfen.</div>';
  $('#export-ack-wrap').hidden=!issues.length;$('#export-ack').checked=false;exportInfo();$('#export-dialog').showModal();
}
async function runExport(){
  if(busy)return;
  const format=$('#export-format').value,ppi=Number($('#export-ppi').value);if(findings().length&&!$('#export-ack').checked)return;
  setBusy(true,'Deine Datei wird vorbereitet …');
  try{
    const svg=exportSvg(format==='jpeg');
    if(format==='svg')download(new Blob([svg],{type:'image/svg+xml'}),`${filename()}.svg`);
    else if(format==='pdf'){
      const [{jsPDF}]=await Promise.all([import('jspdf'),import('svg2pdf.js')]);
      const pdf=new jsPDF({orientation:state.doc.w>=state.doc.h?'landscape':'portrait',unit:'mm',format:[state.doc.w,state.doc.h],compress:true});
      const el=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
      await pdf.svg(el,{x:0,y:0,width:state.doc.w,height:state.doc.h});
      pdf.setProperties({title:state.doc.name,subject:`RGB-Drucklayout ${state.doc.w} x ${state.doc.h} mm; Basischeck, kein PDF/X`,creator:'Nexora Print Studio'});
      download(pdf.output('blob'),`${filename()}.pdf`);
    }else{
      const s=exportSize(state.doc,ppi);if(!s.safe)throw Error('Das Bild ist für diesen Export zu groß. Bitte weniger ppi oder PDF wählen.');
      const canvas=document.createElement('canvas');canvas.width=s.w;canvas.height=s.h;
      const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
      try{const img=await decode(url);canvas.getContext('2d').drawImage(img,0,0,s.w,s.h);
        const blob=await new Promise(r=>canvas.toBlob(r,format==='jpeg'?'image/jpeg':'image/png',.96));if(!blob)throw Error('Bildexport fehlgeschlagen. Bitte weniger ppi wählen.');
        download(await addResolution(blob,ppi,format),`${filename()}.${format==='jpeg'?'jpg':'png'}`);
      }finally{URL.revokeObjectURL(url);canvas.width=1;canvas.height=1;}
    }
    $('#export-dialog').close();toast('Datei heruntergeladen. Die bearbeitbare Projektdatei bitte ebenfalls speichern.');
  }finally{setBusy(false);exportInfo();}
}
// Resolution metadata must match the chosen physical size, not Canvas's default 96 dpi.
async function addResolution(blob,ppi,format){
  const data=new Uint8Array(await blob.arrayBuffer());
  if(format==='jpeg'){
    // Insert an explicit JFIF density marker; remove the browser's existing JFIF APP0.
    let start=2,end=2; if(data[2]===255&&data[3]===224&&String.fromCharCode(...data.slice(6,11))==='JFIF\0')end=4+(data[4]<<8|data[5]);
    const marker=new Uint8Array([255,224,0,16,74,70,73,70,0,1,1,1,ppi>>8,ppi&255,ppi>>8,ppi&255,0,0]);
    return new Blob([data.slice(0,start),marker,data.slice(end)],{type:blob.type});
  }
  const chunk=new Uint8Array(21),view=new DataView(chunk.buffer);view.setUint32(0,9);chunk.set([112,72,89,115],4);view.setUint32(8,Math.round(ppi/0.0254));view.setUint32(12,Math.round(ppi/0.0254));chunk[16]=1;
  let crc=0xffffffff;for(const b of chunk.slice(4,17)){crc^=b;for(let n=0;n<8;n++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}view.setUint32(17,(crc^0xffffffff)>>>0);
  const chunks=[data.slice(0,33),chunk];let offset=33;
  while(offset<data.length){const length=new DataView(data.buffer,data.byteOffset+offset,4).getUint32(0);const type=String.fromCharCode(...data.slice(offset+4,offset+8));if(type!=='pHYs')chunks.push(data.slice(offset,offset+length+12));offset+=length+12;}
  return new Blob(chunks,{type:blob.type});
}

$('#image-input').onchange=safeAction(async e=>{try{await importImages([...e.target.files]);}finally{e.target.value='';}});
$('#empty-upload').onclick=()=>$('#image-input').click();
$('#dropzone').ondragover=e=>{e.preventDefault();$('#dropzone').classList.add('dragover');};
$('#dropzone').ondragleave=()=>$('#dropzone').classList.remove('dragover');
$('#dropzone').ondrop=safeAction(async e=>{e.preventDefault();$('#dropzone').classList.remove('dragover');await importImages([...e.dataTransfer.files]);});
$('#add-text').onclick=safeAction(async()=>{if(state.items.length>=80)return toast('Maximal 80 Elemente.');const font=defaultFont();await getFont(font);change(()=>{const i={id:id(),type:'text',name:'Text',text:'Deine Botschaft.',font,size:state.doc.w*.06,color:'#263f36',x:state.doc.w*.1,y:state.doc.h*.15};state.items.push(i);selected=i.id;});$('#text-content').focus();$('#text-content').select();});
$('#add-shape').onclick=()=>{if(state.items.length>=80)return toast('Maximal 80 Elemente.');change(()=>{const i={id:id(),type:'shape',name:'Farbfläche',x:state.doc.w*.1,y:state.doc.h*.1,w:state.doc.w*.3,h:state.doc.h*.3,color:'#d3e7ae'};state.items.push(i);selected=i.id;});};
$('#layers').onclick=e=>{const btn=e.target.closest('[data-select]');if(btn){selected=btn.dataset.select;render();}};
$('#example').onclick = safeAction(async () => {
  const response = await fetch('/example.png');
  if (!response.ok) throw Error('Beispielbild nicht vorhanden. Bitte ein eigenes Bild wählen.');
  const example = await response.blob();
  await importImages([new File([example], 'Geometrisches Beispiel.png', { type: 'image/png' })]);
});
$('#preset').onchange=e=>{const preset={banner:[3000,1500,'banner'],poster:[420,594,'poster'],flyer:[148,210,'close'],square:[300,300,'close']}[e.target.value];if(preset)change(()=>{[state.doc.w,state.doc.h,state.doc.profile]=preset;});};
for(const dim of ['w','h'])$('#doc-'+dim).onchange=e=>{const val=Number(e.target.value);if(!e.target.checkValidity()||!val){render();return toast('Das Format muss zwischen 1 und 500 cm liegen.');}change(()=>{state.doc[dim]=val*10;$('#preset').value='custom';});};
$('#background').onchange=e=>change(()=>{state.doc.background=e.target.value;});
$('#transparent').onchange=e=>change(()=>{state.doc.transparent=e.target.checked;});
$('#profile').onchange=e=>change(()=>{state.doc.profile=e.target.value;});
$('#doc-name').onchange=e=>change(()=>{state.doc.name=e.target.value.slice(0,80)||'Mein Druckmotiv';});
$('#zoom').onchange=e=>{zoom=Number(e.target.value);renderCanvas();};
$('#undo').onclick=()=>{if(!history.length)return;future.push(structuredClone(state));state=history.pop();selected=null;commit();};
$('#redo').onclick=()=>{if(!future.length)return;history.push(structuredClone(state));state=future.pop();selected=null;commit();};
$('#save-project').onclick=()=>{download(new Blob([JSON.stringify(state)],{type:'application/json'}),filename()+'.nexora');dirty=false;toast('Projekt gespeichert. Diese Datei enthält Bilder und bearbeitbare Texte.');};
$('#new-project').onclick=()=>{change(()=>{state={version:1,doc:{name:'Mein Druckmotiv',w:3000,h:1500,background:'#ffffff',transparent:false,profile:'banner'},items:[]};selected=null;$('#preset').value='banner';});toast('Neues Projekt angelegt. Der vorherige Entwurf ist über Rückgängig erreichbar.');};
$('#open-project').onclick=()=>$('#project-input').click();
$('#project-input').onchange=safeAction(async e=>{
  try{const file=e.target.files[0];if(!file)return;if(file.size>120*1024*1024)throw Error('Projektdatei ist zu groß (maximal 120 MB).');const next=validateProject(JSON.parse(await file.text()),fonts.map(f=>f.id));
    await Promise.all([...new Set(next.items.filter(i=>i.type==='text').map(i=>i.font))].map(getFont));
    await Promise.all(next.items.filter(i=>i.type==='image').map(async i=>{const image=await decode(i.src);if(image.naturalWidth!==i.pw||image.naturalHeight!==i.ph)throw Error('Bildmaße im Projekt stimmen nicht mit der Datei überein.');}));
    change(()=>{state=next;selected=null;});toast('Projekt geöffnet. Vorheriger Stand ist über Rückgängig erreichbar.');
  }finally{e.target.value='';}
});
$('#export-open').onclick=openExport;$('#export-close').onclick=()=>$('#export-dialog').close();
$('#export-format').onchange=exportInfo;$('#export-ppi').onchange=exportInfo;$('#export-ack').onchange=exportInfo;$('#export-run').onclick=safeAction(runExport);
let drag=null;
function svgPoint(event){const svg=$('#canvas'),p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(svg.getScreenCTM().inverse());}
$('#canvas').onpointerdown=e=>{
  if(e.button!==0)return;const target=e.target.closest('[data-item]');if(!target){selected=null;render();return;}
  selected=target.dataset.item;const i=selectedItem(),p=svgPoint(e);drag={id:i.id,x:p.x,y:p.y,ix:i.x,iy:i.y,saved:false};$('#canvas').setPointerCapture(e.pointerId);render();e.preventDefault();
};
$('#canvas').onpointermove=e=>{if(!drag)return;const i=selectedItem(),p=svgPoint(e);if(!drag.saved&&Math.abs(p.x-drag.x)+Math.abs(p.y-drag.y)>state.doc.w*.001){checkpoint();drag.saved=true;}if(drag.saved){i.x=drag.ix+p.x-drag.x;i.y=drag.iy+p.y-drag.y;renderCanvas();}};
$('#canvas').onpointerup=$('#canvas').onpointercancel=()=>{if(drag?.saved)commit();drag=null;};
document.addEventListener('keydown',e=>{
  if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||$('#export-dialog').open||busy)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'#redo':'#undo').click();}
  if(e.key==='Delete'&&selectedItem())$('#delete-item').click();
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)&&selectedItem()){e.preventDefault();change(()=>{const step=e.shiftKey?10:1;selectedItem()[e.key.includes('Left')||e.key.includes('Right')?'x':'y']+=(e.key.includes('Left')||e.key.includes('Up')?-step:step);});}
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
new ResizeObserver(()=>renderCanvas()).observe($('#canvas-scroll'));

try{
  const response=await fetch('/fonts.json');fonts=await response.json();await getFont(defaultFont());
  try{const saved=await initDb();if(saved){validateProject(saved,fonts.map(f=>f.id));await Promise.all([...new Set(saved.items.filter(i=>i.type==='text').map(i=>i.font))].map(getFont));state=saved;$('#save-state').textContent='Lokalen Entwurf wiederhergestellt';}}
  catch(e){toast('Lokaler Entwurf nicht verfügbar. Bitte Projekte als Datei sichern.');}
  render();
}catch(e){$('#inspector').textContent='Schriften konnten nicht geladen werden. Bitte das Tool über „Print Studio starten.cmd“ öffnen.';toast(e.message);}
