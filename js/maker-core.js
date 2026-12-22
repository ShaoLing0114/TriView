// TriView 6. Integer model space and three independent, first-angle silhouette masks.
const MakerCore=(()=>{
  const N=16, area=N*N, G=ThreeGeometry;
  const part=(type,x,y,z,w,d,h,axis='z',cut=false)=>({type,x,y,z,w,d,h,axis,cut});
  const box=(...v)=>part('box',...v), cyl=(...v)=>part('cylinder',...v);
  const examples={
    '阶梯积木':[box(3,4,0,10,8,2),box(3,4,2,6,8,3),box(3,4,5,3,4,3)],
    '柱锥塔':[box(3,3,0,10,10,2),cyl(5,5,2,6,6,6),part('cone',5,5,8,6,6,5)],
    '双柱支座':[box(1,4,0,14,8,2),cyl(2,6,2,4,4,5),cyl(10,6,2,4,4,7)],
    '法兰盘':[cyl(1,1,0,14,14,2),cyl(4,4,2,8,8,4),cyl(6,6,0,4,4,6,'z',true),
      ...[[2,7],[12,7],[7,2],[7,12]].map(([x,y])=>cyl(x,y,0,2,2,2,'z',true))],
    '阶梯轴':[cyl(1,4,4,4,8,8,'x'),cyl(5,5,5,6,6,6,'x'),cyl(11,6,6,4,4,4,'x')],
    '通孔座':[box(2,3,0,12,10,6),cyl(5,5,0,6,6,6,'z',true)],
    '交叉圆柱':[cyl(4,4,0,8,8,13),cyl(1,5,4,14,6,6,'x')],
    '棱锥顶':[box(4,4,0,8,8,5),part('pyramid',4,4,5,8,8,5)],
    '开槽支架':[box(2,4,0,12,8,10),part('box',5,4,3,6,8,7,'z',true)],
    '空白画板':[]
  };
  const fields=['x','y','z','w','d','h'];
  function valid(a){
    return Array.isArray(a)&&a.length<=64&&a.every(p=>p&&typeof p.cut==='boolean'&&
      G.variants.some(v=>v.type===p.type&&v.axis===p.axis)&&
      fields.every((k,i)=>Number.isInteger(p[k])&&p[k]>=(i<3?0:1)&&p[k]<=N&&
        (i>=3||p[k]+p[fields[i+3]]<=N)&&p[k]===G.fit({...p})[k]));
  }
  // Evaluate at cell centres in the local coordinates of the oriented primitive.
  function inside(p,x,y,z){
    let u=(x+.5-p.x)/p.w,v=(y+.5-p.y)/p.d,t=(z+.5-p.z)/p.h;
    if(u<0||u>1||v<0||v>1||t<0||t>1)return false;
    if(p.axis.endsWith('x'))[u,v,t]=[v,t,u];
    if(p.axis.endsWith('y'))[u,v,t]=[t,u,v];
    if(p.axis.startsWith('-'))t=1-t;
    const a=Math.abs(2*u-1),b=Math.abs(2*v-1),r=a*a+b*b;
    switch(p.type){
      case 'box':return true;
      case 'cylinder':return r<=1;
      case 'sphere':return r+(2*t-1)**2<=1;
      case 'cone':return r<=(1-t)**2;
      case 'frustum':return r<=(1-t*.5)**2;
      case 'pyramid':return Math.max(a,b)<=1-t;
      case 'triPrism':return a<=v;
      case 'triPyramid':return a<=v-2*t/3+1e-8&&v<=1-t/3+1e-8;
      case 'hex':return a+b/2<=1;
    }
  }
  const index=(x,y,z)=>x+N*y+area*z;
  const rays=(x,y,z)=>[(N-1-z)*N+x,area+(N-1-z)*N+N-1-y,2*area+(N-1-y)*N+x];
  function each(p,fn){
    for(let z=p.z;z<p.z+p.h;z++)for(let y=p.y;y<p.y+p.d;y++)for(let x=p.x;x<p.x+p.w;x++)
      if(inside(p,x,y,z))fn(x,y,z);
  }
  function volume(parts){
    const v=new Uint8Array(N*area);
    for(const cut of [false,true])for(const p of parts)if(p.cut===cut)each(p,(x,y,z)=>v[index(x,y,z)]=cut?0:1);
    return v;
  }
  function project(v){
    const out=new Uint8Array(3*area);
    for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++)
      if(v[index(x,y,z)])for(const k of rays(x,y,z))out[k]=1;
    return out;
  }
  const masks=parts=>project(volume(parts));
  const same=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
  function hull(input){
    const v=new Uint8Array(area*N);
    for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++)
      if(rays(x,y,z).every(k=>input[k]))v[index(x,y,z)]=1;
    return v;
  }
  // Maximal rectangular decompositions in different growth orders.
  function partition(source,order){
    const v=source.slice(),out=[];
    for(let i=0;i<v.length;i++)if(v[i]){
      const pos=[i%N,Math.floor(i/N)%N,Math.floor(i/area)], size=[1,1,1];
      for(const axis of order){
        while(pos[axis]+size[axis]<N){
          const start=pos.slice(),s=size.slice();
          start[axis]+=size[axis];s[axis]=1;
          let ok=true;
          each(box(...start,...s),(x,y,z)=>{if(!v[index(x,y,z)])ok=false;});
          if(!ok)break;
          size[axis]++;
        }
      }
      const p=box(...pos,...size);
      each(p,(x,y,z)=>v[index(x,y,z)]=0);
      out.push(p);
    }
    return out;
  }
  // Detect through bores by looking for enclosed blank islands in one projection.
  function bores(input){
    const holes=[];
    for(let j=0;j<3;j++){
      const visited=new Set(),base=j*area;
      for(let i=0;i<area;i++){
        if(input[base+i]||visited.has(i))continue;
        const todo=[i],xs=[],ys=[];
        while(todo.length){
          const k=todo.pop();
          if(visited.has(k)||input[base+k])continue;
          visited.add(k);const x=k%N,y=Math.floor(k/N);xs.push(x);ys.push(y);
          if(x)todo.push(k-1);if(x<N-1)todo.push(k+1);if(y)todo.push(k-N);if(y<N-1)todo.push(k+N);
        }
        const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x+1,h=Math.max(...ys)-y+1;
        if(!x||!y||x+w===N||y+h===N)continue;
        const args=[[x,0,N-y-h,w,N,h,'y'],[0,N-x-w,N-y-h,N,w,h,'x'],[x,N-y-h,0,w,h,N,'z']][j];
        const p=part(w===h&&xs.length<w*h?'cylinder':'box',...args,true);
        holes.push(p);
      }
    }
    return holes;
  }
  // Fit successive horizontal bands to coaxial or offset turned primitives.
  // Keep both round and prismatic hypotheses when the base hides the footprint.
  function turnedBands(source,roundFirst){
    const rows=[];
    for(let z=0;z<N;z++){
      let x=N,y=N,r=0,b=0;
      for(let j=0;j<N;j++)for(let i=0;i<N;i++)if(source[index(i,j,z)]){
        x=Math.min(x,i);y=Math.min(y,j);r=Math.max(i+1,r);b=Math.max(j+1,b);
      }
      rows.push(r?[x,y,r,b]:null);
    }
    const best=Array(N+1).fill(null);best[N]=[];
    for(let z=N-1;z>=0;z--){
      if(!rows[z]){best[z]=best[z+1];continue;}
      let x=N,y=N,r=0,b=0;
      for(let end=z;end<N&&rows[end];end++){
        const q=rows[end];x=Math.min(x,q[0]);y=Math.min(y,q[1]);r=Math.max(r,q[2]);b=Math.max(b,q[3]);
        if(!best[end+1])continue;
        const w=r-x,d=b-y;
        const types=roundFirst?['cone','cylinder','frustum','box','pyramid']:['box','cone','pyramid','frustum','cylinder'];
        for(const kind of types){
          if(!['box','pyramid'].includes(kind)&&w!==d)continue;
          const cap=kind==='cone'||kind==='pyramid';
          for(const height of cap?[end-z+1,end-z+2,end-z+3]:[end-z+1]){
            if(z+height>N||height>end-z+1&&rows[end+1])continue;
            const p=part(kind,x,y,z,w,d,height);
            let ok=true;
            const bounds=Array.from({length:height},()=>[N,N,0,0]);
            each(p,(a,b,c)=>{
              if(!source[index(a,b,c)])ok=false;
              const t=bounds[c-z];
              t[0]=Math.min(t[0],a);t[1]=Math.min(t[1],b);t[2]=Math.max(t[2],a+1);t[3]=Math.max(t[3],b+1);
            });
            if(!ok||bounds.some((t,i)=>rows[z+i]?!same(t,rows[z+i]):t[2]!==0))continue;
            if(!best[z]||best[z].length>1+best[end+1].length)best[z]=[p,...best[end+1]];
          }
        }
      }
    }
    return best[0];
  }
  function solve(input){
    if(!input.some(Boolean))return {error:'请先在三个视图中画出轮廓。'};
    const v=hull(input),actual=project(v);
    if(!same(input,actual))return {error:'三个方向无法对齐。红格没有对应的空间位置，请补齐另外两面或擦除红格。',bad:input.map((a,i)=>a!==actual[i]?1:0)};
    const results=[],seen=new Set();
    function offer(parts,method){
      if(!valid(parts)||!same(input,masks(parts)))return;
      if(parts.some((p,i)=>!p.cut&&parts.some((q,j)=>i!==j&&!q.cut&&q.type==='box'&&
        p.x>=q.x&&p.y>=q.y&&p.z>=q.z&&p.x+p.w<=q.x+q.w&&p.y+p.d<=q.y+q.d&&p.z+p.h<=q.z+q.h)))return;
      const id=parts.map(p=>[p.type,p.axis,p.cut,...fields.map(k=>p[k])].join('/')).sort().join('|');
      if(!seen.has(id)){seen.add(id);results.push({parts,method});}
    }
    for(const [name,parts] of Object.entries(examples))offer(parts,'库匹配 · '+name);
    const holes=bores(input),filled=v.slice();
    for(const p of holes)each(p,(x,y,z)=>{
      if(rays(x,y,z).filter(k=>input[k]).length>=2)filled[index(x,y,z)]=1;
    });
    for(const source of holes.length?[filled,v]:[v]){
      const cuts=source===v?[]:holes;
      for(const round of [true,false]){
        const bands=turnedBands(source,round);
        if(bands){
          offer(bands.concat(cuts),'分层拟合');
          const lathed=bands.map((p,i)=>i&&p.type==='box'&&p.w===p.d?{...p,type:'cylinder'}:p);
          offer(lathed.concat(cuts),'柱锥拟合');
        }
      }
      const blocks=partition(source,[0,1,2]);
      const rounded=blocks.map(p=>p.w===p.d&&p.w>=3?{...p,type:'cylinder'}:p);
      offer(rounded.concat(cuts),'圆柱拟合');
      // Generate spans of adjacent slices. Match projected primitives against
      // all three masks; allow a cone's rasterized tip to stop short of its apex.
      const pool=[],keys=new Set();
      for(const axis of [2,0,1]){
        const u=(axis+1)%3,b=(axis+2)%3;
        const slices=Array.from({length:N},()=>[]);
        for(let i=0;i<source.length;i++)if(source[i]){
          const xyz=[i%N,Math.floor(i/N)%N,Math.floor(i/area)];
          slices[xyz[axis]].push(xyz);
        }
        for(let lo=0;lo<N;lo++){
          if(!slices[lo].length)continue;
          const min=[N,N,N],max=[0,0,0];
          for(let hi=lo;hi<N&&slices[hi].length;hi++){
            for(const c of slices[hi])for(const j of [u,b]){min[j]=Math.min(min[j],c[j]);max[j]=Math.max(max[j],c[j]+1);}
            min[axis]=lo;max[axis]=hi+1;
            const size=max.map((a,i)=>a-min[i]);
            const kind=['box','cylinder','cone','pyramid','frustum','hex','triPrism','triPyramid','sphere'];
            for(const type of kind){
              if(type==='sphere'&&(size[0]!==size[1]||size[0]!==size[2]))continue;
              if(['cylinder','cone','frustum'].includes(type)&&size[u]!==size[b])continue;
              const ax='xyz'[axis];
              for(const dir of ['cone','pyramid','triPyramid','frustum'].includes(type)?[ax,'-'+ax]:[ax]){
                const p=part(type,...min,...size,['box','sphere'].includes(type)?'z':dir);
                const id=[type,p.axis,...min,...size].join();
                if(keys.has(id))continue;keys.add(id);
                let ok=true;const bits=new Set();
                each(p,(x,y,z)=>{
                  if(!source[index(x,y,z)])ok=false;
                  if(ok&&v[index(x,y,z)])for(const k of rays(x,y,z))bits.add(k);
                });
                if(ok&&bits.size)pool.push({p,bits:[...bits]});
              }
            }
          }
        }
      }
      pool.sort((a,b)=>b.bits.length-a.bits.length);
      const byRay=Array.from({length:input.length},()=>[]);
      for(const q of pool)for(const k of q.bits)byRay[k].push(q);
      const need=[];input.forEach((n,i)=>{if(n)need.push(i);});
      need.sort((a,b)=>byRay[a].length-byRay[b].length);
      let budget=420;
      function cover(todo,parts){
        if(--budget<0||results.length>=8)return;
        if(!todo.length){offer(parts.concat(cuts),'轮廓分件');return;}
        if(parts.length>=7)return;
        const uncovered=new Set(todo);
        const ranked=byRay[todo[0]].map(q=>({q,score:q.bits.reduce((n,k)=>n+uncovered.has(k),0)}))
          .sort((a,b)=>b.score-a.score);
        for(const {q} of ranked.slice(0,8)){
          if(budget<0||results.length>=8)break;
          const bits=new Set(q.bits);
          cover(todo.filter(k=>!bits.has(k)),parts.concat(q.p));
        }
      }
      cover(need,[]);
      for(const order of [[0,1,2],[2,1,0],[1,2,0]])offer(partition(source,order).concat(cuts),'网格分件');
    }
    // A second valid shape can contain less material than the full visual hull.
    const sparse=v.slice(),counts=new Uint16Array(input.length);
    const rr=i=>rays(i%N,Math.floor(i/N)%N,Math.floor(i/area));
    sparse.forEach((a,i)=>{if(a)for(const k of rr(i))counts[k]++;});
    sparse.forEach((a,i)=>{if(a&&rr(i).every(k=>counts[k]>1)){sparse[i]=0;for(const k of rr(i))counts[k]--;}});
    offer(partition(sparse,[0,1,2]),'稀疏解');
    return {results:results.sort((a,b)=>a.parts.length-b.parts.length),hull:v};
  }
  return {N,examples,part,fields,valid,inside,volume,project,masks,solve,partition,hull,same};
})();
