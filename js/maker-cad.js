// Sample the closed CAD triangle meshes by vertical rays. Each model fits
// in a 16-cell cube, maintaining aspect ratio and resting on the base plane.
const MakerCAD=(()=>{
  const cache=[];
  function sample(g){
    const N=MakerCore.N,lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
    g.p.forEach((v,i)=>{const k=i%3;lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);});
    const span=hi.map((v,k)=>v-lo[k]),scale=N/Math.max(...span);
    const verts=g.p.map((v,i)=>(v-lo[i%3])*scale+(i%3===2?0:(N-span[i%3]*scale)/2));
    const rays=Array.from({length:N*N},()=>[]);
    for(let i=0;i<g.t.length;i+=3){
      const a=g.t[i]*3,b=g.t[i+1]*3,c=g.t[i+2]*3;
      const x=verts[a],y=verts[a+1],ux=verts[b]-x,uy=verts[b+1]-y,vx=verts[c]-x,vy=verts[c+1]-y;
      const det=ux*vy-uy*vx;if(Math.abs(det)<1e-9)continue;
      const left=Math.max(0,Math.floor(x+Math.min(0,ux,vx))),right=Math.min(N-1,Math.floor(x+Math.max(0,ux,vx)));
      const top=Math.max(0,Math.floor(y+Math.min(0,uy,vy))),bottom=Math.min(N-1,Math.floor(y+Math.max(0,uy,vy)));
      for(let j=top;j<=bottom;j++)for(let k=left;k<=right;k++){
        const dx=k+.500013-x,dy=j+.500031-y,u=(dx*vy-dy*vx)/det,v=(dy*ux-dx*uy)/det;
        if(u>=0&&v>=0&&u+v<=1)rays[k+N*j].push(verts[a+2]*(1-u-v)+verts[b+2]*u+verts[c+2]*v);
      }
    }
    const cells=new Uint8Array(N**3);
    rays.forEach((r,k)=>{
      r.sort((a,b)=>a-b);
      const hits=r.filter((z,i)=>!i||z-r[i-1]>1e-6);
      for(let i=1;i<hits.length;i+=2)for(let z=0;z<N;z++)
        if(z+.5>=hits[i-1]&&z+.5<hits[i])cells[k+z*N*N]=1;
    });
    return {cells,mask:MakerCore.project(cells)};
  }
  function get(i){return cache[i]??=sample(objects[i]);}
  function identify(mask){
    const hits=[];
    objects.forEach((_,i)=>{if(MakerCore.same(get(i).mask,mask))hits.push(i);});
    return hits;
  }
  return {get,identify};
})();
