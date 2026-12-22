import {BrowserSession} from './cdp.mjs';
import {pathToFileURL} from 'node:url';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const reportDir=join(root,'reports');mkdirSync(reportDir,{recursive:true});
const b=new BrowserSession({executable:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',width:1440,height:940});
const ev=x=>b.evaluate(x), shot=k=>b.screenshot(join(reportDir,'v6-'+k+'.png'));
const click=s=>ev(`document.querySelector('${s}').click()`),act=s=>click('[data-act="'+s+'"]');
const example=s=>ev(`(()=>{const t=document.querySelector('[data-opt=example]');t.value='${s}';t.dispatchEvent(new Event('change',{bubbles:true}))})()`);
try{
 await b.launch();await b.setOffline(true);
 await b.goto(pathToFileURL('dist/TriView_v6_0.html').href);
 await shot('home');assert.equal(await ev('document.querySelectorAll("[data-grade]").length'),4);
 await click('[data-grade=university]');await click('[data-route=experiment]');await click('[data-route=build]');
 await shot('build');
 await act('clear');await click('[data-shape=cylinder]');
 async function pointer(selector,x=.5,y=.5,dx=0,dy=0){
   const [X,Y]=await ev(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return [r.x+r.width*${x},r.y+r.height*${y}]})()`);
   for(const [type,u,v] of [['mousePressed',X,Y],['mouseMoved',X+dx,Y+dy],['mouseReleased',X+dx,Y+dy]])
     await b.conn.send('Input.dispatchMouseEvent',{type,x:u,y:v,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
 }
 await pointer('#m-iso');assert.equal(await ev('document.querySelectorAll(".m-list button").length'),1);
 await pointer('#m-iso',.5,.46);assert.equal(await ev('document.querySelectorAll(".m-list button").length'),2);
 await act('move');await pointer('#m-iso',.5,.46,35,5);
 await act('undo');await act('redo');
 assert.equal(await ev('document.querySelectorAll(".m-list button").length'),2);
 await ev(`(()=>{const dt=new DataTransfer(),el=document.querySelector('[data-shape=cone]'),cv=document.querySelector('#m-iso'),r=cv.getBoundingClientRect();
 el.dispatchEvent(new DragEvent('dragstart',{dataTransfer:dt,bubbles:true}));
 cv.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,clientX:r.left+r.width*.65,clientY:r.top+r.height*.6}));})()`);
 assert.equal(await ev('document.querySelectorAll(".m-list button").length'),3);
 await ev('window.prompt=()=>"测试模型"');await act('save');await act('saved');
 assert.ok(await ev("document.querySelector('.m-gallery').innerText.includes('测试模型')"));
 await b.reload();await ev("go(8)");
 assert.equal(await ev('document.querySelectorAll(".m-list button").length'),3);
 await act('saved');await act('load0');
 await example('法兰盘');await shot('flange');
 await act('derive');await shot('reverse');
 await act('apply');await act('verify');
 assert.match(await ev('document.getElementById("m-message").innerText'),/全部符合/);
 await act('undo');await act('redo');
 assert.equal(await ev("document.querySelectorAll('.m-diff svg').length"),3);
 await act('reverse');await act('challenge');
 assert.ok(await ev("document.querySelectorAll('.m-diff rect').length>0"));
 await act('reverse');
 await ev("(()=>{const t=document.querySelector('[data-opt=cad]');t.value='4';t.dispatchEvent(new Event('change',{bubbles:true}))})()");
 await shot('cad');await act('cad4');await ev('closeBox()');
 await act('empty');await pointer('#m-board0',.5,.5,40,0);await act('solve');
 assert.match(await ev('document.querySelector("#maker [role=status]").textContent'),/无法对齐/);
 await act('legacy');await ev('go(9);Home6.show("grade")');
 await b.setViewport(390,850);await shot('mobile');
 for(const k of ['primary','junior','high','university']){
   await ev(`Home6.show('grade');Home6.choose('${k}');Home6.open('experiment');Home6.open('build')`);
   assert.ok(await ev("document.documentElement.scrollWidth<=innerWidth"));
   await act('reverse');assert.ok(await ev("document.documentElement.scrollWidth<=innerWidth"));
   await ev("Home6.open('blocks')");assert.equal(await ev("document.querySelectorAll('.sp-gate').length"),0);
 }
 await ev("Home6.show('practice');Home6.open(0)");assert.ok(await ev('!!qnow()'));
 assert.equal(b.exceptions.length,0);console.log('OK');
}finally{console.log(b.exceptions.slice(0,2));if(b.conn)await b.close()}
