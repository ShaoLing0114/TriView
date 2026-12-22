'use strict';
const $=id=>document.getElementById(id),paths={
book:'M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21',
clock:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L16 14',
list:'M5 3H19V21H5ZM9 8H15M9 12H15M9 16H12',star:'M12 2 15 8.5 22 9.5 17 14.5 18 22 12 18 6 22 7 14.5 2 9.5 9 8.5Z',
grid:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
cube:'M12 2 22 7.5V17L12 22 2 17V7.5ZM2 7.5 12 13 22 7.5M12 13V22',
hint:'M9 18Q9 16 7 14A7 7 0 1 1 17 14Q15 16 15 18ZM10 22H14',
right:'M4 12H20M14 6 20 12 14 18',reset:'M3 4V10H9M3 10A9 9 0 1 1 5 18',
save:'M4 3H17L21 7V21H3V3ZM8 3V10H16V3M8 21V15H16V21',
  share:'M10 13A4 4 0 0 0 16 13L20 9A4 4 0 0 0 14 3L11 6M14 11A4 4 0 0 0 8 11L4 15A4 4 0 0 0 10 21L13 18',
  ai:'M12 2L14.4 8.8L21.5 11.5L14.4 14.2L12 21L9.6 14.2L2.5 11.5L9.6 8.8ZM19 2V6M17 4H21',
  lab:'M4 20V8L12 3 20 8V20M8 20V11H16V20M9 7H15M12 4.6V9.4'};
function ic(k){return '<i><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg></i>'}
const Q=[], cats=["教材全章","制图基础","AutoCAD","点线面","立体投影","组合体","轴测图","机件表达","标准件与常用件","零件图","装配图","展开与焊接","推导拓展","异形专练"];
const levels=['全部难度','中档题','拔高题'];
let level=0;
function profile(a){let d='M0 0';a.forEach((v,i)=>d+='V-'+v+'H'+(i+1));return d+'V0Z'}
function pic(a){return '<svg viewBox="0 0 152 100"><path transform="translate('+(76-a.length*11)+' 94) scale(22)" d="'+profile(a)+'" stroke="#24445c" fill="#edf5f7" stroke-width=".105" stroke-linejoin="round"/></svg>'}
let ang=.65,tilt=.53;
function model(a,depth=3){
let w=a.length,s=Math.sin(ang),c=Math.cos(ang),t=Math.sin(tilt),u=Math.cos(tilt),h=Math.max(...a),k=Math.min(385/(w*Math.abs(c)+depth*Math.abs(s)),260/((w*Math.abs(s)+depth*Math.abs(c))*t+h*u));
function p(x,y,z){x-=w/2;y-=depth/2;return [255+k*(x*c+y*s),161+k*((x*s-y*c)*t-(z-h/2)*u)]}
let g='',faces='';
function line(A,B){return '<path d="M'+A+'L'+B+'" stroke="#bbd5d9" stroke-width=".8"/>'}
for(let j=-1;j<=w+1;j++)g+=line(p(j,-1,0),p(j,depth+1,0));
for(let j=-1;j<=depth+1;j++)g+=line(p(-1,j,0),p(w+1,j,0));
function face(pts,col){faces+='<polygon points="'+pts.map(v=>p(...v)).join(' ')+'" fill="url(#'+col+')" stroke="#144e60" stroke-width="1.65" stroke-linejoin="round"/>'}
let runs=[];for(let i=0;i<w;i++){let j=i;while(a[i+1]===a[j])i++;runs.push([j,i+1,a[j]])}
if(s<0)runs.reverse();
for(let [l,r,z] of runs){
let x=s>=0?r:l,b=(s>=0?a[r]:a[l-1])||0;
face([[l,0,z],[r,0,z],[r,depth,z],[l,depth,z]],'top');
if(z>b)face([[x,0,b],[x,depth,b],[x,depth,z],[x,0,z]],'side')
}
let f=c>=0?0:depth,pts=[[0,f,0]];a.forEach((z,i)=>pts.push([i,f,z],[i+1,f,z]));pts.push([w,f,0]);face(pts,'front');
if(qnow().paint){for(let i=0;i<w;i++){for(let j=1;j<a[i];j++)faces+=line(p(i,0,j),p(i+1,0,j));if(i)faces+=line(p(i,0,0),p(i,0,Math.min(a[i],a[i-1])))}}
let A=p(w*.48,-1.22,0),B=p(w*.48,-.12,0);
return '<svg viewBox="0 0 510 365"><defs>'+[['top','#d6fbef','#86dfcf'],['front','#69caba','#35acaa'],['side','#30879a','#195471']].map(([id,x,y])=>'<linearGradient id="'+id+'" x2=".25" y2="1"><stop stop-color="'+x+'"/><stop offset="1" stop-color="'+y+'"/></linearGradient>').join('')+'<marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3 0 6Z" fill="#163f57"/></marker></defs>'+g+faces+(c>.15?'<path d="M'+A+'L'+B+'" stroke="#163f57" stroke-width="3" marker-end="url(#arrow)"/><text x="'+A[0]+'" y="'+Math.min(355,A[1]+23)+'" text-anchor="middle" font-size="16" font-weight="600" fill="#163f57">主视方向</text>':'')+'</svg>'}
