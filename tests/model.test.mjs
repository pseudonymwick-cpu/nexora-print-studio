import test from 'node:test';
import assert from 'node:assert/strict';
import {fitImage,quality,effectivePpi,exportSize,validateProject} from '../src/model.js';
test('180px square on a 3m x 1.5m banner is only 3.048 ppi and must fail',()=>{
  const item={type:'image',pw:180,ph:180,...fitImage(180,180,3000,1500)};
  assert.deepEqual(fitImage(180,180,3000,1500),{x:750,y:0,w:1500,h:1500});
  assert.equal(effectivePpi(item),3.048);assert.equal(quality(item,'banner').level,'bad');
  item.vector={};assert.equal(quality(item,'banner').level,'warn');
});
test('cover preserves aspect ratio and reveals cropping',()=>{
  assert.deepEqual(fitImage(180,180,3000,1500,'cover'),{x:0,y:-750,w:3000,h:3000});
});
test('quality uses placed dimensions, not output pixel count',()=>{
  const item={type:'image',pw:1200,ph:600,x:0,y:0,w:254,h:127};
  assert.equal(effectivePpi(item),120);assert.equal(quality(item,'banner').level,'good');assert.equal(quality(item,'poster').level,'warn');assert.equal(quality(item,'close').level,'bad');
  assert.equal(quality({type:'text'},'close').level,'good');
});
test('large raster export prevented but 60 ppi banner fits memory budget',()=>{
  assert.deepEqual(exportSize({w:3000,h:1500},60),{w:7087,h:3543,safe:true});
  assert.equal(exportSize({w:3000,h:1500},300).safe,false);
});
const project=()=>({version:1,doc:{name:'Test',w:3000,h:1500,profile:'banner',background:'#ffffff',transparent:false},items:[]});
test('project validation rejects bad format, unknown fonts and active image content',()=>{
  assert.equal(validateProject(project(),['lato']).version,1);
  const p=project();p.doc.w=Infinity;assert.throws(()=>validateProject(p,[]));
  p.doc.w=3000;p.items=[{id:'a',name:'x',type:'image',x:0,y:0,w:100,h:100,pw:100,ph:100,src:'data:image/svg+xml,<svg onload="alert(1)"/>'}];assert.throws(()=>validateProject(p,[]));
  p.items=[{id:'a',name:'x',type:'text',text:'Hi',font:'unknown',x:0,y:0,size:10,color:'#000000'}];assert.throws(()=>validateProject(p,['lato']));
});
test('untrusted trace paths cannot contain SVG markup',()=>{
  const p=project();p.items=[{id:'a',name:'x',type:'image',x:0,y:0,w:10,h:10,pw:1,ph:1,src:'data:image/png;base64,AAAA',vector:{w:1,h:1,paths:[{d:'M0 0L1 1Z',fill:'rgb(0,0,0)',opacity:1}]}}];
  validateProject(p,[]);p.items[0].vector.paths[0].d='<script/>';assert.throws(()=>validateProject(p,[]));
});
