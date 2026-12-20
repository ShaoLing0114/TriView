'use strict';
// 仅依赖 Node.js 自带模块。模拟界面事件和浏览器存储，不包含浏览器像素截图测试。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const html = read('index.html');
const assets = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
for (const m of html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)) read(m[1]);
const scripts=assets.map(read);
function run(list,label) {
  const env = vm.createContext({console,require,URL,Blob,setInterval,clearInterval,clearTimeout,setTimeout,process});
  const load = (script,filename)=>vm.runInContext(script,env,{filename});
  load(read('tests/dom.js'),'dom.js');
  list.forEach((source,i)=>load(source,assets[i]));
  load(read('tests/exercises.js'),'exercises.js');
  console.log('通过',label);
}
run(scripts,'源码');
if(process.argv[2]){
  const page=fs.readFileSync(process.argv[2],'utf8');
  if(/<script src=|<link rel="stylesheet"/i.test(page)) throw Error('单文件仍有外部依赖');
  const standalone=[...page.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)].map(x=>x[1]);
  if(standalone.length!==scripts.length||scripts.some((s,i)=>s!==standalone[i]))throw Error('脚本不同步，请重新打包');
  run(standalone,'单文件');
}
