'use strict';
// AI 助教的纯逻辑回归：不联网、不需要浏览器或真实 API Key。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const ctx = {
  console, URL, setTimeout, clearTimeout, Date, Math,
  window: {}, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/core.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/ai.js'), 'utf8'), ctx);
const run = code => vm.runInContext(code, ctx);
assert.equal(run("aiEndpoint('https://api.deepseek.com')"), 'https://api.deepseek.com/chat/completions');
assert.equal(run("aiEndpoint('https://api.deepseek.com/v1/')"), 'https://api.deepseek.com/chat/completions');
assert.equal(run("aiEndpoint('http://127.0.0.1:11434/v1/chat/completions')"), 'http://127.0.0.1:11434/v1/chat/completions');
assert.equal(run("aiEndpoint('https://open.bigmodel.cn/api/paas/v4')"), 'https://open.bigmodel.cn/api/paas/v4/chat/completions');
assert.equal(run("aiState.settings={baseUrl:'http://127.0.0.1:11434/v1',apiKey:'',model:'local'};aiConfigured()"), true);
assert.equal(run("aiState.settings={baseUrl:'https://api.openai.com/v1',apiKey:'',model:'gpt-4o-mini'};aiConfigured()"), false);
assert.equal(run("aiState.settings.apiKey='test';aiConfigured()"), true);
assert.equal(run("aiFileKind('课本.PDF')"), 'pdf');
assert.equal(run("aiFileKind('讲义.docx')"), 'docx');
assert.equal(run("aiFileKind('旧题.doc')"), 'doc-legacy');
assert.equal(run("aiFileKind('笔记.md')"), 'text');
assert.equal(run("aiFileKind('图片.png')"), '');
assert.equal(run('aiSize(1536)'), '2 KB');
assert.equal(run('aiHost("https://api.deepseek.com/v1")'), 'api.deepseek.com');
assert.equal(run("'contextLimit' in aiDefaultSettings()"), false);
assert.equal(run("aiDefaultSettings().model==='deepseek-flash'&&aiDefaultSettings().visionModel==='deepseek-flash'&&aiDefaultSettings().visionScope==='auto'"), true);
assert.equal(run("aiState.settings=aiDefaultSettings();aiVisionReady()"), true);
assert.equal(run("aiState.settings.visionModel='';aiVisionReady()"), false);
assert.equal(run("aiState.settings.visionModel='qwen-vl-plus';aiVisionReady()"), true);
assert.equal(run("aiSplitQuiz('## 题目\\n1. 题干\\n\\n## 答案与解析\\n1. 答案').before.includes('题干')"), true);
assert.equal(run("aiSplitQuiz('## 题目\\n1. 题干\\n\\n## 答案与解析\\n1. 答案').after.startsWith('## 答案与解析')"), true);
assert.equal(run("aiSplitQuiz('只有题干没有答案标题')"), null);
assert.equal(run("AI_MODES.quiz.defaultPrompt.includes('输出前必须逐图严格校对')&&AI_MODES.quiz.defaultPrompt.includes('绝不要输出可能误导的图形')"), true);
assert.equal(run("typeof aiAuditSvg==='function'&&typeof aiSanitizeSvg==='function'"), true);
// 输入不设上限：小资料、超长资料、多份资料都全文带入；不相关段落和结尾也不截断。
assert.equal(run(`(()=>{aiState.docs=[{id:'s',name:'小.txt',kind:'text',status:'ready',enabled:true,text:'机械制图小资料 '.repeat(20)}];let c=aiSelectContext();return c.chars===aiState.docs[0].text.length&&!c.truncated&&c.docs.length===1})()`), true);
assert.equal(run(`(()=>{let parts=[];for(let i=0;i<180;i++){parts.push('章节片段'+i+' '+'普通内容'.repeat(120));if(i===157)parts.push('截交线：平面与立体表面的交线。')}aiState.docs=[{id:'l',name:'长教材.txt',kind:'text',status:'ready',enabled:true,text:parts.join('\\n')+'\\nEND_MARK'}];let c=aiSelectContext();return !c.truncated&&c.chars===aiState.docs[0].text.length&&c.text.includes('截交线：')&&c.text.includes('章节片段0')&&c.text.includes('END_MARK')&&!c.docs[0].excerpt})()`), true);
assert.equal(run(`(()=>{aiState.docs=[{id:'a',name:'A.txt',kind:'text',status:'ready',enabled:true,text:'A开头 '+('alpha数据'.repeat(5000))},{id:'b',name:'B.txt',kind:'text',status:'ready',enabled:true,text:'B开头 '+('beta数据'.repeat(5000))}];let c=aiSelectContext();return c.chars===aiState.docs[0].text.length+aiState.docs[1].text.length&&c.text.includes('A开头')&&c.text.includes('B开头')&&c.docs.length===2})()`), true);
assert.equal(run(`(()=>{aiState.docs[0].enabled=false;let c=aiSelectContext();return c.docs.length===1&&c.docs[0].name==='B.txt'})()`), true);
// 对话历史同样不截断：20 条、每条 8002 字的长历史全部进入下一次请求，当前问题只出现一次。
assert.equal(run(`(()=>{let h=Array.from({length:20},(_,i)=>({role:i%2?'assistant':'user',content:'H'+i+'x'.repeat(8000)}));let m=aiBuildMessages('solve','FINAL','CTX',h);return m.length===22&&m[0].role==='system'&&m[1].content.length===8002&&m[20].content.startsWith('H19')&&m[21].content==='FINAL'})()`), true);
// 多模态：选中资料可全是页面图/插图；请求把图片编码成 OpenAI 兼容的 image_url，系统提示说明随附图片数量。
assert.equal(run(`(()=>{aiState.docs=[{id:'scan',name:'扫描件.pdf',kind:'pdf',status:'ready',enabled:true,text:'',chars:0,images:[{name:'第 1 页',mime:'image/jpeg',dataUrl:'data:image/jpeg;base64,AAAA'},{name:'第 2 页',mime:'image/jpeg',dataUrl:'data:image/jpeg;base64,BBBB'}]}];let c=aiSelectContext();window.__pics=c.images;return c.docs.length===1&&c.chars===0&&c.images.length===2&&c.docs[0].images===2&&c.text===''})()`), true);
assert.equal(run(`(()=>{let m=aiBuildMessages('solve','请读图解题','',[],window.__pics);let u=m.at(-1);return Array.isArray(u.content)&&u.content.length===3&&u.content[0].type==='text'&&u.content[1].type==='image_url'&&u.content[1].image_url.url==='data:image/jpeg;base64,AAAA'&&u.content[2].image_url.url==='data:image/jpeg;base64,BBBB'&&m[0].content.includes('附上了 2 张资料原页或插图')&&m[0].content.includes('不要猜测')})()`), true);
// 空间实验室真实状态：只有明确带入时才进入系统上下文；模型必须按实际投影差异解释，而不是凭移动方向猜测。
assert.equal(run(`(()=>{let m=aiBuildMessages('explain','解释刚刚的移动','已有资料',[],undefined,'【空间实验室当前真实状态】正视图：整张投影图未变化；俯视图：变化 2 格');return m.length===2&&m[0].role==='system'&&m[0].content.includes('当前真实几何内核读取')&&m[0].content.includes('正视图：整张投影图未变化')&&m[0].content.includes('优先于按移动方向猜测')&&m[0].content.includes('已有资料')})()`), true);
assert.equal(run(`(()=>{let m=aiBuildMessages('solve','普通问题','',[],undefined);return !m[0].content.includes('空间实验室当前真实几何内核读取')})()`), true);
// 浏览器端解析库必须完整内嵌在数据文件中，供离线/单文件按需加载。
const data = fs.readFileSync(path.join(root, 'js/ai-vendor-data.js'), 'utf8');
for (const key of ['pdf:', 'pdfWorker:', 'jszip:', 'marked:', 'dompurify:', 'katex:', 'autoRender:', 'html2canvas:', 'jspdf:']) assert(data.includes(key), 'missing vendor ' + key);
for (const font of ['KaTeX_Main-Regular.woff2', 'KaTeX_Math-Italic.woff2']) assert(fs.existsSync(path.join(root, 'js/vendor/fonts', font)), font);
console.log('AI 助教逻辑回归通过：端点、本地/云端鉴权、文件类型、题目答案解析拆分、全文/全历史不截断、多模态图片消息、生图校对规则与内嵌依赖。');
