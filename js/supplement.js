'use strict';
// 5.1 题图。局部图用 3 / 1.5 两种线宽。其他图标作辅助示意。
(function(){
const put=(k,s,plate=false)=>{art['x_'+k]=s;if(plate)plates.add('x_'+k)};
const p=(d,w=3,f='none',dash='')=>'<path stroke-width="'+w+'" d="'+d+'" fill="'+f+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
const t=(x,y,s,n=22)=>'<text x="'+x+'" y="'+y+'" font-size="'+n+'">'+s+'</text>';
const c=(x,y,r,w=3,d='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke-width="'+w+'"'+(d?' stroke-dasharray="'+d+'"':'')+'/>';
const b=(x,y,w,h,l=3,f='none')=>p('M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z',l,f);
const thin=d=>p(d,1.5),ax=d=>p(d,1.5,'none','28 5 2 5'),fill=d=>p(d,0,'#132028'),hat=(d,rev=false)=>p(d,3,rev?'url(#reverse)':'url(#hatch)');
const group=(x,y,s)=>'<g transform="translate('+x+' '+y+')">'+s+'</g>';
function cross(x,y,r){return group(x,y,ax('M-'+r+' 0H'+r+'M0 -'+r+'V'+r))}
const avg=thin('M40 175H460');
put('profile',avg+p('M44 175l14 -16 15 25 20 -48 22 74 14 -20 20 10 10 -35 23 -35 13 25 14 -10 25 80 12 -30 10 14 12 -46 10 9 15 -62 22 82 15 -25 23 35 14 -17 10 20 12 -29 12 14 15 -55 18 26 12 14')+thin('M293 110H470M234 225H470M464 110V225')+fill('M464 110l-3 18h6ZM464 225l-3 -18h6Z')+t(457,96,'Rz')+t(250,286,'粗糙度轮廓 · 取样段示意',19));
let sample='',wave='M50 169';
for(let i=1;i<=80;i++)wave+='L'+(50+5*i)+' '+Math.round(169+26*Math.sin(i*2.4)+12*Math.sin(i*.7));
for(let i=0;i<=5;i++)sample+=thin('M'+(50+i*80)+' 90v153')+(i?t(10+i*80,78,i,19):'');
put('sample',p(wave,2)+sample+thin('M50 116H450M50 230H450M50 169H450')+t(250,282,'等长连续取样 · 默认示意',19));
put('values',t(250,42,'相对中线高度 / μm')+['甲','乙'].map((v,j)=>{
 const a=j?[-4,-1,-1,1,1,4]:[-3,-2,-1,1,2,3];
 return group(0,110+j*135,t(50,7,v)+thin('M85 0H454')+a.map((k,i)=>group(115+60*i,0,p('M0 0V'+(-k*10),5)+t(0,k<0?60:-46,(k>0?'+':'')+k,19))).join(''))
}).join(''));
function rough(x,y,kind,txt=''){
 return group(x,y,thin('M-23 -39.84L0 0L46 -79.68'+(kind===1?'M-23 -39.84H23':'')+(txt?'M46 -79.68H145':''))+(kind===2?c(0,-24,12,1.5):'')+(txt?t(95,-50,txt,24):''));
}
put('rough',[0,1,2].map((j)=>rough(100+j*150,195,j)+t(100+j*150,258,'甲乙丙'[j])).join(''),true);
const shaft=b(60,137,380,146)+ax('M45 210H455');
put('surface',shaft+rough(202,137,1,'Ra 1.6'),true);
put('badfinish',shaft+rough(202,137,2,'Ra 1.6'),true);
const symbols={
 perp:thin('M-14 12H14M0 12V-13'),flat:thin('M-17 9L-9 -9H17L9 9Z'),par:thin('M-12 12L0 -12M-1 12L11 -12'),
 coax:c(0,0,13,1.5)+c(0,0,7,1.5),pos:c(0,0,11,1.5)+thin('M-16 0H16M0 -16V16'),straight:thin('M-16 0H16'),
 run:thin('M-8 13L7 -13')+fill('M7 -13l-11 13 5 3Z'),total:thin('M-14 13L1 -13M-14 13H-2L13 -13')+fill('M1 -13l-11 13 5 3ZM13 -13l-11 13 5 3Z')
};
function frame(x,y,kind,n,ds=[]){
 let a=b(0,0,46,46,1.5)+group(23,23,symbols[kind]),xx=46;
 for(const s of [n,...ds]){
  let w=s.length>3?108:s.length>1?75:46;
  a+=thin('M'+xx+' 0h'+w+'v46h-'+w)+t(xx+w/2,31,s,24);xx+=w;
 }
 return group(x,y,a)
}
put('perp',b(69,109,190,142)+frame(241,31,'perp','0.05',['A'])+thin('M241 54H27V176H69M150 251V287')+fill('M69 176l-19 -3v6ZM138 251h24l-12 17Z')+b(130,287,40,40,1.5)+t(150,315,'A'),true);
function set(k,items){put(k,items.map(([s,n,...d],j)=>frame(123,30+80*j,s,n,d)+t(69,62+80*j,'甲乙丙丁'[j])).join(''),true)}
set('frame',[['flat','0.02'],['par','0.03','A'],['coax','⌀0.04','A-B'],['pos','⌀0.1','A','B','C']]);
set('axisframes',[['straight','⌀0.006'],['coax','⌀0.01','A'],['run','0.02','A'],['total','0.05','A']]);
for(const bad of [false,true])put(bad?'badflat':'flat',b(56,159,388,124)+thin('M223 82H121V159')+fill('M121 159l-3 -20h6Z')+frame(223,59,'flat','0.02',bad?['A']:[]),true);
put('process',ax('M30 175H470')+p('M50 71H194V139H218V119H440L452 131V219L440 231H218V211H194V279H50ZM194 139V211M218 119V231M440 119V231')+thin('M206 139L285 61H390')+t(338,52,'槽部',19));
put('drill',hat('M45 66H181V209L250 249L319 209V66H455V301H45Z')+ax('M250 38V275')+thin('M181 209H319'),true);
const blank=b(54,71,392,208)+ax('M71 175H462');
put('hidden',blank);
put('thread',blank+p('M446 113H222V237H446M446 124H153V226H446M153 124L124 175L153 226',1.5,'none','10 5'),true);
function wheel(x,y,r,m,bad=false){
 return cross(x,y,r+m+12)+c(x,y,r+m)+c(x,y,r,1.5,bad?'10 6':'26 5 2 5')+c(x,y,r-1.25*m,1.5)+c(x,y,Math.round(.32*r));
}
put('gear',wheel(250,175,122,14),true);
put('badgear',wheel(250,175,122,14,true),true);
put('mesh',wheel(171,175,130,10)+wheel(381,175,80,10),true);
put('keyway',hat('M250 29a146 146 0 1 0 0 292a146 146 0 1 0 0 -292ZM214 105V76H286V105A78.715 78.715 0 1 1 214 105Z')+hat('M214 105V131H286V105A78.715 78.715 0 1 1 214 105Z',true)+b(214,84,72,47,3,'white')+thin('M214 108l24 -24M214 124l40 -40M223 131l47 -47M239 131l47 -47M255 131l31 -31M271 131l15 -15')+cross(250,175,158));
  put('bearing',b(63,136,374,78)+ax('M45 175H455')+[54,214].map(y=>b(205,y,90,82)+group(250,y+41,p('M-28 0H28M0 -28V28',3))).join(''),true);
let sp=ax('M250 12V338M146 42V305M354 42V305');
for(let j=0;j<4;j++){let y=46+68*j;
 sp+=c(146,y,15)+c(354,y+34,15)+thin('M136 '+(y+10)+'l20 -20M344 '+(y+44)+'l20 -20')+p('M146 '+(y-15)+'l208 34M146 '+(y+15)+'l208 34');
}
put('spring',sp+t(250,334,'簧丝截面与中径示意',17));
put('bolt',b(164,38,172,40)+b(215,78,70,234)+b(155,224,190,15)+b(169,239,162,52)+thin('M215 239V291M285 239V291')+
[78,151].map((y,j)=>[56,296].map(x=>b(x,y,148,73,3,j?'url(#hatch)':'url(#reverse)')).join('')).join('')+ax('M250 19V330')+t(87,319,'结构简图',16));
function table(top,cols,rows,h=52){
 const w=cols.reduce((a,b)=>a+b),x=(500-w)/2;
 let a=b(x,top,w,h*rows.length,2);
 for(let j=0;j<rows.length;j++){
  let xx=x;
  if(j)a+=thin('M'+xx+' '+(top+j*h)+'h'+w);
  rows[j].forEach((s,i)=>{if(!j&&i)a+=thin('M'+xx+' '+top+'v'+(h*rows.length));a+=t(xx+cols[i]/2,top+j*h+h/2+7,s,19);xx+=cols[i]})
 }
 return a;
}
put('bom',table(54,[60,152,70,160],[['序号','名称','数量','图号或标准'],['3','平垫圈 10','4','GB/T 97.1'],['2','轴套','2','07-03'],['1','底座','1','07-01']])+t(250,303,'明细栏摘录',18));
put('card',t(250,80,'技术要求')+t(250,121,'调质处理　28～32 HRC',20)+table(176,[100,113,95,115],[['名称','轴套','图号','07-03'],['材料','45','比例','2∶1']]));
put('locator',b(82,110,332,66,3,'url(#hatch)')+b(82,176,332,78,3,'url(#reverse)')+thin('M166 142L95 69H42M353 211L400 299H457')+fill('M161 142a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M348 211a5 5 0 1 0 10 0a5 5 0 1 0 -10 0')+t(66,56,1)+t(431,290,2));
put('mount',b(51,86,398,178)+[104,396].map(x=>c(x,175,24)+cross(x,175,36)).join('')+c(250,175,53)+c(250,175,31)+cross(250,175,70)+thin('M104 215V306M396 215V306M104 298H396')+fill('M104 298l19 -3v6ZM396 298l-19 -3v6Z')+t(250,289,'160'));
for(const bad of [false,true])put(bad?'badbush':'bush',b(40,130,420,90,3,bad?'url(#reverse)':'none')+b(132,67,236,63,3,'url(#hatch)')+b(132,220,236,63,3,'url(#hatch)')+ax('M22 175H478'),true);
put('sheet',b(40,27,420,297,1.5)+b(65,32,390,287)+b(275,268,180,51,1.5)+t(367,300,'标题栏',19)+thin('M54 123L118 66H177')+t(147,57,'a',19)+thin('M457 180L387 217H343')+t(364,207,'c',19));
put('tools',p('M52 255V115L192 255ZM72 235V163L144 235ZM220 255V125L445 255ZM240 235V160L370 235Z')+t(119,291,'45°')+t(338,291,'30°')+thin('M28 266H472'));
function cone(y,flip){
 const x=flip?278:78,v=flip?153:353;
 return group(x,y,p('M0 -37L148 -63V63L0 37Z')+ax('M-13 0H165'))+c(v,y,63)+c(v,y,37)+cross(v,y,76)+t(37,y+8,flip?'乙':'甲');
}
put('cones',cone(91,false)+cone(259,true),true);
// 第三角：后部为高台，右视图前方在左。
put('third',b(57,28,189,113)+p('M57 79H246M57 310V190H246V310ZM57 257H246M316 310V257H378V190H429V310Z')+t(151,340,'主视图',18)+t(150,172,'甲',18)+t(375,340,'乙',18));
put('layers',t(130,64,'图层')+t(347,64,'对象线型')+['外轮廓','不可见轮廓','轴线','尺寸'].map((s,i)=>t(130,115+i*58,s,20)+p('M242 '+(108+i*58)+'H446',i?1.5:3,'none',['','10 5','26 5 2 5',''][i])).join(''));
put('cad',p('M80 280L400 40')+thin('M80 280H400V40M384 280V264H400')+t(237,311,'40')+t(432,172,'30')+t(90,258,'A')+t(431,52,'B'));
put('blocks',[0,1,2].map(i=>group(87+i*163,175,b(-53,-104,106,208)+[-53,53].map(y=>c(0,y,23)+cross(0,y,32)).join(''))).join('')+t(250,320,'同一孔组 · 三处插入',19));
put('center',b(79,102,342,146)+ax('M23 175H477')+p('M79 148L116 169H130V181H116L79 202M421 148L384 169H370V181H384L421 202',1.5,'none','9 5')+thin('M21 140L79 148M21 210L79 202M479 140L421 148M479 210L421 202')+t(250,296,'两端顶尖定位示意',19));
put('arc',thin('M101 60V281H438M211 60V281M101 171H438')+p('M101 60V171A110 110 0 0 0 211 281H438')+thin('M211 171L133.22 248.78')+t(230,160,'O')+t(186,240,'R'));
put('arcs',c(130,233,70)+c(370,233,70)+cross(130,233,80)+cross(370,233,80)+thin('M130 233L250 143L370 233')+p('M186 191A80 80 0 0 0 314 191')+t(250,131,'O')+t(250,338,'双外切 · 原理示意',18));
put('fit',t(250,61,'公称直径 30 mm')+table(94,[112,142,142],[['要素','上偏差','下偏差'],['孔','＋21','0'],['轴','−7','−20']])+t(250,295,'极限偏差单位　μm',18));
put('stack',b(43,98,33,160,3,'url(#hatch)')+b(424,98,33,160,3,'url(#hatch)')+b(76,123,21,110)+b(403,123,21,110)+b(112,105,276,146,3,'url(#reverse)')+thin('M76 98V50M424 98V50M76 60H424')+fill('M76 60l20 -3v6ZM424 60l-20 -3v6Z')+t(250,50,'40.30')+t(250,301,'中间件宽 38　两侧垫片各厚 1',20)+t(250,330,'间隙放大示意 · mm',16));
})();
