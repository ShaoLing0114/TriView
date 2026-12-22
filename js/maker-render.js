// Convex mesh depth intervals, evaluated in screen space for every view.
function makerRaster(canvas,parts,project,scale,active,options={}){
  const {dot,cross,sub,norm}=LabNets.vec;
  const W=canvas.width,H=canvas.height,L=W*H,ctx=canvas.getContext('2d');
  const normals=[],ids=new Int16Array(L).fill(-1),owners=new Int16Array(L).fill(-1);
  const face=new Int32Array(L),depth=new Float32Array(L).fill(-Infinity);
  const hidden=new Uint8Array(L),cuts=[],line=options.line;
  const palette=[[35,168,151],[255,164,64],[70,121,205],[155,110,202],[226,96,87]];
  const near=new Float32Array(L),far=new Float32Array(L),front=new Int32Array(L),back=new Int32Array(L);
  const step=line?2:1;
  function layer(p,id){
    const {vertices,faces}=ThreeGeometry.mesh(p);
    near.fill(-Infinity);far.fill(Infinity);
    const pts=vertices.map(v=>{
      const [u,vv,z]=project(v);
      return [W/2+scale*u,H/2+scale*vv,z*scale];
    });
    const xmin=Math.max(0,Math.floor(Math.min(...pts.map(v=>v[0])))),xmax=Math.min(W-1,Math.ceil(Math.max(...pts.map(v=>v[0]))));
    const ymin=Math.max(0,Math.floor(Math.min(...pts.map(v=>v[1])))),ymax=Math.min(H-1,Math.ceil(Math.max(...pts.map(v=>v[1]))));
    for (const f of faces) {
      const a=pts[f[0]], b=pts[f[1]], c=pts[f[2]];
      const N=norm(cross(sub(b,a),sub(c,a)));
      if (Math.abs(N[2])<1e-7) continue;
      if (N[2]<0) for(let i=0;i<3;i++) N[i]*=-1;
      const fn=normals.push(N)-1;
      for(let j=2;j<f.length;j++){
        const q=pts[f[j-1]],r=pts[f[j]];
        const ux=q[0]-a[0],uy=q[1]-a[1],vx=r[0]-a[0],vy=r[1]-a[1],det=ux*vy-uy*vx;
        if(Math.abs(det)<1e-7)continue;
        const x0=Math.max(0,Math.ceil(Math.min(a[0],q[0],r[0]))),x1=Math.min(W-1,Math.floor(Math.max(a[0],q[0],r[0])));
        const y0=Math.max(0,Math.ceil(Math.min(a[1],q[1],r[1]))),y1=Math.min(H-1,Math.floor(Math.max(a[1],q[1],r[1])));
        for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
          const u=((x-a[0])*vy-(y-a[1])*vx)/det,v=((y-a[1])*ux-(x-a[0])*uy)/det;
          if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
          const z=a[2]+u*(q[2]-a[2])+v*(r[2]-a[2]), k=y*W+x;
          if(z>near[k]){near[k]=z;front[k]=fn;}
          if(z<far[k]){far[k]=z;back[k]=fn;}
        }
      }
    }
    if(p.cut)cuts.push({id,near:near.slice(),far:far.slice(),back:back.slice()});
    for(let y=ymin;y<=ymax;y++)for(let k=y*W+xmin;k<=y*W+xmax;k++){
      if(near[k]-far[k]<.001)continue;
      if(line&&options.hidden){
        for(const l of [k-step,k+step,k-W*step,k+W*step]){
          if(l<0||l>=L||near[l]===-Infinity||dot(normals[front[l]],normals[front[k]])<.93||dot(normals[back[l]],normals[back[k]])<.93){
            hidden[k]=1;break;
          }
        }
      }
      if(p.cut)continue;
      let z=near[k],fn=front[k],surface=id;
      // Walk through the union of all cutters containing the leading endpoint.
      for(let pass=0;pass<cuts.length;pass++){
        const initial=z;
        for(const c of cuts)if(c.near[k]>=z-.0001&&c.far[k]<z-.0001){
          z=c.far[k];fn=c.back[k];surface=c.id;
        }
        if(initial===z)break;
      }
      if(z<=far[k]+.0001||z<=depth[k])continue;
      ids[k]=surface;owners[k]=id;face[k]=fn;depth[k]=z;
    }
  }
  parts.forEach((p,i)=>{if(p.cut)layer(p,i);});
  parts.forEach((p,i)=>{if(!p.cut)layer(p,i);});
  const pixels=ctx.createImageData(W,H),light=norm([-.44,-.62,1]);
  const inks=normals.map(n=>.72+.4*dot(n,light));
  for(let k=0;k<L;k++){
    const id=ids[k];if(id<0)continue;
    const chosen=active===id||active===owners[k];
    const ink=inks[face[k]]*(parts[id].cut?.65:1);
    const color=line?(chosen?[218,243,237]:[248,251,253]):palette[owners[k]%palette.length];
    let edge=false,joint=false;
    for(const l of [k-step,k+step,k-W*step,k+W*step]){
      if(ids[l]==null||ids[l]<0){edge=true;continue;}
      const cos=dot(normals[face[l]],normals[face[k]]);
      const gap=Math.abs(depth[k]-depth[l]);
      if(ids[l]!==id){
        const contact=gap<step*3.5&&cos<.995;
        if(contact)joint=true;
        if(contact||gap>=step*3.5||(!options.merge&&cos>.995))edge=true;
      }else if(cos<.94||gap>step*8)edge=true;
    }
    const dash=line&&hidden[k]&&(k%W+Math.floor(k/W)*2)%17<9;
    const rgb=edge?(joint&&options.joints?[238,87,35]:chosen?[5,87,85]:[27,52,73]):dash?[88,108,139]:color;
    const a=edge||line?1:ink;
    const i=4*k;
    pixels.data[i]=rgb[0]*a;pixels.data[i+1]=rgb[1]*a;pixels.data[i+2]=rgb[2]*a;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  canvas.pick=ids;canvas.xyzDepth=depth;canvas.normalAt=k=>normals[face[k]];
  return {ids,depth};
}
