'use strict';
// 教材练习局部图。坐标单位为 SVG 用户单位，显示比例随屏幕变化。
// 粗、细线宽为 3 和 1.5。错误图仅用作辨错题，答案图独立生成。
const plates = new Set();
(function buildPlates(){
  const black='#132028', teal='#037d77';
  function path(d,w=3,fill='none',dash='',stroke=black){
    return '<path d="'+d+'" stroke="'+stroke+'" stroke-width="'+w+'" fill="'+fill+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  }
  const thin=d=>path(d,1.5), guide=d=>path(d,1.65,'none','7 5',teal);
  const circle=(x,y,r,w=3)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke-width="'+w+'"/>';
  const box=(x,y,w,h)=>path('M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z');
  const hatch=(d,flipped=false)=>path(d,3,flipped?'url(#reverse)':'url(#hatch)');
  function text(x,y,s,size=23,angle=0){
    return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" transform="rotate('+angle+' '+x+' '+y+')">'+s+'</text>';
  }
  function rotate(deg,x,y,s){return '<g transform="rotate('+deg+' '+x+' '+y+')">'+s+'</g>'}
  // 由中心向两端布置长画，中心交点落在实画内，首末段为长画。
  function axis(x,y,len,angle=0){
    const count=Math.max(1,Math.round(len/34)),step=len/count;
    let d='';
    for(const sign of [-1,1])for(let i=0;i<count;i++){
      const m=x+sign*(i+.5)*step;
      d+='M'+(x+sign*i*step)+' '+y+'H'+(m-sign*5)+'M'+(m-sign*.85)+' '+y+'h'+(sign*1.7)+'M'+(m+sign*5)+' '+y+'H'+(x+sign*(i+1)*step);
    }
    return rotate(angle,x,y,thin(d));
  }
  const cross=(x,y,r)=>axis(x,y,r)+axis(x,y,r,90);
  // 箭头尖端在 (x,y)，方向以画面正右为 0°，角度顺时针增长。
  const arrow=(x,y,a=0,l=19,b=3)=>rotate(a,x,y,path('M'+x+' '+y+'l-'+l+' -'+b/2+'v'+b+'Z',0,black));
  function dim(x1,x2,y,s,w=1.5){
    return path('M'+x1+' '+y+'H'+x2,w)+arrow(x1,y,180)+arrow(x2,y)+text((x1+x2)/2,y-8,s);
  }
  const vertical=(x,y1,y2,s)=>rotate(-90,x,y2,dim(x,x+y2-y1,y2,s));
  function plate(key,svg){art[key]=svg;plates.add(key)}
  const blank=box(70,123,360,165),ends=thin('M70 123V64M430 123V64');
  plate('dim',blank+ends+dim(70,430,74,'80'));
  plate('wideBad',blank+ends+dim(70,430,74,'80',3));
  plate('mmBad',blank+ends+dim(70,430,74,'80 mm'));
  plate('parallelBad',blank+thin('M70 123V47M430 123V85')+rotate(6,70,57,dim(70,70+360/Math.cos(Math.PI/30),57,'80')));
  const holed=box(44,110,412,184)+[140,360].map(x=>circle(x,202,36)+cross(x,202,52)).join('');
  for(const bad of [false,true]){
    plate(bad?'holesBad':'holes',holed+rotate(-60,360,202,
      thin('M324 202H558')+arrow(324,202,180)+arrow(396,202)+text(515,193,bad?'2×12':'2×Φ12',22)));
  }
  const stepside=path('M70 155H214V197H430V294H70Z');
  for(const bad of [false,true]){
    const short=bad?51:105,long=bad?105:51;
    plate(bad?'orderBad':'chain',stepside+thin('M70 155V41M214 155V'+(short-10)+'M430 197V'+(long-10))+dim(70,214,short,'32')+dim(70,430,long,'80'));
  }
  const ring=circle(250,176,113);
  plate('axis',ring+cross(250,176,129));
  plate('axisBad',ring+path('M121 176H379M250 47V305',1.5,'none','9 6'));
  plate('hole',box(61,64,378,222)+circle(250,175,57)+cross(250,175,71));
  for(const bad of [false,true]){
    plate(bad?'circleBad':'circleDim',art.axis+rotate(-34,250,176,thin('M137 176H363')+arrow(137,176,180)+arrow(363,176)+text(311,167,bad?'R32':'Φ32')));
    const round=path('M65 61H308A112 112 0 0 1 420 173V291H65Z');
    plate(bad?'radiusBad':'radius',round+rotate(-38,308,173,thin('M308 173H420')+arrow(420,173)+text(357,164,bad?'Φ16':'R16',21)));
  }
  plate('types',[['',3],['13 6',1.5],['33 4 2 4',1.5],['',1.5]].map(([dash,w],i)=>path('M108 '+(65+i*73)+'H437',w,'none',dash)+text(64,73+i*73,'①②③④'[i])).join(''));
  plate('allLines',path('M85 69H402',3,'none','35 5 2 5')+path('M85 141H432',1.5,'none','36 5 2 5 2 5')+path('M85 213H403',1.5,'none','12 6')+path('M85 285Q102 274 118 285T151 285T184 285T217 285T250 285T283 285T316 285T349 285T382 285T415 285',1.5));
  plate('angle',path('M76 290H442V310H28L257 81L271 95Z')+thin('M282 290A206 206 0 0 0 221.664 144.336')+arrow(282,290,90)+arrow(221.664,144.336,-135)+text(285,198,'45°'));
  // 孔径及板轮廓，定位尺寸特意留待学生判断。
  plate('drawing60',box(57,95,360,200)+circle(295,181,40)+cross(295,181,54)+thin('M57 95V40M417 95V40M417 95H476M417 295H476')+dim(57,417,50,'90')+vertical(466,95,295,'50')+rotate(-45,295,181,thin('M255 181H395')+arrow(255,181,180)+arrow(335,181)+text(364,173,'Φ20',20)));
  plate('book219',box(70,59,360,240)+circle(198,115,22)+cross(198,115,35)+thin('M70 59V30M198 80V30M70 59H23M163 115H23')+dim(70,198,40,'32')+vertical(33,59,115,'14')+text(250,332,'前',18));
  const main='M55 66H445V284H55Z';
  for (let flip of [false,true]){
    plate(flip?'hatchBad':'section',hatch('M55 66H445V127H55Z')+hatch('M55 223H445V284H55Z',flip)+path('M55 127V223M445 127V223')+axis(250,175,212));
    plate(flip?'halfBad':'half',path('M118 57H382V293H118Z')+hatch('M305 57H382V293H305Z')+(flip?path('M250 44V306'):axis(250,175,133,90)));
  }
  plate('drawing43',path(main)+hatch('M55 66H281C257 100 309 124 278 172S305 233 275 284H55V219H196V131H55Z').replace('stroke-width="3"','stroke-width="0"')+path('M55 131H196V219H55')+thin('M281 66C257 100 309 124 278 172S305 233 275 284')+axis(128,175,91));
  // 剖切位置使用短粗线、相同字母与指向投射方向的箭头。
  function mark(x,y,dir,label,side){
    const sideOff=side*22;
    return rotate(dir,x,y,path('M'+(x-11)+' '+y+'h22',5)+path('M'+x+' '+(y+38)+'v-38',2)+arrow(x,y,-90,18,5)+rotate(-dir,x+sideOff,y+27,text(x+sideOff,y+34,label,21)));
  }
  const cutPlate=box(75,85,350,180)+circle(250,175,33)+axis(250,175,192)+axis(250,175,120,90)+mark(250,58,-90,'A',1)+mark(250,292,-90,'A',-1);
  plate('cutA',cutPlate);
  plate('book201',cutPlate);plate('book203',cutPlate);
  plate('book202',box(75,85,350,180)+box(157,135,186,80)+axis(250,175,120,90)+mark(250,58,-90,'B',1)+mark(250,292,-90,'B',-1));
  plate('book204',box(51,113,398,124)+axis(250,175,89,90)+path('M220 113H280V237H220Z',1.5,'url(#hatch)')+path('M51 113H449M51 237H449'));
  plate('book205',art.types);
  function stepped(turn,edge){
    return box(75,57,350,225)+circle(156,124,42)+circle(346,216,42)+axis(156,124,56,90)+axis(346,216,56,90)+
      path('M44 124H'+turn+'V216H456',1.5,'none','25 4 2 4')+
      path('M'+(turn-14)+' 124h14v14M'+turn+' 202v14h14',5)+
      mark(44,124,0,'A',-1)+mark(456,216,0,'A',1)+(edge?path('M235 57V282'):'');
  }
  plate('steps',stepped(251,false));plate('stepBad',stepped(235,true));plate('stepFixed',stepped(267,true));
  plate('book207',box(72,50,356,237)+circle(250,113,36)+path('M154 192H346A29 29 0 0 1 346 250H154A29 29 0 0 1 154 192Z')+axis(250,168,135,90)+axis(250,113,49)+axis(250,221,139));
  plate('rotateCut',circle(250,177,132)+circle(250,177,26)+axis(250,177,146,90)+axis(250,177,159)+circle(157,177,19)+axis(157,177,32,90)+mark(90,177,0,'A',-1)+rotate(-38,250,177,circle(343,177,19)+axis(343,177,32,90)+path('M250 177H412',1.5,'none','23 4 2 4'))+path('M234 177H250L262 167.625',5)+mark(376.08,78.49,-38,'A',1));
  plate('outerThread',path('M66 102H416L434 120V230L416 248H66Z M192 102V248M416 102V248')+thin('M192 117H431M192 233H431')+axis(250,175,200));
  const sleeve=hatch('M62 56H438V123H62Z M62 227H438V294H62Z')+path('M62 123V227M438 123V227')+axis(250,175,204);
  plate('innerThread',sleeve+thin('M62 111H438M62 239H438'));
  plate('blindThread',hatch('M96 54H404V296H96V216H346L369.67 175L346 134H96Z')+path('M96 134V216M346 134V216M296 125V225')+thin('M96 125H296M96 225H296')+axis(250,175,172));
  plate('assemblyThread',hatch('M149 52H437V125H308V113H149Z M149 237H308V225H437V298H149Z')+path('M41 113H308V237H41ZM437 125V225')+thin('M41 125H308M41 225H308M308 113H437M308 237H437')+axis(236,175,215));
  plate('tolerance',box(105,118,290,160)+axis(250,198,99,90)+thin('M105 118V50M395 118V50')+dim(105,395,60,'Φ30 ±0.01'));
  plate('contact',hatch('M50 76H243V274H50Z')+hatch('M243 76H450V274H243Z',true));
  plate('weld',path('M52 123V190M78 123V190M153 123L185 190L217 123M272 123V190H339Z')+circle(425,157,33)+[65,185,305,425].map((x,i)=>text(x,241,'①②③④'[i])).join(''));
  // 下列为概念图和作图提示，不用作制造图。
  // 正交圆柱，水平圆柱半径 72，竖直支管半径 56，观察方向垂直于两轴所在平面。
  const branch=Array.from({length:113},(_,i)=>{
    const x=i-56;
    return (i?'L':'M')+(250+x)+' '+(212-Math.sqrt(72**2-56**2+x*x)).toFixed(3);
  }).join('');
  art.joint=path('M44 140H194V42H306V140H456V284H44Z')+path(branch,3,'none','',teal)+axis(250,212,219)+axis(250,161,133,90)+text(250,326,'正交圆柱 · 相贯线示意',18);
  art.book218=art.joint;
  art.fontSample=thin('M64 126H436M64 208H436')+text(245,208,'A  B  7',110)+text(95,175,'h');
  art.spec=text(250,184,'M14×Ph6P2−7H−L−LH',32);
  art.symbols=text(250,150,'R　 Φ　 SR　 SΦ',40)+text(250,230,'□　 C　 t　 (   )',40);
  art.coords=thin('M242 185V39M242 185H48M242 185L400 297')+text(238,25,'Z')+text(33,191,'X')+text(419,315,'Y')+text(261,179,'O');
  art.cadAxes=thin('M96 271H419M96 271V51')+arrow(419,271)+arrow(96,51,-90)+text(438,278,'X')+text(96,35,'Y')+text(78,296,'O')+guide('M203 201L339 129M203 201L159 118')+text(362,130,'X′')+text(154,104,'Y′')+text(203,227,'O′');
  art.polyline=path('M71 235V128H338A50 50 0 0 1 338 228H215',6)+path('M215 225H338V231L215 245Z',1,black);
  art.threePts=[ [119,193,'A'],[246,62,'B'],[366,237,'C'] ].map(([x,y,t])=>path('M'+(x-5)+' '+y+'h10',9)+text(x,y+32,t)).join('');
  art.mirror=path('M250 273H55V235H181V72H250')+axis(250,175,139,90)+guide('M250 273H445V235H319V72H250');
  art.extend=path('M75 256L282 138M388 42V289')+guide('M282 138L388 77.57');
  art.tangent=circle(144,185,90)+circle(367,185,49)+cross(144,185,105)+cross(367,185,62)+guide('M160.55 96.54L376.01 136.84');
  art.construction=art.threePts+guide('M119 193L246 62L366 237Z');
  art.linePoint=thin('M66 211L420 129')+text(426,124,'a');
  art.ratio=path('M75 239L425 99')+['A','C','B'].map((s,i)=>{let x=[75,215,425][i],y=269-(x-75)*.4;return text(x,y,s)+thin('M'+x+' '+(y-39)+'v18')}).join('');
  art.coneCases=path('M250 38L99 296H401Z')+axis(250,175,152,90);
  art.coneLevel=art.coneCases+guide('M129 210H369M142 265L382 109');
  art.smooth=path('M51 263H449V190H282A141 141 0 0 1 141 49H51Z')+guide('M282 167V218');
  art.stack=path('M53 267V216H145V93H355V216H447V267H292V239H208V267Z');
  art.symmetric=box(56,86,388,178)+axis(250,175,108,90)+[142,358].map(x=>circle(x,175,40)+cross(x,175,55)).join('');
  art.axon=thin('M250 187V45M250 187L93 277.64M250 187L407 277.64')+text(250,32,'Z')+text(78,298,'X')+text(422,298,'Y')+text(250,218,'O');
  art.oblique=thin('M259 177V45M259 177H78M259 177L370 288')+text(259,32,'Z')+text(59,185,'X')+text(391,308,'Y')+text(275,170,'O');
  art.incline=path('M58 282V221H104L326 57L354 95L178 221H442V282Z')+guide('M61 189L283 25');
  art.zoomCircles=path('M58 100H126V130H151V100H344V134H362V100H442V254H58Z')+circle(138,113,40,1.5)+circle(353,116,40,1.5);
  art.fits=thin('M44 177H456')+text(30,185,'0')+box(88,105,116,72)+box(287,143,116,76)+text(146,78,'孔')+text(345,117,'轴')+text(250,283,'公差带关系示例',18);
  art.fitLoose=thin('M44 177H456')+text(30,185,'0')+box(88,105,116,72)+box(287,177,116,76)+text(146,78,'孔')+text(345,154,'轴');
  art.fitTight=thin('M44 177H456')+text(30,185,'0')+box(88,177,116,72)+box(287,101,116,76)+text(146,154,'孔')+text(345,78,'轴');
  art.clearance=box(52,60,396,83)+box(52,159,396,132);
  art.partPair=path('M42 135H460V215H42Z')+axis(250,175,225)+hatch('M155 64H352V135H155Z M155 215H352V286H155Z');
  art.cylNet=box(35,133,103,84)+axis(86.5,175,56,90)+box(169,133,323.58,84)+text(87,257,'圆管',19)+text(330,257,'侧面展开',19);
  art.prismNet=path('M53 266V134L157 75H250L354 134H447V266Z')+thin('M157 75V266M250 75V266M354 134V266')+text(250,311,'侧面展开',18);
  art.pitch=Array.from({length:7},(_,i)=>path('M'+(54+i*56)+' 191l28 -53 28 53')).join('')+thin('M82 121V80M138 121V80')+dim(82,138,91,'P')+text(250,256,'轴向牙形示意',18);
})();
let diagramCounter=0;
function diagram(k){
  // 放大图与原图共存时，避免 SVG 纹理定义的 id 重复。
  const id='p'+(++diagramCounter)+'_';
  const patterns=['hatch','reverse'].map((name,i)=>'<pattern id="'+id+name+'" width="12" height="12" patternUnits="userSpaceOnUse"><path d="'+(i?'M0 0L12 12':'M0 12L12 0')+'" stroke="#19262e" stroke-width="1.5"/></pattern>').join('');
  const body=art[k].replaceAll('url(#','url(#'+id).replaceAll('<text ','<text stroke="none" fill="#182934" ');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 350" role="img" aria-label="题图"><defs>'+patterns+'</defs><g stroke="#132028" stroke-width="3" fill="none" stroke-linejoin="'+(plates.has(k)?'miter':'round')+'" text-anchor="middle" font-size="23">'+body+'</g></svg>';
}
