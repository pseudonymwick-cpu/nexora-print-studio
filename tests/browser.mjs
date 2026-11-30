import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
const output=path.resolve('test-output');await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
const page=await context.newPage();const errors=[],network=[];
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4328')&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))network.push(r.url());});
page.on('dialog',d=>d.accept());
async function saveDownload(action,name){const pending=page.waitForEvent('download',{timeout:60000});await action();const download=await pending;await download.saveAs(path.join(output,name));return download;}
async function exportFile(format,name){await page.locator('#export-open').click();await page.locator('#export-format').selectOption(format);if(await page.locator('#export-ack-wrap').isVisible())await page.locator('#export-ack').check();await saveDownload(()=>page.locator('#export-run').click(),name);await page.locator('#busy').waitFor({state:'hidden'});}
try{
  await page.goto('http://127.0.0.1:4328');await page.locator('#layers .empty-layers').waitFor();await page.waitForTimeout(500);
  await page.screenshot({path:path.join(output,'desktop-empty.png'),fullPage:true});
  assert.equal(await page.locator('body').evaluate(e=>e.scrollWidth<=innerWidth),true);
  const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=180;const g=c.getContext('2d');g.fillStyle='#ff5500';g.fillRect(15,15,150,150);g.fillStyle='#163927';g.beginPath();g.arc(90,90,45,0,Math.PI*2);g.fill();return c.toDataURL('image/png').split(',')[1];});
  await page.locator('#image-input').setInputFiles({name:'180px-Testlogo.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await page.locator('.check-status.bad').waitFor();assert.match(await page.locator('#quality-detail').innerText(),/3(?:[,\.]0)?\s*ppi/);
  await page.locator('#export-open').click();assert.equal(await page.locator('#export-run').isDisabled(),true);await page.locator('#export-close').click();
  await page.locator('#cover-image').click();assert.match(await page.locator('#quality-detail').innerText(),/abgeschnitten/);await page.locator('#fit-image').click();
  await page.locator('#trace-colors').selectOption('8');await page.locator('#trace').click();await page.locator('#original').waitFor({timeout:60000});
  assert.match(await page.locator('#quality-detail').innerText(),/Vektorisiert/);assert.ok(await page.locator('#canvas path').count()>0);
  await page.locator('#original').click();
  await page.locator('#add-text').click();await page.locator('#text-content').fill('Grüße aus Graz');await page.locator('#text-content').blur();
  await page.locator('#font-select').selectOption('anton');await page.waitForTimeout(300);
  await page.locator('[data-prop="size"]').fill('10');await page.locator('[data-prop="size"]').blur();
  await page.locator('[data-prop="y"]').fill('5');await page.locator('[data-prop="y"]').blur();
  await saveDownload(()=>page.locator('#save-project').click(),'banner.nexora');
  await exportFile('pdf','banner.pdf');
  await exportFile('svg','banner.svg');
  const svg=await readFile(path.join(output,'banner.svg'),'utf8');assert.match(svg,/width="3000mm" height="1500mm"/);assert.match(svg,/<path/);assert.match(svg,/<image/);assert.ok(!svg.includes('<text'));
  const project=JSON.parse(await readFile(path.join(output,'banner.nexora'),'utf8'));assert.equal(project.items.find(i=>i.type==='text').text,'Grüße aus Graz');assert.equal(project.items.find(i=>i.type==='text').font,'anton');
  await page.locator('#doc-w').fill('30');await page.locator('#doc-w').blur();await page.locator('#doc-h').fill('15');await page.locator('#doc-h').blur();
  await page.locator('#layers .layer').filter({hasText:'180px-Testlogo.png'}).click();await page.locator('#fit-image').click();
  await page.locator('#layers .layer').filter({hasText:'Grüße aus Graz'}).click();await page.locator('[data-prop="size"]').fill('1');await page.locator('[data-prop="size"]').blur();await page.locator('#center-item').click();
  await page.locator('#transparent').check();
  await exportFile('png','transparent.png');await exportFile('jpeg','white.jpg');
  await page.locator('#undo').click();assert.equal(await page.locator('#transparent').isChecked(),false);await page.locator('#redo').click();assert.equal(await page.locator('#transparent').isChecked(),true);
  await page.locator('#project-input').setInputFiles(path.join(output,'banner.nexora'));await page.waitForTimeout(500);assert.equal(await page.locator('#doc-w').inputValue(),'300');
  await page.reload();await page.waitForTimeout(500);assert.equal(await page.locator('#doc-w').inputValue(),'300');assert.equal(await page.locator('#canvas .canvas-item').count(),2);
  // All fonts must load and produce outlines for German text.
  await page.locator('#layers .layer').filter({hasText:'Grüße aus Graz'}).click();
  const fonts=JSON.parse(await readFile('public/fonts.json','utf8'));
  for(const font of fonts){await page.locator('#font-select').selectOption(font.id);await page.waitForTimeout(130);assert.ok(await page.locator('#canvas path').count()>0);}
  await page.screenshot({path:path.join(output,'desktop-editing.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);assert.equal(await page.locator('body').evaluate(e=>e.scrollWidth<=innerWidth),true);await page.screenshot({path:path.join(output,'mobile-editing.png'),fullPage:true});
  await page.locator('#export-open').click();assert.ok(await page.locator('#export-dialog').isVisible());await page.locator('#export-close').click();
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.empty-art > .icon').evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});assert.equal(await page.locator('.empty-art > .icon').evaluate(e=>getComputedStyle(e).animationName),'float');
  // Actual attached sample, after clearing only this isolated browser's test state.
  await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>new Promise((resolve,reject)=>{const req=indexedDB.open('nexora-print-studio');req.onsuccess=()=>{const tx=req.result.transaction('projects','readwrite');tx.objectStore('projects').clear();tx.oncomplete=()=>{req.result.close();resolve();};tx.onerror=reject;};}));
  await page.reload();await page.locator('#example').click();await page.locator('#layers .layer').waitFor();
  await page.locator('#layers .layer').filter({hasText:'Geometrisches Beispiel.png'}).waitFor();
  await page.screenshot({path:path.join(output,'desktop-example.png'),fullPage:true});
  await page.locator('#trace-colors').selectOption('16');await page.locator('#trace').click();await page.locator('#original').waitFor({timeout:100000});
  await page.screenshot({path:path.join(output,'desktop-example-traced.png'),fullPage:true});
  await saveDownload(()=>page.locator('#save-project').click(),'traced.nexora');
  await page.locator('#project-input').setInputFiles(path.join(output,'traced.nexora'));await page.waitForTimeout(300);assert.ok(await page.locator('#original').count()===0); // Selection clears on open; restore trace data is still visible.
  assert.ok(await page.locator('#canvas path').count()>10);
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log('PASS: local import, format, low-resolution warnings, crop, tracing + original, 13 fonts, editable project roundtrip, autosave, PDF/SVG/PNG/JPEG downloads, undo/redo, desktop/mobile, motion preference changes, no external network or browser exceptions.');
}finally{await writeFile(path.join(output,'browser-errors.json'),JSON.stringify({errors,network},null,2));await browser.close();}

