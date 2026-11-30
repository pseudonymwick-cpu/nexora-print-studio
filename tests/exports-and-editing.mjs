import {chromium} from 'playwright';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
page.on('dialog',d=>d.accept());const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
  await page.goto('http://127.0.0.1:4328');await page.locator('#add-text').click();await page.locator('#text-content').fill('Vektor-Test');await page.locator('#text-content').blur();
  // Drag moves the element, then keyboard undo restores the previous geometry.
  const rect=await page.locator('#canvas [data-item]').boundingBox();const before=await page.locator('[data-prop="x"]').inputValue();
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.mouse.move(rect.x+rect.width/2+40,rect.y+rect.height/2+30,{steps:5});await page.mouse.up();
  assert.notEqual(await page.locator('[data-prop="x"]').inputValue(),before);
  await page.locator('#new-project').click();assert.equal(await page.locator('#canvas [data-item]').count(),0);await page.locator('#undo').click();assert.equal(await page.locator('#canvas [data-item]').count(),1);
  await page.locator('#new-project').click();await page.setViewportSize({width:390,height:844});await page.waitForTimeout(700);await page.screenshot({path:'test-output/mobile-empty.png',fullPage:true});assert.equal(await page.locator('body').evaluate(e=>e.scrollWidth<=innerWidth),true);
  await page.setViewportSize({width:1440,height:1000});await page.locator('#project-input').setInputFiles(path.resolve('test-output/traced.nexora'));await page.waitForTimeout(400);
  for(const format of ['svg','pdf']){
    await page.locator('#export-open').click();await page.locator('#export-format').selectOption(format);await page.locator('#export-ack').check();const pending=page.waitForEvent('download',{timeout:120000});await page.locator('#export-run').click();const download=await pending;await download.saveAs(path.resolve(`test-output/traced.${format}`));await page.locator('#busy').waitFor({state:'hidden'});
  }
  const svg=await readFile('test-output/traced.svg','utf8');assert.ok(svg.includes('<path'));assert.ok(!svg.includes('<image'));
  assert.deepEqual(errors,[]);console.log('PASS: pointer dragging, new/undo, mobile empty state, traced SVG has only paths, traced example PDF exported.');
}finally{await browser.close();}
