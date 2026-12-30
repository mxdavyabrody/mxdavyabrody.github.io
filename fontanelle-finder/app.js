{
const T3=window.THREE, $=i=>document.getElementById(i), V=(x,y,z)=>new T3.Vector3(x,y,z), rad=Math.PI/180;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const stage=$('stage');
if(!T3||!window.SHAPES) $('wait').textContent='The 3D parts didn’t load. Check your connection and reload the page.';
else try{ start() }catch(e){ $('wait').hidden=false; $('wait').textContent='This browser can’t draw the 3D model. Try an up-to-date Chrome, Safari or Firefox.'; console.error(e) }

function start(){
/* ---------- scene ---------- */
const gl=new T3.WebGLRenderer({antialias:true,alpha:true});
gl.setPixelRatio(Math.min(devicePixelRatio,2)); const cv=gl.domElement; stage.prepend(cv);
cv.setAttribute('role','img'); cv.setAttribute('aria-label','3D model of a baby’s skull in the pelvis');
const scene=new T3.Scene(), cam=new T3.PerspectiveCamera(32,1,1,1500);
scene.add(new T3.HemisphereLight('#fff6e8','#4a7f86',1.5));
const key=new T3.DirectionalLight('#fff1dc',2.3), rim=new T3.DirectionalLight('#9fe3ef',1.1);
scene.add(cam,key,key.target); cam.add(key); key.position.set(-30,45,20); cam.add(rim); rim.position.set(50,-20,-30); cam.add(key.target,rim.target); key.target.position.set(0,0,-60); rim.target.position.set(0,0,-60);

const C=V(0,3.5,-8), world=new T3.Group(), P=new T3.Group();       // world turns with gravity, P holds pelvis coordinates
world.position.copy(C); P.position.copy(C).negate(); world.add(P); scene.add(world);

const b64=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
function geo(k){const d=SHAPES[k],q=b64(d.v,Uint16Array),f=new Float32Array(q.length);
  for(let i=0;i<q.length;i++)f[i]=(d.o[i%3]+q[i]/65535*d.s)*(i%3==0&&/^(hip|sac|coc)/.test(k)?.92:1); // pelvis drawn 8% narrower, to typical textbook width
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(f,3));g.setIndex(new T3.BufferAttribute(b64(d.i,Uint16Array),1));g.computeVertexNormals();return g}

/* ---------- glass only where it's needed ----------
   Small depth pictures of the skull, the baby and the pelvis are drawn first. Each bone or body pixel looks at them:
   if a moving part lies behind it, it turns to glass there, and stays solid everywhere else. */
const mU={mS:{value:null},mB:{value:null},mP:{value:null},mR:{value:new T3.Vector2(1,1)},mOn:{value:1},mK:{value:8},uG:{value:0},uO:{value:1}};
const GL=`uniform sampler2D mS,mB,mP;uniform vec2 mR;uniform float mOn,mK,uG,uO;
float mD(sampler2D t,vec2 u){float d=dot(texture2D(t,u),(255./256.)/vec4(16777216.,65536.,256.,1.)),q=1.-gl_FragCoord.z;return d<.9995&&d>gl_FragCoord.z+.5*q*q?1.:0.;}
float mC(sampler2D t){vec2 u=gl_FragCoord.xy/mR,k=mK/mR,h=k*.7;return (mD(t,u)*2.+mD(t,u+vec2(k.x,0.))+mD(t,u-vec2(k.x,0.))+mD(t,u+vec2(0.,k.y))+mD(t,u-vec2(0.,k.y))+mD(t,u+h)+mD(t,u-h)+mD(t,u+vec2(h.x,-h.y))+mD(t,u+vec2(-h.x,h.y)))/10.;}
`;
const COVER={bone:'float cv=mOn*max(mC(mS),mC(mB)*.85);float al=1.-max(.76*cv,.5*uG);cv=max(cv,uG);',baby:'float cv=mOn*max(mC(mS),mC(mP)*.62);float al=(1.-.74*cv)*uO;if(uO<.99)cv=1.;'};
function pass(m,kind,which){ // which: solid part, depth only, glass part
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,mU);s.fragmentShader=GL+s.fragmentShader.replace('void main() {','void main() {\n'+COVER[kind]+(which=='solid'?'if(cv>0.)discard;':'if(cv<=0.)discard;')).replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+(which=='glass'?'gl_FragColor.a=al;':''))};
  m.customProgramCacheKey=()=>kind+which;return m}
function reveal(geo,opt,kind,layer,order){const M=()=>new T3.MeshStandardMaterial(opt),o=new T3.Mesh(geo,pass(M(),kind,'solid'));o.layers.enable(layer);
  const v=new T3.Mesh(geo,pass(new T3.MeshBasicMaterial({colorWrite:false,transparent:true}),kind,'depth')),g=new T3.Mesh(geo,pass(Object.assign(M(),{transparent:true,depthWrite:false}),kind,'glass'));
  v.renderOrder=order;g.renderOrder=order+.5;v.raycast=g.raycast=()=>{};o.add(v,g);return o}
const depthM=new T3.MeshDepthMaterial({depthPacking:T3.RGBADepthPacking,side:T3.DoubleSide}),RT=[1,2,3].map(()=>new T3.WebGLRenderTarget(4,4,{minFilter:T3.NearestFilter,magFilter:T3.NearestFilter}));
[mU.mS.value,mU.mB.value,mU.mP.value]=RT.map(t=>t.texture);
function masks(){scene.overrideMaterial=depthM;gl.setClearColor('#ffffff',1);
  RT.forEach((t,i)=>{cam.layers.set(i+1);gl.setRenderTarget(t);gl.clear();if(i!=1||S.body>.5)gl.render(scene,cam)});
  gl.setRenderTarget(null);cam.layers.set(0);scene.overrideMaterial=null;gl.setClearColor('#000000',0)}

/* ---------- pelvis ---------- */
const BONE={color:'#ecdcbd',roughness:.72,side:T3.DoubleSide},SACR={...BONE,color:'#e2cda6'},hip={};
for(const s of ['L','R']){hip[s]=reveal(geo('hip'+s),BONE,'bone',3,3);P.add(hip[s])}
const sac=new T3.Group(); sac.add(reveal(geo('sacrum'),SACR,'bone',3,3),reveal(geo('coccyx'),SACR,'bone',3,3)); P.add(sac);
const joint=reveal(new T3.SphereGeometry(1,24,16),{color:'#a9c9c4',roughness:.5},'bone',3,3); // pubic symphysis
joint.scale.set(.75,1.7,.85); joint.position.set(.02,-.75,-2.6); joint.rotation.x=.45; P.add(joint);
const ax={L:V(4,9.5,-11).normalize(),R:V(-4,9.5,-11).normalize()};
function openPelvis(o){ // tiny outward swing of each side, sacrum tips back
  for(const s of ['L','R']){const q=new T3.Quaternion().setFromAxisAngle(ax[s],(s=='L'?1:-1)*o*3.2*rad),p=V(0,-.5,-3);hip[s].quaternion.copy(q);hip[s].position.copy(p).sub(p.clone().applyQuaternion(q))}
  const q=new T3.Quaternion().setFromAxisAngle(V(1,0,0),o*3*rad),p=V(0,10,-13);sac.quaternion.copy(q);sac.position.copy(p).sub(p.clone().applyQuaternion(q))}

/* ---------- skull with painted sutures and fontanelles ---------- */
const COL={a:'#ff7655',p:'#2196d8'};
function skullMesh(){
  const g=geo('skull').toNonIndexed(),pos=g.attributes.position,uv=new Float32Array(pos.count*2);
  const src=geo('skull'),n=src.attributes.normal,ix=src.index,nn=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){const j=ix.getX(i);nn[i*3]=n.getX(j);nn[i*3+1]=n.getY(j);nn[i*3+2]=n.getZ(j);
    const l=Math.hypot(pos.getX(i),pos.getY(i),pos.getZ(i));uv[i*2]=Math.atan2(pos.getZ(i),pos.getY(i))/(2*Math.PI)+.5;uv[i*2+1]=Math.asin(clamp(pos.getX(i)/l,-1,1))/Math.PI+.5}
  for(let i=0;i<pos.count;i+=3){const a=[0,1,2].map(k=>uv[(i+k)*2]);if(Math.max(...a)-Math.min(...a)>.5)for(let k=0;k<3;k++)if(a[k]<.5)uv[(i+k)*2]+=1}
  g.setAttribute('normal',new T3.BufferAttribute(nn,3));g.setAttribute('uv',new T3.BufferAttribute(uv,2));
  const W=2048,H=1024,mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c.getContext('2d')},c=mk(),b=mk();
  c.fillStyle='#f6ead2';c.fillRect(0,0,W,H);b.fillStyle='#bbb';b.fillRect(0,0,W,H);
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const uvOf=d=>{const l=d.length();return[(Math.atan2(d.z,d.y)/(2*Math.PI)+.5)*W,(.5-Math.asin(d.x/l)/Math.PI)*H,Math.max(.12,Math.sqrt(1-(d.x/l)**2))]};
  for(let i=0;i<5200;i++){const d=V(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),[x,y,k]=uvOf(d);c.fillStyle=rnd()>.5?'#e2cda00e':'#ffffff12';c.beginPath();c.ellipse(x,y,(8+rnd()*22)/k,8+rnd()*22,0,0,7);c.fill()}
  const dot=(x,d,r,f)=>{const[u,v,k]=uvOf(d);x.fillStyle=f;x.beginPath();x.ellipse(u,v,r/k,r,0,0,7);x.fill()};
  const at=(phi,lat)=>V(Math.sin(lat*rad),Math.cos(lat*rad)*Math.cos(phi*rad),Math.cos(lat*rad)*Math.sin(phi*rad));
  const AF=at(20,0),PF=at(-62,0);
  const line=(pts,w,col,wob=.012)=>{for(let s=0;s<pts.length-1;s++){const A=pts[s],B=pts[s+1],side=A.clone().cross(B).normalize(),N=Math.ceil(A.angleTo(B)*330);
    for(let i=0;i<=N;i++){const t=i/N,d=A.clone().lerp(B,t).normalize().addScaledVector(side,wob*(.6*Math.sin((s+t)*61)+.5*Math.sin((s+t)*23+1)+.4*Math.sin((s+t)*113))*Math.min(1,Math.min(t+ (s?1:0),1-t+(s<pts.length-2?1:0))*8));dot(c,d,w,col);dot(b,d,w*1.25,'#555')}}};
  const lines=[[[AF,PF],6],[[AF,at(58,0),at(93,0)],4.5]];
  for(const s of [1,-1]){const pt=V(s*4.1,.35,2.5).normalize(),as=V(s*3.75,-1.5,-3.0).normalize();
    lines.push([[AF,V(s*2.6,4.2,2.5).normalize(),pt],5.5],[[PF,V(s*2.1,1.1,-5).normalize(),as],5.5],[[pt,V(s*4.7,.75,.2).normalize(),V(s*4.6,.2,-1.7).normalize(),as],4.5]);
    lines.push([[pt,pt.clone().lerp(V(s*4.2,-.6,2.2).normalize(),.6).normalize()],9],[[as,as.clone().lerp(V(s*3.6,-2.2,-2.5).normalize(),.5).normalize()],8])}
  for(const [p,w] of lines) line(p,w*.8+2.5,'#d3d0c2'); for(const [p,w] of lines) line(p,w*.62,'#536878');
  const poly=(o,pts,f,ed)=>{ // shape given in cm on a flat patch at direction o: u = mother-less right, v = toward the face
    const right=V(1,0,0),fw=right.clone().cross(o).normalize();const P2=pts.map(([u,v])=>o.clone().multiplyScalar(5.2).addScaledVector(right,u).addScaledVector(fw,v));
    const dense=[];P2.forEach((q,i)=>{const r=P2[(i+1)%P2.length];for(let k=0;k<10;k++)dense.push(uvOf(q.clone().lerp(r,k/10)))});
    for(const [x,fill,st] of [[c,f,ed],[b,'#4a4a4a','#8a8a8a']]){x.beginPath();dense.forEach(([u,v],i)=>i?x.lineTo(u,v):x.moveTo(u,v));x.closePath();x.fillStyle=fill;x.strokeStyle=st;x.lineWidth=9;x.lineJoin='round';x.stroke();x.fill()}};
  const f=AF.clone().cross(V(0,0,0)); // front fontanelle: long diamond; back fontanelle: small triangle
  const dirV=V(1,0,0).cross(AF).dot(V(0,0,1))>0?1:-1, sg=a=>a.map(([u,v])=>[u,v*dirV]);
  poly(AF,sg([[0,1.95],[.55,.75],[1.4,0],[.5,-.6],[0,-1.35],[-.5,-.6],[-1.4,0],[-.55,.75]]),COL.a,'#536878');
  poly(PF,sg([[0,.75],[.35,.1],[.8,-.55],[0,-.35],[-.8,-.55],[-.35,.1]]),COL.p,'#536878');
  const tex=new T3.CanvasTexture(c.canvas),bt=new T3.CanvasTexture(b.canvas);tex.colorSpace=T3.SRGBColorSpace;
  for(const t of [tex,bt]){t.wrapS=T3.RepeatWrapping;t.anisotropy=8}
  const m=new T3.Mesh(g,new T3.MeshStandardMaterial({map:tex,bumpMap:bt,bumpScale:2.2,roughness:.62}));
  m.userData={AF:AF.multiplyScalar(5.3),PF:PF.multiplyScalar(5.5)};return m}
const skull=skullMesh(), headG=new T3.Group(); skull.scale.setScalar(.973);skull.layers.enable(1); headG.add(skull); P.add(headG);

/* ---------- see-through bodies ---------- */
function ghost(color,base,edge,shade=0){return new T3.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new T3.Color(color)},o:{value:1},b:{value:base},e:{value:edge},s:{value:shade}},
  vertexShader:'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}',
  fragmentShader:'uniform vec3 c;uniform float o,b,e,s;varying vec3 n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(mix(c,vec3(.36,.13,.07),f*.7*(1.-s))*mix(1.,.5+.6*max(0.,dot(normalize(n),normalize(vec3(-.45,.65,.6)))),s),o*(b+e*pow(f,2.2)));\n#include <colorspace_fragment>\n}'})}
const baby=reveal(geo('baby'),{color:'#fbe6d3',roughness:.7},'baby',2,1); P.add(baby); // as solid as the skull, glass only over the skeletons
const womb=new T3.Mesh(new T3.SphereGeometry(1,40,28),ghost('#d9486a',.05,.6));womb.scale.set(10.8,15.5,11.2);womb.renderOrder=6;P.add(womb);

/* The mother: one figure with joints, moved by the pose table in shapes.js */
const RG=RIG,momG=geo('mom'),rest=Float32Array.from(momG.attributes.position.array),NV=rest.length/3,bi=b64(RG.bi,Uint8Array),bw=b64(RG.bw,Uint8Array);
const mom=new T3.Mesh(momG,ghost('#d9714f',.2,.8));mom.renderOrder=7;mom.frustumCulled=false;P.add(mom);
const SEG=['th','sh','ft','ua','fa','ha'],LEN={th:39,sh:37.5,ft:13.5,ua:31,fa:23,ha:7},vec=a=>V(...a);
const PO={};for(const k in RG.poses){const s=RG.poses[k],o={phi:s.phi,d:{hd:vec(s.hd)}};for(const x of['L','R'])for(const n of SEG)o.d[n+x]=vec(s[n+x]);PO[k]=o}
const mirror=o=>{const m={phi:o.phi,d:{}};for(const k in o.d){const q=k=='hd'?k:k.slice(0,2)+(k[2]=='L'?'R':'L');m.d[q]=o.d[k].clone();m.d[q].x*=-1}return m};
for(const k of['slrA','slrB','slr'])PO[k+'2']=mirror(PO[k]);
const rot=(x,d)=>new T3.Quaternion().setFromAxisAngle(x,d*rad),rx=V(1,0,0),rz=V(0,0,1);
for(const k in PO)PO[k].q=/^slr/.test(k)?rot(rz,k.endsWith('2')?90:-90):rot(rx,PO[k].phi);
const joints=d=>{const j={};for(const x of['L','R'])for(const[a,b,c]of[['th','sh','ft'],['ua','fa','ha']]){const p=vec(RG.root[a+x]);for(const n of[a,b,c]){j[n+x]=p.clone();p.addScaledVector(d[n+x],LEN[n])}}return j};
const BEDY=-34; // top of the mattress when she kneels, measured from the pelvis
for(const k in PO)PO[k].off=V(0,0,0);
for(const k of['kneel','hk','reach','fli']){const n=joints(PO[k].d).shL.sub(C).applyQuaternion(PO[k].q);PO[k].off.set(0,BEDY+5.6-n.y,-n.z)} // knees stay put
PO.sit.off.set(0,-6,0);
const slerpV=(a,b,t)=>{const w=Math.acos(clamp(a.dot(b),-1,1));if(w<1e-3)return b.clone();return a.clone().multiplyScalar(Math.sin((1-t)*w)/Math.sin(w)).addScaledVector(b,Math.sin(t*w)/Math.sin(w))};
const blend=(a,b,t)=>{const o={d:{},q:a.q.clone().slerp(b.q,t),off:a.off.clone().lerp(b.off,t)};for(const k in a.d)o.d[k]=slerpV(a.d[k],b.d[k],t);return o};
const j0=joints(PO.rest.d),BN=['trunk','hd'];for(const x of['L','R'])for(const n of SEG)BN.push(n+x);
j0.hd=vec(RG.neck);
const jig=(x,y,z,t)=>{const w=Math.exp(-(((Math.abs(x)-8)/9)**2+((y+1)/13)**2+((z+17)/9)**2));return[1.9*w*Math.sin(t*20-y*.12),1.1*w*Math.sin(t*20+1.3+Math.abs(x)*.15)]};
let now=PO.stand;
function shapeMom(){const j1=joints(now.d);j1.hd=j0.hd;const M=new Float32Array(BN.length*12);
  BN.forEach((n,i)=>{const m=new T3.Matrix4();if(i){m.makeRotationFromQuaternion(new T3.Quaternion().setFromUnitVectors(PO.rest.d[n],now.d[n]));m.setPosition(j1[n].clone().sub(j0[n].clone().applyMatrix4(m)))}
    const e=m.elements;M.set([e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14]],i*12)});
  const o=momG.attributes.position.array;
  for(let v=0;v<NV;v++){const x=rest[v*3],y=rest[v*3+1],z=rest[v*3+2];let X=0,Y=0,Z=0;
    for(let k=0;k<4;k++){const w=bw[v*4+k]/255;if(!w)continue;const m=bi[v*4+k]*12;X+=w*(M[m]*x+M[m+1]*y+M[m+2]*z+M[m+3]);Y+=w*(M[m+4]*x+M[m+5]*y+M[m+6]*z+M[m+7]);Z+=w*(M[m+8]*x+M[m+9]*y+M[m+10]*z+M[m+11])}
    if(S.jig>0){const[a,b]=jig(X,Y,Z,clock);X+=a*S.jig;Y+=b*S.jig}
    if(S.breath&&z>-8){const b=Math.sin(clock*1.57)*.022*Math.exp(-(((y-22)/20)**2))*Math.min(1,(z+8)/12);X*=1+b;Z+=b*30}
    o[v*3]=X;o[v*3+1]=Y;o[v*3+2]=Z}
  momG.attributes.position.needsUpdate=true;momG.computeVertexNormals()}

/* The room: stays still while she moves */
const mats={};const thing=(set,w,h,l,x,y,z,c,op=1)=>{const m=new T3.Mesh(new T3.BoxGeometry(w,h,l),new T3.MeshStandardMaterial({color:c,roughness:.92,transparent:true}));m.position.set(x,y,z).add(C);m.userData.op=op;(mats[set]=mats[set]||[]).push(m);scene.add(m);return m};
thing('floor',64,1,46,0,-85.5,2,'#d9e6cf',.8);
thing('bed',94,15,92,0,BEDY-7.5,-36,'#f3ecd6');thing('bed',98,9,96,0,BEDY-20,-36,'#7d93a1');            // mattress and frame
const foot=[thing('bed',94,15,62,0,BEDY-7.5,42,'#f3ecd6'),thing('bed',98,9,64,0,BEDY-20,42,'#7d93a1')],DROP=28.5;
thing('side',184,15,64,0,-22.5,-19,'#f3ecd6');thing('side',188,9,68,0,-35,-19,'#7d93a1');
const pil=thing('side',34,8,36,66,-11.5,-2,'#ffd98a');

/* Cloth and the helper's hands */
const clothG=new T3.Mesh(geo('cloth'),new T3.MeshStandardMaterial({color:'#e8527a',roughness:.85,side:T3.DoubleSide,transparent:true})),cloth0=Float32Array.from(clothG.geometry.attributes.position.array);
clothG.renderOrder=8;clothG.frustumCulled=false;P.add(clothG);
clothG.material.onBeforeCompile=s=>{Object.assign(s.uniforms,mU);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');
  s.fragmentShader=GL+s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP;').replace('#include <color_fragment>','#include <color_fragment>\nfloat st=fract((vP.y+.35*vP.z)/3.2);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.72,.3),step(.72,st));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.93,.84),step(.9,st));diffuseColor.a*=1.-.72*max(mC(mS),max(mC(mB),mC(mP)));')};
const fists=[1,-1].map(s=>{const m=new T3.Mesh(geo('fist'),new T3.MeshStandardMaterial({color:'#b9785a',roughness:.75,transparent:true}));m.scale.x=s;m.userData.s=s;m.renderOrder=8;P.add(m);return m});
function moveCloth(){const o=clothG.geometry.attributes.position.array,t=clock*20,k=S.jig;
  for(let i=0;i<o.length;i+=3){const x=cloth0[i],y=cloth0[i+1],z=cloth0[i+2],e=clamp((Math.abs(x)-13)/18,0,1),[a,b]=jig(x,y,z,clock);o[i]=x+a*k*1.05;o[i+1]=y+b*k*1.05;o[i+2]=z-e*Math.sign(x)*3.2*Math.sin(t)*k}
  clothG.geometry.attributes.position.needsUpdate=true;clothG.geometry.computeVertexNormals();
  for(const f of fists){const s=f.userData.s;f.position.set(s*31.5,-1.4,-23-s*3.2*Math.sin(t)*k);f.rotation.set(-.12,s*.1,0)}}

/* ---------- soft tissue shown during moves ---------- */
const softM=c=>new T3.MeshStandardMaterial({color:c,roughness:.6,side:T3.DoubleSide,transparent:true,opacity:0,depthWrite:false});
const grid=(n,m)=>{const g=new T3.BufferGeometry(),ix=[];g.setAttribute('position',new T3.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3));
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j;ix.push(a,a+1,a+m+1,a+1,a+m+2,a+m+1)}g.setIndex(ix);return g};
const floorG=grid(48,8),floorM=new T3.Mesh(floorG,softM('#ff8468'));floorM.renderOrder=2;P.add(floorM);
function setFloor(o){const p=floorG.attributes.position;let k=0;for(let i=0;i<=48;i++)for(let j=0;j<=8;j++){const a=i/48*2*Math.PI,s=Math.sin(a),c=Math.cos(a),t=j/8,sag=Math.sin(t*Math.PI*.5);
  p.setXYZ(k++,mix(5.2,1.5+1.5*o,t)*s,mix(.45-2.05*c+.9*s*s,-3.6-1.3*o,sag),mix(-9.25+5.25*c,-7.3+(2.6+.7*o)*c,t))}
  p.needsUpdate=true;floorG.computeVertexNormals();floorM.material.color.set('#f2573d').lerp(new T3.Color('#ffc3a8'),o)}
const ligG=[1,-1].map(s=>{const m=new T3.Mesh(grid(40,4),softM('#e0526b'));m.userData.s=s;P.add(m);return m});
function setLig(u){for(const m of ligG){const s=m.userData.s,c=new T3.QuadraticBezierCurve3(V(s*3.2,8.6,-13.6),V(s*7.2,8.5,-9.5),V(s*mix(4.6,5.6,u),mix(7.5,8.8,u),mix(-3.6,-2.4,u))),p=m.geometry.attributes.position;let k=0;
  for(let i=0;i<=40;i++){const t=i/40,q=c.getPoint(t),tg=c.getTangent(t),n1=V(0,1,0).addScaledVector(tg,-tg.y).normalize(),n2=tg.clone().cross(n1),a=(1-u)*t*2.4*Math.PI*s;
    for(let j=0;j<=4;j++){const w=(j/4-.5)*mix(.9,1.3,u);p.setXYZ(k++,...q.clone().addScaledVector(n1,w*Math.cos(a)).addScaledVector(n2,w*Math.sin(a)).toArray())}}
  p.needsUpdate=true;m.geometry.computeVertexNormals()}}

/* ---------- where the head goes: curve through the pelvis ---------- */
const path=new T3.CatmullRomCurve3([[10.6,1.4],[8.1,-1.7],[5.45,-5.5],[3.6,-8.1],[1.4,-9.5],[-1.3,-9.2],[-4,-7.4],[-6.2,-4.6]].map(([y,z])=>V(0,y,z)));
const plen=path.getLength(), s0=(()=>{let b=0,d=1e9;for(let i=0;i<=400;i++){const p=path.getPointAt(i/400),e=Math.hypot(p.y-4.35,p.z+7.05);if(e<d){d=e;b=i/400}}return b*plen})();
const S={rot:45,st:-1,fl:42,ti:0,open:0,lig:0,floorA:0,ligA:0,jig:0,mom:0,body:0,bone:1,drop:0,breath:0,clothA:0,floor:1,bed:0,side:0,mea:1};
const _x=V(1,0,0);
function place(){
  const u=clamp((s0+S.st)/plen,0,1),p=path.getPointAt(u),T=path.getTangentAt(u).lerp(V(0,-1,0),.4).normalize(),A=V(0,-T.z,T.y); if(A.z<0)A.negate();
  const w=S.jig*Math.sin(clock*20-.8)+S.breath*.35*Math.sin(clock*1.57),r=(S.rot+w*3)*rad,dir=A.clone().multiplyScalar(Math.cos(r)).addScaledVector(_x,Math.sin(r));
  const a=S.fl*rad,L=V(0,Math.cos(a),-Math.sin(a)),q=V(0,-Math.sin(a),-Math.cos(a));
  const from=new T3.Matrix4().makeBasis(L,q,L.clone().cross(q)),to=new T3.Matrix4().makeBasis(T,dir,T.clone().cross(dir));
  headG.quaternion.setFromRotationMatrix(to.multiply(from.transpose())).premultiply(new T3.Quaternion().setFromAxisAngle(dir,S.ti*rad));
  headG.position.copy(p).addScaledVector(_x,w*.3); headG.userData.T=T;headG.userData.dir=dir;headG.userData.side=V(1,0,0).applyQuaternion(headG.quaternion);
  const U=T.clone().negate().lerp(V(0,.86,.51),.75).normalize(),bk=dir.clone().addScaledVector(U,-dir.dot(U)).normalize();
  baby.quaternion.setFromRotationMatrix(new T3.Matrix4().makeBasis(U.clone().cross(bk),U,bk));
  baby.position.copy(V(0,-3.7,-1.5).applyQuaternion(headG.quaternion)).add(headG.position).addScaledVector(U,1.2);
  womb.quaternion.setFromUnitVectors(V(0,1,0),U);womb.position.copy(baby.position).addScaledVector(U,9.5+S.lig*1.2);
}

/* ---------- camera ---------- */
const O={yaw:0,pit:-20,dist:62,t:C.clone()}; let off={yaw:0,pit:0};
const VIEWS={below:{n:'From below',yaw:0,pit:0,dist:47,t:[0,3.9,-8],tip:1},front:{n:'Front',yaw:0,pit:2,dist:70,t:[0,6,-8],body:1},back:{n:'Back',yaw:180,pit:2,dist:70,t:[0,6,-8],body:1},
  left:{n:'Left',say:'Mother’s left side',yaw:90,pit:0,dist:74,t:[0,6,-5],body:1},right:{n:'Right',say:'Mother’s right side',yaw:-90,pit:0,dist:74,t:[0,6,-5],body:1},
  body:{n:'Whole body',yaw:38,pit:4,dist:355,t:[0,-9,-4],mom:1,body:1}};
let W=1,H=1,dirty=true,clock=0,mv=null,step=0,timer=0,playing=false;
function fitCam(){const asp=W/H;cam.aspect=asp;cam.updateProjectionMatrix();return Math.max(1,1.16/Math.max(asp,.5))}
let fitK=1;
function size(){W=stage.clientWidth;H=stage.clientHeight;if(!W||!H)return;gl.setSize(W,H,false);{const d=gl.getPixelRatio(),k=Math.min(1,900/Math.max(W,H));RT.forEach(t=>t.setSize(Math.round(W*k),Math.round(H*k)));mU.mR.value.set(W*d,H*d);mU.mK.value=7*d}fitK=fitCam();dirty=true}
const roStage=new ResizeObserver(size);roStage.observe(stage);
function look(){const y=(O.yaw+off.yaw)*rad,p=clamp(O.pit+off.pit,-89,89)*rad,d=O.dist*fitK;cam.position.set(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)).multiplyScalar(d).add(O.t);cam.lookAt(O.t)}

/* ---------- tweening ---------- */
const tw={};const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
function go(o,k,to,ms){const id=(o===O?'c':o===S?'s':'w'+o.id)+k;if(still()||!ms){delete tw[id];o[k]=to;dirty=true;return}tw[id]={o,k,a:o[k],b:to,t0:performance.now(),ms}}
let chain=null,pose='stand',tip=0;
const still=()=>calm&&!mv; // a move is only played when asked for, so it always animates
const TIPQ=rot(rx,-112),copyPose=o=>({d:o.d,q:o.q,off:o.off}); // TIPQ: lying back, as a midwife sees her
function moveTo(list,ms){pose=list[list.length-1];const last=PO[pose],end={d:last.d,off:last.off,q:tip?TIPQ:last.q};
  chain={k:[copyPose(now),...list.slice(0,-1).map(k=>PO[k]),end],t0:performance.now(),ms:still()?0:ms}}
function stepPose(n){if(!chain)return;const t=chain.ms?clamp((n-chain.t0)/chain.ms,0,1):1,N=chain.k.length-1;
  if(t>=1){now=chain.k[N];chain=null}else{const e=(t<.5?2*t*t:1-(-2*t+2)**2/2)*N,i=Math.min(N-1,Math.floor(e));now=blend(chain.k[i],chain.k[i+1],e-i)}dirty=true}
let meaWant=true;const setMea=v=>{S.mea=v?1:0;$('bMea').setAttribute('aria-pressed',!!v);dirty=true}; // measuring lines read well from below, front and back
function setView(k,ms=1100){const v=VIEWS[k];setMea(meaWant&&/below|front|back/.test(k));if(v.tip){if(mv)closeMove(1);tip=1;moveTo(['stand'],ms)}else if(tip){tip=0;moveTo([pose],ms)}let d=((v.yaw-O.yaw)%360+540)%360-180;off.yaw=off.pit=0;base=null;go(O,'yaw',O.yaw+d,ms);go(O,'pit',v.pit,ms);go(O,'dist',v.dist*(v.tip&&W<560?1.06:1),ms);O.tA=O.t.clone();O.tB=V(...v.t);if(v.tip&&W<560)O.tB.y+=.9;O.m=0;go(O,'m',1,ms);
  for(const b of $('views').children)b.setAttribute('aria-pressed',b.dataset.v==k)
  if(!v.keep){show('mom',v.mom||0);show('body',v.body||0)}}
O.m=1;O.tA=O.tB=O.t.clone();
const TOG={mom:['bMom'],body:['bBody']},on={mom:0,body:0};
function show(k,v){on[k]=v?1:0;$(TOG[k][0]).setAttribute('aria-pressed',!!v);go(S,k,on[k],600)}
$('bMea').onclick=()=>{meaWant=!S.mea;setMea(meaWant)};
$('bMom').onclick=()=>show('mom',!on.mom);$('bBody').onclick=()=>show('body',!on.body);
const bones=c=>{$('bBone').setAttribute('aria-pressed',!!c);go(S,'bone',c?.38:1,400)};$('bBone').onclick=()=>bones($('bBone').getAttribute('aria-pressed')!='true');
$('views').innerHTML=Object.entries(VIEWS).map(([k,v])=>`<button data-v="${k}" aria-pressed="false" ${v.say?`aria-label="${v.say}" title="${v.say}"`:''}>${v.n}</button>`).join('');
$('views').onclick=e=>{const b=e.target.closest('button');if(b){setView(b.dataset.v);$('hint').style.opacity=0}};

const pts=new Map();
/* ---------- frame ---------- */
const ray=new T3.Raycaster();
let last=performance.now(),slow=0;
function frame(t){requestAnimationFrame(frame);const dt=Math.min(.05,(t-last)/1000);last=t;
  if(dirty&&dt>.034&&++slow>25&&gl.getPixelRatio()>1){slow=0;gl.setPixelRatio(Math.max(1,gl.getPixelRatio()-.4));size()} // slower phones get a slightly softer picture
  const ids=Object.keys(tw);
  for(const id of ids){const w=tw[id],u=Math.min(1,(t-w.t0)/w.ms);w.o[w.k]=mix(w.a,w.b,ease(Math.max(0,u)));if(u>=1)delete tw[id];dirty=true}
  stepPose(t);
  if((S.jig>0||S.breath>0)&&!document.hidden){clock+=dt;dirty=true}
  if(dirty){dirty=false;draw();if(ids.length)readout()}}
const cam2=new T3.PerspectiveCamera(30,1,1,400);scene.add(cam2);
function inset(){ // small second picture: the head seen from below, whatever the mother is doing
  const n=Math.round(Math.min(W*.36,H*.42,210)),L=[floorM,...ligG,womb,baby,mom,clothG,...fists,...Object.values(mats).flat()],was=L.map(m=>m.visible);L.forEach(m=>m.visible=false);
  const g=mU.uG.value;mU.mOn.value=0;mU.uG.value=0;
  const q=world.quaternion.clone().multiply(TIPQ.clone().invert());cam2.position.set(0,0,56).applyQuaternion(q).add(world.position);cam2.up.set(0,1,0).applyQuaternion(q);cam2.lookAt(world.position);cam2.add(key,key.target);cam2.updateMatrixWorld(true);
  const x=12,y=68;scene.background=insetBg;gl.setScissorTest(true);gl.setScissor(x,y,n,n);gl.setViewport(x,y,n,n);gl.render(scene,cam2);gl.setScissorTest(false);scene.background=null;
  cam.add(key,key.target);mU.mOn.value=1;mU.uG.value=g;L.forEach((m,i)=>m.visible=was[i]);$('inl').style.width=$('inl').style.height=n+'px'}
const insetBg=new T3.Color('#b5e1f3');
function draw(){if(!W||!H)return;
  if(O.m<1||tw.cm)O.t.lerpVectors(O.tA,O.tB,O.m);else if(O.tB){O.t.copy(O.tB)}
  look();place();openPelvis(S.open);world.quaternion.copy(now.q);world.position.copy(C).add(now.off);
  if(S.floorA>0)setFloor(S.open);if(S.ligA>0)setLig(S.lig);
  floorM.material.opacity=S.floorA*.6;floorM.visible=S.floorA>.01;ligG.forEach(m=>{m.material.opacity=S.ligA*.8;m.visible=S.ligA>.01});
  womb.visible=S.ligA>.01;womb.material.uniforms.o.value=S.ligA;
  baby.visible=S.body>.01;mU.uO.value=S.body;mU.uG.value=clamp((1-S.bone)/.65,0,1);
  mom.visible=S.mom>.01;mom.material.uniforms.o.value=S.mom;if(mom.visible)shapeMom();
  for(const k in mats)for(const m of mats[k]){m.material.opacity=S[k]*S.mom*m.userData.op;m.visible=m.material.opacity>.01;m.material.depthWrite=m.material.opacity>.9}
  foot[0].position.y=C.y+BEDY-7.5-DROP*S.drop;foot[1].position.y=C.y+BEDY-20-DROP*S.drop;pil.position.x=pose.endsWith('2')?-66:66;
  clothG.visible=S.clothA*S.mom>.01;fists.forEach(f=>{f.visible=clothG.visible;f.material.opacity=S.clothA*S.mom});clothG.material.opacity=S.clothA*S.mom*.95;if(clothG.visible)moveCloth();
  scene.updateMatrixWorld(true);masks();gl.setViewport(0,0,W,H);gl.render(scene,cam);if(mv)inset();
  measures()}

/* ---------- touch and mouse ---------- */
let grab=null,pinch=0,pinchC=null;
const ndc=e=>{const r=cv.getBoundingClientRect();return new T3.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)};
const hit=e=>{ray.setFromCamera(ndc(e),cam);return ray.intersectObject(skull)[0]};
const stopCam=()=>{for(const k of['cyaw','cpit','cdist','cm'])delete tw[k];O.tB=O.t.clone();O.m=1;for(const b of $('views').children)b.setAttribute('aria-pressed',false)};
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});$('hint').style.opacity=0;
  if(pts.size==1){const h=O.dist<200&&hit(e);grab=h?{p:h.point.clone()}:null;if(h)stopMove()}else{grab=null;pinch=0}});
cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p){if(e.pointerType=='mouse'){cv.classList.toggle('head',O.dist<200&&!!hit(e));hover(nearLine(e,9))}return}
  const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(pts.size>=2){const[a,b]=[...pts.values()],d=Math.hypot(a.x-b.x,a.y-b.y),m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};stopCam();
    if(pinch){O.dist=clamp(O.dist*pinch/d,26,420);const k=O.dist*fitK*.00115*560/H;const r=V(1,0,0).applyQuaternion(cam.quaternion),u=V(0,1,0).applyQuaternion(cam.quaternion);O.t.addScaledVector(r,-(m.x-pinchC.x)*k).addScaledVector(u,(m.y-pinchC.y)*k);O.t.clamp(V(-30,-60,-40),V(30,70,30));O.tB=O.t.clone()}
    pinch=d;pinchC=m;dirty=true;return}
  if(grab){ // follow the finger: how far does the grabbed point move on screen per degree of spin?
    const c=headG.getWorldPosition(V(0,0,0)),T=headG.userData.T.clone().applyQuaternion(world.quaternion),px=v=>{const q=v.clone().project(cam);return[(q.x+1)/2*W,(1-q.y)/2*H]};
    const g=grab.p.clone().sub(c),along=T.clone().multiplyScalar(g.dot(T)),perp=g.sub(along);if(perp.length()<2.5)perp.setLength(2.5);const q=c.clone().add(along).add(perp),q2=c.clone().add(along).add(perp.clone().applyAxisAngle(T,-rad));
    const A=px(q),B=px(q2),sx=B[0]-A[0],sy=B[1]-A[1],l=sx*sx+sy*sy,d=clamp((dx*sx+dy*sy)/Math.max(l,.35),-12,12);
    setRot(S.rot+d);grab.p.sub(c).applyAxisAngle(T,-d*rad).add(c)}
  else{stopCam();O.yaw-=dx*.42;O.pit=clamp(O.pit+dy*.36,-89,89)}dirty=true});
cv.addEventListener('pointerleave',()=>hover(''));
let tapAt=null;cv.addEventListener('pointerdown',e=>{tapAt=pts.size==1?[e.clientX,e.clientY]:null});
cv.addEventListener('pointerup',e=>{if(e.pointerType!='mouse'&&tapAt&&Math.hypot(e.clientX-tapAt[0],e.clientY-tapAt[1])<8)hover(nearLine(e,18))}); // on a phone, tap a line for its name
const up=e=>{pts.delete(e.pointerId);pinch=0;if(!pts.size)grab=null};
for(const t of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(t,up);
cv.addEventListener('wheel',e=>{e.preventDefault();stopCam();O.dist=clamp(O.dist*Math.exp(e.deltaY*(e.ctrlKey?.01:.0012)),26,420);dirty=true},{passive:false});
$('keyM').addEventListener('pointerover',e=>hover(e.target.closest('[data-k]')?.dataset.k||''));$('keyM').addEventListener('pointerleave',()=>hover(''));
cv.addEventListener('dblclick',()=>setView('below'));

/* ---------- tilt the phone ---------- */
let base=null,tiltOn=false,heard=false;
const wrap=a=>((a%360)+540)%360-180;
const onTilt=e=>{if(e.beta==null)return;heard=true;const a=(screen.orientation?.angle??0)*rad,g=e.gamma,b=e.beta,x=g*Math.cos(a)+b*Math.sin(a),y=b*Math.cos(a)-g*Math.sin(a);
  if(!base)base={x,y};off.yaw=clamp(wrap(x-base.x)*1.5,-100,100);off.pit=clamp(wrap(y-base.y)*1.3,-100,100);dirty=true};
if(matchMedia('(pointer:coarse)').matches)$('bTilt').hidden=false;
const noTilt=m=>{tiltOn=false;removeEventListener('deviceorientation',onTilt);$('bTilt').setAttribute('aria-pressed',false);$('hint').textContent=m;$('hint').style.opacity=1};
$('bTilt').onclick=async()=>{if(tiltOn){removeEventListener('deviceorientation',onTilt);tiltOn=false;off={yaw:0,pit:0};$('bTilt').setAttribute('aria-pressed',false);dirty=true;return}
  const no='Phone tilt isn’t available here. Open this page in Safari or Chrome to use it. Dragging works everywhere.';
  try{const ask=window.DeviceOrientationEvent?.requestPermission?.bind(DeviceOrientationEvent);
    if(ask){try{if(await ask()!='granted')throw 0}catch{const p=await window.claude?.use?.('permissions');if(!p)return noTilt(no);await p.request(['motion']);if(await ask()!='granted')return noTilt(no)}}
    else{const p=await Promise.race([window.claude?.use?.('permissions'),new Promise(r=>setTimeout(r,4000))]);if(p)await p.request(['motion'])}
    base=null;heard=false;tiltOn=true;addEventListener('deviceorientation',onTilt);$('bTilt').setAttribute('aria-pressed',true);
    setTimeout(()=>{if(tiltOn&&!heard)noTilt(no)},1500)}catch(e){noTilt(no)}};

/* ---------- position panel ---------- */
const NAMES=[['OA','Back of the head to the front'],['LOA','Back of the head to her front left'],['LOT','Back of the head to her left side'],['LOP','Back of the head to her back left'],['OP','Back of the head to her spine'],['ROP','Back of the head to her back right'],['ROT','Back of the head to her right side'],['ROA','Back of the head to her front right']];
const idx=()=>((Math.round(S.rot/45)%8)+8)%8;
const D=$('dial');
D.innerHTML=`<circle r="71" fill="#b5e1f3" stroke="#465a69" stroke-width="5.5"/><circle r="71" fill="none" stroke="#fbd66f" stroke-width="3.5"/>${NAMES.map((n,i)=>{const a=i*45*rad;return`<text data-i="${i}" x="${(52.5*Math.sin(a)).toFixed(1)}" y="${(-58*Math.cos(a)).toFixed(1)}">${n[0]}</text>`}).join('')}
<g id="dh"><g transform="scale(.9)"><path d="M0-40C17-40 28-25 27-5 26 16 15 38 0 38S-26 16-27-5C-28-25-17-40 0-40Z" fill="none" stroke="#e6f5fb" stroke-width="8"></path><path d="M0-40C17-40 28-25 27-5 26 16 15 38 0 38S-26 16-27-5C-28-25-17-40 0-40Z" fill="#fdf7e4" stroke="#536878" stroke-width="1.15"></path><path class="sut" d="M0.0 -11.0C0.05 -10.99 0.21 -10.98 0.30 -10.95C0.39 -10.93 0.48 -10.89 0.55 -10.84C0.63 -10.78 0.69 -10.71 0.72 -10.62C0.76 -10.54 0.78 -10.43 0.78 -10.34C0.78 -10.24 0.76 -10.14 0.72 -10.05C0.69 -9.97 0.63 -9.89 0.55 -9.84C0.48 -9.78 0.39 -9.75 0.30 -9.72C0.21 -9.69 0.13 -9.68 0.00 -9.68C-0.13 -9.67 -0.34 -9.71 -0.49 -9.69C-0.64 -9.68 -0.79 -9.65 -0.90 -9.58C-1.02 -9.51 -1.12 -9.40 -1.18 -9.28C-1.24 -9.16 -1.28 -9.00 -1.28 -8.86C-1.28 -8.72 -1.24 -8.55 -1.18 -8.43C-1.12 -8.31 -1.02 -8.21 -0.90 -8.14C-0.79 -8.07 -0.64 -8.04 -0.49 -8.03C-0.34 -8.01 -0.22 -8.05 0.00 -8.04C0.22 -8.04 0.56 -8.02 0.81 -7.99C1.06 -7.96 1.31 -7.92 1.50 -7.86C1.69 -7.80 1.86 -7.72 1.96 -7.63C2.06 -7.54 2.12 -7.42 2.12 -7.31C2.12 -7.21 2.06 -7.09 1.96 -7.00C1.86 -6.91 1.69 -6.82 1.50 -6.76C1.31 -6.70 1.06 -6.67 0.81 -6.64C0.56 -6.61 0.23 -6.59 0.00 -6.59C-0.23 -6.58 -0.41 -6.62 -0.59 -6.60C-0.77 -6.59 -0.95 -6.56 -1.09 -6.49C-1.23 -6.41 -1.35 -6.30 -1.42 -6.18C-1.50 -6.05 -1.54 -5.89 -1.54 -5.74C-1.54 -5.59 -1.50 -5.42 -1.42 -5.30C-1.35 -5.17 -1.23 -5.06 -1.09 -4.99C-0.95 -4.92 -0.77 -4.89 -0.59 -4.88C-0.41 -4.86 -0.22 -4.90 0.00 -4.89C0.22 -4.88 0.51 -4.87 0.74 -4.83C0.97 -4.80 1.20 -4.75 1.37 -4.68C1.55 -4.61 1.70 -4.51 1.80 -4.40C1.89 -4.30 1.94 -4.16 1.94 -4.03C1.94 -3.91 1.89 -3.77 1.80 -3.67C1.70 -3.56 1.55 -3.46 1.37 -3.39C1.20 -3.32 0.97 -3.27 0.74 -3.24C0.51 -3.20 0.22 -3.19 0.00 -3.18C-0.22 -3.17 -0.41 -3.20 -0.59 -3.19C-0.77 -3.18 -0.95 -3.16 -1.09 -3.11C-1.23 -3.06 -1.35 -2.99 -1.43 -2.90C-1.50 -2.82 -1.55 -2.70 -1.55 -2.60C-1.55 -2.50 -1.50 -2.39 -1.43 -2.30C-1.35 -2.22 -1.23 -2.14 -1.09 -2.09C-0.95 -2.05 -0.77 -2.03 -0.59 -2.01C-0.41 -2.00 -0.21 -2.03 0.00 -2.03C0.21 -2.02 0.46 -2.01 0.66 -1.99C0.86 -1.97 1.06 -1.94 1.22 -1.89C1.38 -1.85 1.51 -1.78 1.59 -1.71C1.68 -1.64 1.73 -1.56 1.73 -1.48C1.73 -1.40 1.68 -1.31 1.59 -1.24C1.51 -1.17 1.38 -1.11 1.22 -1.06C1.06 -1.02 0.86 -0.99 0.66 -0.97C0.46 -0.94 0.16 -0.93 0.00 -0.93C-0.16 -0.93 -0.19 -0.97 -0.27 -0.95C-0.36 -0.93 -0.44 -0.89 -0.50 -0.81C-0.57 -0.73 -0.62 -0.61 -0.66 -0.47C-0.69 -0.32 -0.71 -0.13 -0.71 0.04C-0.71 0.20 -0.69 0.40 -0.66 0.54C-0.62 0.68 -0.57 0.81 -0.50 0.89C-0.44 0.96 -0.36 0.98 -0.27 1.00C-0.19 1.02 -0.05 1.00 -0.00 1.00M9.5 -25.5C9.49 -25.54 9.44 -25.68 9.44 -25.77C9.43 -25.85 9.43 -25.94 9.46 -26.03C9.48 -26.11 9.54 -26.19 9.60 -26.26C9.67 -26.32 9.76 -26.38 9.85 -26.42C9.94 -26.46 10.05 -26.49 10.15 -26.49C10.24 -26.50 10.34 -26.48 10.41 -26.44C10.49 -26.41 10.56 -26.34 10.62 -26.28C10.68 -26.21 10.71 -26.19 10.77 -26.05C10.83 -25.92 10.90 -25.64 11.00 -25.47C11.09 -25.30 11.20 -25.14 11.34 -25.05C11.49 -24.95 11.67 -24.89 11.84 -24.88C12.02 -24.87 12.24 -24.91 12.41 -24.99C12.58 -25.06 12.76 -25.19 12.88 -25.33C12.99 -25.46 13.07 -25.63 13.09 -25.81C13.12 -25.98 13.08 -26.16 13.02 -26.35C12.96 -26.53 12.83 -26.73 12.75 -26.91C12.68 -27.09 12.62 -27.27 12.58 -27.43C12.53 -27.60 12.50 -27.77 12.49 -27.91C12.49 -28.05 12.51 -28.18 12.56 -28.28C12.60 -28.37 12.68 -28.45 12.77 -28.48C12.85 -28.52 12.96 -28.53 13.06 -28.49C13.16 -28.46 13.28 -28.39 13.38 -28.29C13.48 -28.19 13.57 -28.05 13.66 -27.91C13.76 -27.76 13.85 -27.59 13.92 -27.42C14.00 -27.25 14.04 -27.06 14.13 -26.91C14.21 -26.76 14.31 -26.62 14.43 -26.54C14.55 -26.45 14.71 -26.40 14.87 -26.39C15.02 -26.38 15.21 -26.42 15.36 -26.48C15.51 -26.55 15.67 -26.66 15.77 -26.78C15.87 -26.90 15.94 -27.05 15.96 -27.20C15.98 -27.35 15.94 -27.52 15.89 -27.68C15.84 -27.84 15.73 -28.00 15.66 -28.17C15.59 -28.34 15.52 -28.54 15.47 -28.71C15.43 -28.88 15.39 -29.05 15.38 -29.19C15.38 -29.33 15.40 -29.47 15.44 -29.56C15.48 -29.66 15.56 -29.74 15.64 -29.77C15.72 -29.81 15.83 -29.81 15.93 -29.77C16.03 -29.74 16.14 -29.66 16.24 -29.56C16.34 -29.46 16.43 -29.31 16.53 -29.16C16.62 -29.01 16.72 -28.82 16.79 -28.66C16.86 -28.51 16.89 -28.37 16.95 -28.25C17.02 -28.13 17.10 -28.02 17.19 -27.94C17.29 -27.87 17.41 -27.83 17.53 -27.81C17.64 -27.80 17.78 -27.83 17.90 -27.88C18.01 -27.93 18.12 -28.01 18.20 -28.11C18.27 -28.20 18.32 -28.32 18.33 -28.44C18.34 -28.56 18.31 -28.69 18.27 -28.82C18.23 -28.95 18.13 -29.09 18.08 -29.22C18.03 -29.36 17.99 -29.50 17.98 -29.64C17.97 -29.77 17.97 -29.91 18.02 -30.04C18.06 -30.17 18.15 -30.30 18.25 -30.40C18.36 -30.50 18.51 -30.60 18.65 -30.67C18.80 -30.73 18.97 -30.77 19.12 -30.78C19.27 -30.78 19.42 -30.76 19.54 -30.70C19.67 -30.65 19.77 -30.55 19.86 -30.45C19.96 -30.35 20.06 -30.16 20.10 -30.10M-9.5 -25.5C-9.54 -25.44 -9.64 -25.25 -9.72 -25.14C-9.81 -25.04 -9.90 -24.94 -10.00 -24.88C-10.11 -24.82 -10.24 -24.79 -10.36 -24.78C-10.48 -24.78 -10.63 -24.81 -10.74 -24.86C-10.86 -24.91 -10.98 -24.99 -11.06 -25.09C-11.14 -25.18 -11.20 -25.30 -11.23 -25.42C-11.26 -25.53 -11.25 -25.67 -11.23 -25.80C-11.21 -25.93 -11.19 -26.04 -11.12 -26.20C-11.06 -26.37 -10.91 -26.60 -10.85 -26.79C-10.79 -26.97 -10.74 -27.17 -10.76 -27.34C-10.77 -27.51 -10.84 -27.68 -10.94 -27.82C-11.04 -27.95 -11.20 -28.07 -11.36 -28.14C-11.52 -28.21 -11.72 -28.24 -11.88 -28.22C-12.05 -28.21 -12.22 -28.14 -12.36 -28.03C-12.49 -27.93 -12.60 -27.76 -12.70 -27.59C-12.79 -27.41 -12.84 -27.18 -12.94 -26.99C-13.03 -26.80 -13.13 -26.62 -13.24 -26.46C-13.35 -26.31 -13.47 -26.16 -13.61 -26.06C-13.74 -25.96 -13.89 -25.89 -14.04 -25.87C-14.18 -25.85 -14.35 -25.88 -14.48 -25.93C-14.61 -25.99 -14.74 -26.09 -14.82 -26.21C-14.91 -26.33 -14.96 -26.49 -14.98 -26.66C-15.00 -26.82 -14.97 -27.01 -14.94 -27.20C-14.90 -27.39 -14.83 -27.60 -14.76 -27.78C-14.69 -27.97 -14.57 -28.14 -14.51 -28.32C-14.45 -28.49 -14.40 -28.66 -14.40 -28.81C-14.40 -28.96 -14.43 -29.11 -14.50 -29.22C-14.56 -29.33 -14.67 -29.42 -14.78 -29.47C-14.89 -29.52 -15.04 -29.54 -15.16 -29.51C-15.28 -29.48 -15.42 -29.41 -15.52 -29.30C-15.63 -29.20 -15.73 -29.04 -15.81 -28.88C-15.90 -28.72 -15.95 -28.52 -16.03 -28.33C-16.12 -28.15 -16.22 -27.94 -16.32 -27.77C-16.42 -27.61 -16.53 -27.44 -16.64 -27.33C-16.74 -27.21 -16.86 -27.12 -16.96 -27.08C-17.07 -27.04 -17.18 -27.03 -17.26 -27.07C-17.34 -27.11 -17.41 -27.19 -17.45 -27.29C-17.49 -27.40 -17.51 -27.54 -17.49 -27.70C-17.48 -27.86 -17.44 -28.04 -17.38 -28.23C-17.33 -28.42 -17.24 -28.67 -17.17 -28.83C-17.10 -28.99 -17.02 -29.09 -16.99 -29.21C-16.95 -29.34 -16.92 -29.47 -16.95 -29.59C-16.97 -29.71 -17.04 -29.83 -17.13 -29.93C-17.22 -30.03 -17.35 -30.12 -17.49 -30.18C-17.62 -30.23 -17.78 -30.27 -17.91 -30.27C-18.05 -30.27 -18.18 -30.23 -18.29 -30.17C-18.39 -30.10 -18.47 -30.00 -18.53 -29.88C-18.60 -29.77 -18.63 -29.60 -18.69 -29.49C-18.74 -29.37 -18.80 -29.29 -18.87 -29.21C-18.94 -29.13 -19.01 -29.06 -19.10 -29.01C-19.19 -28.97 -19.30 -28.94 -19.40 -28.94C-19.51 -28.94 -19.63 -28.97 -19.73 -29.01C-19.83 -29.06 -19.94 -29.13 -20.01 -29.20C-20.08 -29.28 -20.14 -29.38 -20.17 -29.47C-20.19 -29.57 -20.19 -29.68 -20.18 -29.78C-20.17 -29.88 -20.11 -30.05 -20.10 -30.10M10.8 14.5C10.81 14.44 10.82 14.25 10.84 14.14C10.87 14.03 10.90 13.92 10.95 13.83C10.99 13.75 11.06 13.67 11.14 13.63C11.21 13.58 11.31 13.55 11.39 13.55C11.48 13.55 11.57 13.58 11.65 13.63C11.72 13.67 11.79 13.75 11.84 13.83C11.89 13.92 11.92 14.03 11.94 14.14C11.97 14.25 11.98 14.36 11.98 14.50C11.99 14.64 11.95 14.84 11.97 14.99C11.98 15.14 12.01 15.29 12.08 15.41C12.15 15.52 12.26 15.62 12.39 15.68C12.51 15.75 12.68 15.78 12.82 15.78C12.97 15.78 13.14 15.75 13.26 15.68C13.39 15.62 13.50 15.52 13.57 15.41C13.64 15.29 13.67 15.14 13.68 14.99C13.70 14.84 13.66 14.65 13.67 14.50C13.67 14.35 13.69 14.23 13.72 14.11C13.76 13.99 13.80 13.87 13.87 13.78C13.93 13.68 14.03 13.60 14.13 13.55C14.23 13.50 14.36 13.48 14.48 13.48C14.60 13.48 14.73 13.50 14.83 13.55C14.93 13.60 15.03 13.68 15.10 13.78C15.16 13.87 15.21 13.99 15.24 14.11C15.27 14.23 15.29 14.34 15.30 14.50C15.30 14.66 15.27 14.88 15.28 15.05C15.30 15.22 15.32 15.38 15.38 15.51C15.45 15.64 15.54 15.75 15.65 15.82C15.76 15.89 15.91 15.93 16.04 15.93C16.17 15.93 16.31 15.89 16.42 15.82C16.53 15.75 16.63 15.64 16.69 15.51C16.75 15.38 16.78 15.22 16.79 15.05C16.81 14.88 16.77 14.70 16.78 14.50C16.78 14.30 16.80 14.06 16.82 13.86C16.85 13.67 16.88 13.47 16.93 13.32C16.98 13.17 17.05 13.04 17.13 12.96C17.21 12.88 17.31 12.83 17.39 12.83C17.48 12.83 17.58 12.88 17.66 12.96C17.74 13.04 17.81 13.17 17.86 13.32C17.91 13.47 17.94 13.67 17.97 13.86C17.99 14.06 18.01 14.32 18.01 14.50C18.01 14.68 17.97 14.79 17.99 14.92C18.01 15.05 18.04 15.18 18.12 15.28C18.19 15.37 18.31 15.46 18.44 15.51C18.57 15.57 18.75 15.60 18.90 15.60C19.05 15.60 19.23 15.57 19.36 15.51C19.49 15.46 19.61 15.37 19.69 15.28C19.76 15.18 19.79 15.05 19.81 14.92C19.83 14.79 19.78 14.69 19.79 14.50C19.80 14.31 19.82 14.00 19.85 13.77C19.89 13.55 19.94 13.33 20.01 13.16C20.09 12.99 20.19 12.84 20.30 12.75C20.42 12.65 20.56 12.60 20.69 12.60C20.82 12.60 20.96 12.65 21.07 12.75C21.19 12.84 21.29 12.99 21.37 13.16C21.44 13.33 21.49 13.55 21.52 13.77C21.56 14.00 21.58 14.33 21.59 14.50C21.59 14.67 21.56 14.70 21.57 14.79C21.59 14.88 21.61 14.97 21.68 15.04C21.74 15.11 21.84 15.17 21.95 15.21C22.06 15.25 22.21 15.27 22.34 15.27C22.47 15.27 22.63 15.25 22.74 15.21C22.85 15.17 22.95 15.11 23.01 15.04C23.07 14.97 23.09 14.88 23.10 14.79C23.11 14.70 23.10 14.55 23.10 14.50M-10.8 14.5C-10.81 14.57 -10.82 14.78 -10.85 14.90C-10.88 15.02 -10.92 15.14 -10.98 15.24C-11.05 15.33 -11.13 15.41 -11.23 15.46C-11.32 15.52 -11.44 15.54 -11.55 15.54C-11.65 15.54 -11.78 15.52 -11.87 15.46C-11.96 15.41 -12.05 15.33 -12.11 15.24C-12.17 15.14 -12.21 15.02 -12.24 14.90C-12.27 14.78 -12.29 14.68 -12.30 14.50C-12.30 14.32 -12.26 14.05 -12.28 13.85C-12.29 13.65 -12.32 13.45 -12.39 13.30C-12.45 13.14 -12.55 13.01 -12.67 12.93C-12.78 12.84 -12.94 12.80 -13.07 12.80C-13.21 12.80 -13.36 12.84 -13.47 12.93C-13.59 13.01 -13.69 13.14 -13.76 13.30C-13.82 13.45 -13.85 13.65 -13.86 13.85C-13.88 14.05 -13.84 14.29 -13.85 14.50C-13.85 14.71 -13.87 14.92 -13.91 15.10C-13.94 15.29 -13.99 15.47 -14.06 15.61C-14.13 15.76 -14.23 15.88 -14.34 15.96C-14.44 16.03 -14.58 16.08 -14.71 16.08C-14.83 16.08 -14.97 16.03 -15.08 15.96C-15.18 15.88 -15.28 15.76 -15.35 15.61C-15.43 15.47 -15.47 15.29 -15.51 15.10C-15.54 14.92 -15.56 14.73 -15.57 14.50C-15.57 14.27 -15.54 13.95 -15.55 13.70C-15.57 13.46 -15.59 13.21 -15.64 13.02C-15.69 12.84 -15.77 12.67 -15.86 12.57C-15.95 12.47 -16.07 12.41 -16.18 12.41C-16.29 12.41 -16.41 12.47 -16.50 12.57C-16.59 12.67 -16.67 12.84 -16.72 13.02C-16.77 13.21 -16.80 13.46 -16.81 13.70C-16.82 13.95 -16.79 14.26 -16.80 14.50C-16.80 14.74 -16.82 14.92 -16.85 15.11C-16.88 15.30 -16.92 15.49 -16.99 15.63C-17.05 15.78 -17.14 15.90 -17.24 15.98C-17.34 16.06 -17.47 16.10 -17.58 16.10C-17.69 16.10 -17.82 16.06 -17.92 15.98C-18.02 15.90 -18.11 15.78 -18.17 15.63C-18.24 15.49 -18.28 15.30 -18.31 15.11C-18.34 14.92 -18.36 14.70 -18.36 14.50C-18.37 14.30 -18.33 14.10 -18.35 13.92C-18.36 13.74 -18.40 13.57 -18.47 13.43C-18.54 13.29 -18.66 13.18 -18.79 13.10C-18.92 13.03 -19.10 12.99 -19.26 12.99C-19.41 12.99 -19.59 13.03 -19.72 13.10C-19.85 13.18 -19.97 13.29 -20.05 13.43C-20.12 13.57 -20.15 13.74 -20.17 13.92C-20.19 14.10 -20.14 14.27 -20.15 14.50C-20.16 14.73 -20.18 15.05 -20.21 15.29C-20.25 15.53 -20.30 15.77 -20.37 15.96C-20.45 16.14 -20.55 16.30 -20.66 16.41C-20.78 16.51 -20.92 16.56 -21.05 16.56C-21.18 16.56 -21.33 16.51 -21.44 16.41C-21.55 16.30 -21.66 16.14 -21.73 15.96C-21.81 15.77 -21.85 15.53 -21.89 15.29C-21.93 15.05 -21.94 14.70 -21.95 14.50C-21.96 14.30 -21.93 14.23 -21.94 14.10C-21.95 13.98 -21.97 13.86 -22.02 13.77C-22.07 13.68 -22.14 13.60 -22.23 13.55C-22.31 13.49 -22.43 13.47 -22.53 13.47C-22.63 13.47 -22.74 13.49 -22.82 13.55C-22.91 13.60 -22.99 13.68 -23.03 13.77C-23.08 13.86 -23.09 13.98 -23.10 14.10C-23.11 14.23 -23.10 14.43 -23.10 14.50M0.0 33.0C0.05 33.01 0.19 33.02 0.28 33.05C0.36 33.08 0.45 33.12 0.51 33.19C0.58 33.25 0.64 33.34 0.67 33.43C0.71 33.53 0.73 33.65 0.73 33.76C0.73 33.87 0.71 33.99 0.67 34.08C0.64 34.18 0.58 34.26 0.51 34.33C0.45 34.39 0.36 34.43 0.28 34.46C0.19 34.49 0.12 34.51 0.00 34.51C-0.12 34.52 -0.29 34.48 -0.41 34.50C-0.54 34.51 -0.67 34.54 -0.76 34.61C-0.86 34.68 -0.95 34.78 -1.00 34.90C-1.05 35.02 -1.08 35.18 -1.08 35.32C-1.08 35.46 -1.05 35.63 -1.00 35.74C-0.95 35.86 -0.86 35.97 -0.76 36.04C-0.67 36.10 -0.54 36.13 -0.41 36.15C-0.29 36.17 -0.11 36.13 0.00 36.13C0.11 36.14 0.19 36.16 0.28 36.19C0.36 36.23 0.44 36.27 0.51 36.34C0.57 36.41 0.63 36.50 0.66 36.61C0.70 36.71 0.72 36.85 0.72 36.97C0.72 37.09 0.70 37.22 0.66 37.32C0.63 37.43 0.57 37.53 0.51 37.60C0.44 37.66 0.36 37.71 0.28 37.74C0.19 37.78 0.05 37.79 0.00 37.80" stroke="#536878" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" fill="none"></path><path class="pf" d="M0.0 -11.0C-0.03 -11.02 -0.12 -11.06 -0.19 -11.11C-0.25 -11.15 -0.32 -11.21 -0.39 -11.29C-0.46 -11.37 -0.53 -11.47 -0.60 -11.58C-0.67 -11.69 -0.74 -11.83 -0.80 -11.96C-0.86 -12.09 -0.91 -12.24 -0.95 -12.36C-0.99 -12.49 -1.02 -12.61 -1.03 -12.72C-1.05 -12.82 -1.04 -12.91 -1.04 -12.99C-1.03 -13.07 -1.03 -13.12 -0.99 -13.20C-0.94 -13.28 -0.82 -13.35 -0.77 -13.46C-0.71 -13.56 -0.66 -13.68 -0.65 -13.83C-0.64 -13.98 -0.66 -14.16 -0.71 -14.35C-0.76 -14.53 -0.85 -14.76 -0.95 -14.95C-1.05 -15.14 -1.18 -15.34 -1.31 -15.49C-1.43 -15.63 -1.57 -15.76 -1.70 -15.84C-1.83 -15.91 -1.95 -15.94 -2.07 -15.95C-2.19 -15.97 -2.31 -15.93 -2.41 -15.92C-2.51 -15.91 -2.59 -15.90 -2.68 -15.91C-2.77 -15.92 -2.86 -15.93 -2.94 -15.96C-3.03 -16.00 -3.11 -16.05 -3.18 -16.12C-3.26 -16.18 -3.33 -16.27 -3.38 -16.36C-3.43 -16.45 -3.48 -16.55 -3.50 -16.65C-3.52 -16.74 -3.53 -16.85 -3.52 -16.94C-3.50 -17.03 -3.47 -17.11 -3.44 -17.19C-3.40 -17.27 -3.34 -17.36 -3.30 -17.42C-3.26 -17.49 -3.22 -17.52 -3.21 -17.59C-3.19 -17.66 -3.18 -17.73 -3.19 -17.83C-3.21 -17.93 -3.24 -18.05 -3.29 -18.17C-3.35 -18.29 -3.43 -18.44 -3.51 -18.57C-3.59 -18.69 -3.69 -18.82 -3.78 -18.92C-3.87 -19.02 -3.97 -19.10 -4.05 -19.16C-4.13 -19.21 -4.21 -19.23 -4.28 -19.24C-4.34 -19.26 -4.37 -19.23 -4.47 -19.23C-4.56 -19.23 -4.72 -19.22 -4.86 -19.24C-4.99 -19.26 -5.13 -19.29 -5.26 -19.36C-5.40 -19.43 -5.55 -19.52 -5.68 -19.64C-5.82 -19.76 -5.96 -19.92 -6.07 -20.07C-6.18 -20.22 -6.29 -20.41 -6.36 -20.57C-6.43 -20.73 -6.48 -20.90 -6.50 -21.06C-6.52 -21.21 -6.51 -21.35 -6.49 -21.48C-6.47 -21.62 -6.41 -21.76 -6.38 -21.86C-6.35 -21.96 -6.32 -21.99 -6.31 -22.07C-6.31 -22.16 -6.31 -22.25 -6.35 -22.37C-6.39 -22.49 -6.46 -22.64 -6.55 -22.79C-6.64 -22.93 -6.77 -23.11 -6.89 -23.26C-7.01 -23.41 -7.16 -23.57 -7.29 -23.69C-7.42 -23.81 -7.56 -23.90 -7.67 -23.97C-7.78 -24.03 -7.87 -24.05 -7.95 -24.06C-8.04 -24.07 -8.10 -24.04 -8.17 -24.04C-8.25 -24.03 -8.31 -24.02 -8.39 -24.03C-8.46 -24.04 -8.54 -24.06 -8.63 -24.09C-8.71 -24.13 -8.80 -24.18 -8.89 -24.25C-8.97 -24.31 -9.07 -24.40 -9.15 -24.49C-9.22 -24.57 -9.30 -24.67 -9.36 -24.77C-9.41 -24.86 -9.46 -24.96 -9.49 -25.04C-9.51 -25.13 -9.52 -25.21 -9.52 -25.29C-9.53 -25.36 -9.50 -25.46 -9.50 -25.50C-9.47 -25.52 -9.38 -25.58 -9.30 -25.61C-9.22 -25.64 -9.14 -25.67 -9.03 -25.68C-8.92 -25.70 -8.79 -25.71 -8.65 -25.70C-8.51 -25.70 -8.35 -25.69 -8.20 -25.67C-8.05 -25.65 -7.89 -25.62 -7.76 -25.58C-7.62 -25.55 -7.50 -25.50 -7.40 -25.46C-7.30 -25.41 -7.22 -25.36 -7.16 -25.31C-7.09 -25.26 -7.03 -25.23 -6.99 -25.16C-6.96 -25.08 -6.97 -24.95 -6.93 -24.86C-6.89 -24.76 -6.83 -24.67 -6.75 -24.59C-6.66 -24.51 -6.54 -24.44 -6.41 -24.39C-6.27 -24.34 -6.10 -24.30 -5.94 -24.29C-5.79 -24.27 -5.61 -24.28 -5.47 -24.30C-5.33 -24.32 -5.19 -24.37 -5.09 -24.43C-4.99 -24.49 -4.93 -24.57 -4.87 -24.66C-4.81 -24.74 -4.79 -24.85 -4.75 -24.94C-4.70 -25.03 -4.64 -25.11 -4.57 -25.19C-4.51 -25.26 -4.43 -25.34 -4.34 -25.39C-4.25 -25.45 -4.13 -25.49 -4.02 -25.52C-3.90 -25.54 -3.76 -25.55 -3.64 -25.54C-3.51 -25.54 -3.37 -25.51 -3.26 -25.47C-3.15 -25.43 -3.04 -25.37 -2.96 -25.31C-2.87 -25.24 -2.81 -25.16 -2.75 -25.07C-2.69 -24.99 -2.65 -24.90 -2.61 -24.81C-2.56 -24.71 -2.54 -24.60 -2.47 -24.50C-2.40 -24.41 -2.31 -24.32 -2.16 -24.24C-2.02 -24.17 -1.83 -24.10 -1.62 -24.06C-1.41 -24.01 -1.15 -23.98 -0.91 -23.98C-0.67 -23.98 -0.40 -24.00 -0.19 -24.03C0.02 -24.07 0.21 -24.13 0.35 -24.20C0.50 -24.27 0.59 -24.36 0.67 -24.46C0.74 -24.55 0.76 -24.66 0.81 -24.76C0.87 -24.85 0.93 -24.95 1.01 -25.03C1.09 -25.12 1.18 -25.21 1.30 -25.27C1.41 -25.34 1.56 -25.40 1.71 -25.44C1.86 -25.48 2.04 -25.51 2.21 -25.51C2.38 -25.52 2.56 -25.51 2.72 -25.48C2.87 -25.45 3.02 -25.40 3.14 -25.34C3.26 -25.28 3.36 -25.21 3.44 -25.12C3.53 -25.04 3.60 -24.95 3.66 -24.86C3.72 -24.77 3.74 -24.65 3.81 -24.56C3.89 -24.47 3.98 -24.39 4.11 -24.32C4.24 -24.26 4.42 -24.21 4.61 -24.18C4.80 -24.16 5.04 -24.16 5.25 -24.17C5.46 -24.19 5.69 -24.24 5.88 -24.29C6.06 -24.35 6.22 -24.43 6.35 -24.51C6.47 -24.60 6.54 -24.70 6.60 -24.80C6.66 -24.90 6.65 -25.04 6.70 -25.12C6.74 -25.20 6.80 -25.23 6.88 -25.29C6.96 -25.34 7.04 -25.39 7.15 -25.44C7.27 -25.49 7.40 -25.53 7.55 -25.57C7.70 -25.61 7.88 -25.64 8.05 -25.66C8.22 -25.69 8.40 -25.70 8.55 -25.70C8.71 -25.71 8.85 -25.70 8.97 -25.69C9.10 -25.67 9.19 -25.64 9.28 -25.61C9.37 -25.58 9.46 -25.52 9.50 -25.50C9.49 -25.46 9.47 -25.36 9.44 -25.28C9.41 -25.20 9.37 -25.11 9.31 -25.01C9.25 -24.91 9.17 -24.79 9.08 -24.67C8.99 -24.55 8.87 -24.41 8.76 -24.28C8.65 -24.16 8.53 -24.03 8.42 -23.92C8.31 -23.82 8.20 -23.73 8.10 -23.66C8.01 -23.58 7.93 -23.54 7.85 -23.50C7.77 -23.46 7.72 -23.41 7.64 -23.42C7.57 -23.42 7.50 -23.49 7.41 -23.51C7.33 -23.52 7.25 -23.53 7.16 -23.51C7.07 -23.49 6.97 -23.44 6.87 -23.38C6.78 -23.31 6.68 -23.22 6.60 -23.12C6.52 -23.03 6.45 -22.91 6.41 -22.80C6.36 -22.70 6.34 -22.59 6.33 -22.50C6.33 -22.41 6.36 -22.33 6.39 -22.25C6.42 -22.17 6.50 -22.12 6.52 -22.04C6.55 -21.97 6.56 -21.90 6.56 -21.82C6.56 -21.74 6.56 -21.66 6.54 -21.56C6.51 -21.47 6.47 -21.36 6.42 -21.25C6.36 -21.15 6.29 -21.03 6.21 -20.93C6.14 -20.83 6.04 -20.72 5.96 -20.64C5.87 -20.56 5.78 -20.49 5.70 -20.44C5.61 -20.40 5.53 -20.37 5.45 -20.35C5.38 -20.33 5.30 -20.32 5.23 -20.32C5.16 -20.33 5.09 -20.37 5.02 -20.37C4.94 -20.36 4.86 -20.35 4.77 -20.31C4.68 -20.27 4.58 -20.19 4.49 -20.11C4.39 -20.02 4.29 -19.89 4.21 -19.78C4.13 -19.66 4.05 -19.52 4.00 -19.40C3.95 -19.28 3.92 -19.16 3.91 -19.07C3.90 -18.97 3.92 -18.89 3.95 -18.82C3.97 -18.74 4.03 -18.71 4.07 -18.63C4.10 -18.55 4.14 -18.44 4.16 -18.33C4.18 -18.21 4.20 -18.10 4.18 -17.97C4.17 -17.84 4.13 -17.69 4.08 -17.54C4.02 -17.39 3.94 -17.23 3.85 -17.09C3.77 -16.94 3.66 -16.80 3.55 -16.68C3.45 -16.57 3.33 -16.47 3.22 -16.40C3.11 -16.33 3.00 -16.29 2.89 -16.26C2.78 -16.22 2.66 -16.22 2.58 -16.21C2.49 -16.19 2.45 -16.21 2.37 -16.18C2.30 -16.15 2.22 -16.11 2.13 -16.03C2.04 -15.95 1.93 -15.83 1.83 -15.70C1.73 -15.56 1.62 -15.38 1.53 -15.21C1.44 -15.04 1.35 -14.85 1.29 -14.69C1.23 -14.54 1.19 -14.38 1.18 -14.26C1.16 -14.14 1.17 -14.05 1.19 -13.97C1.20 -13.90 1.26 -13.86 1.28 -13.79C1.30 -13.72 1.30 -13.64 1.29 -13.55C1.28 -13.45 1.27 -13.35 1.24 -13.22C1.21 -13.09 1.16 -12.94 1.11 -12.78C1.05 -12.63 0.97 -12.44 0.90 -12.28C0.82 -12.11 0.73 -11.94 0.65 -11.79C0.57 -11.65 0.48 -11.51 0.41 -11.40C0.33 -11.30 0.26 -11.22 0.19 -11.16C0.12 -11.09 0.03 -11.03 0.00 -11.00Z" fill="#2196d8" stroke="#536878" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"></path><path class="af" d="M0.0 1.0C0.04 1.01 0.16 1.03 0.24 1.06C0.32 1.09 0.40 1.13 0.48 1.19C0.56 1.25 0.63 1.33 0.70 1.42C0.77 1.51 0.84 1.63 0.89 1.74C0.94 1.85 0.98 1.97 1.00 2.08C1.02 2.19 1.03 2.30 1.02 2.40C1.01 2.49 0.99 2.58 0.96 2.66C0.93 2.74 0.89 2.80 0.84 2.87C0.78 2.94 0.68 3.01 0.62 3.10C0.56 3.19 0.51 3.28 0.49 3.41C0.47 3.53 0.48 3.68 0.51 3.83C0.54 3.98 0.61 4.15 0.69 4.30C0.76 4.45 0.87 4.60 0.97 4.71C1.07 4.82 1.19 4.91 1.30 4.96C1.41 5.01 1.52 5.03 1.63 5.03C1.73 5.03 1.84 4.98 1.93 4.97C2.03 4.96 2.10 4.97 2.18 4.98C2.26 5.00 2.35 5.02 2.43 5.06C2.51 5.11 2.59 5.17 2.67 5.24C2.74 5.31 2.81 5.41 2.87 5.50C2.93 5.59 2.98 5.70 3.01 5.80C3.04 5.90 3.05 6.00 3.05 6.09C3.05 6.18 3.03 6.26 3.00 6.34C2.98 6.42 2.94 6.49 2.90 6.57C2.86 6.64 2.79 6.70 2.76 6.79C2.73 6.88 2.70 6.99 2.71 7.11C2.73 7.23 2.77 7.38 2.83 7.53C2.89 7.68 2.99 7.85 3.10 8.00C3.20 8.14 3.33 8.29 3.45 8.40C3.57 8.51 3.69 8.59 3.80 8.64C3.92 8.69 4.02 8.70 4.11 8.70C4.21 8.70 4.29 8.65 4.37 8.64C4.46 8.62 4.54 8.61 4.63 8.62C4.72 8.62 4.81 8.63 4.91 8.67C5.00 8.70 5.10 8.75 5.19 8.82C5.28 8.88 5.37 8.97 5.45 9.06C5.52 9.16 5.60 9.26 5.65 9.36C5.70 9.46 5.73 9.57 5.75 9.66C5.76 9.76 5.76 9.85 5.74 9.94C5.73 10.03 5.72 10.10 5.68 10.19C5.64 10.28 5.54 10.37 5.50 10.47C5.45 10.56 5.41 10.67 5.41 10.77C5.41 10.88 5.43 11.01 5.48 11.12C5.53 11.23 5.62 11.35 5.71 11.44C5.80 11.53 5.91 11.62 6.02 11.67C6.13 11.72 6.25 11.75 6.36 11.75C6.47 11.75 6.57 11.71 6.67 11.67C6.77 11.63 6.86 11.52 6.95 11.49C7.04 11.46 7.11 11.48 7.20 11.49C7.29 11.50 7.38 11.52 7.49 11.56C7.59 11.60 7.71 11.66 7.83 11.73C7.94 11.81 8.07 11.90 8.18 12.00C8.29 12.10 8.41 12.21 8.50 12.31C8.59 12.41 8.66 12.52 8.72 12.62C8.77 12.71 8.80 12.81 8.82 12.89C8.85 12.98 8.86 13.06 8.86 13.14C8.86 13.22 8.82 13.27 8.82 13.35C8.83 13.43 8.85 13.52 8.90 13.62C8.95 13.71 9.04 13.83 9.14 13.93C9.25 14.04 9.39 14.16 9.52 14.25C9.66 14.35 9.82 14.44 9.96 14.50C10.09 14.57 10.23 14.61 10.34 14.62C10.44 14.64 10.53 14.63 10.61 14.61C10.69 14.59 10.77 14.52 10.80 14.50C10.80 14.54 10.80 14.64 10.78 14.73C10.76 14.81 10.74 14.89 10.69 14.99C10.65 15.09 10.58 15.19 10.50 15.30C10.42 15.41 10.32 15.53 10.22 15.63C10.12 15.73 10.01 15.84 9.90 15.92C9.80 16.01 9.69 16.08 9.60 16.13C9.50 16.18 9.42 16.21 9.33 16.23C9.25 16.25 9.19 16.27 9.11 16.26C9.03 16.25 8.95 16.19 8.86 16.19C8.76 16.18 8.66 16.19 8.55 16.23C8.44 16.28 8.31 16.36 8.18 16.46C8.05 16.56 7.91 16.70 7.80 16.84C7.68 16.98 7.57 17.15 7.49 17.29C7.41 17.44 7.36 17.58 7.33 17.70C7.31 17.82 7.32 17.92 7.34 18.01C7.36 18.11 7.43 18.16 7.45 18.25C7.48 18.34 7.49 18.44 7.48 18.54C7.48 18.65 7.47 18.76 7.43 18.89C7.40 19.02 7.34 19.17 7.26 19.32C7.19 19.47 7.08 19.63 6.98 19.78C6.88 19.93 6.75 20.08 6.64 20.20C6.52 20.33 6.40 20.43 6.29 20.51C6.17 20.59 6.07 20.64 5.97 20.68C5.87 20.72 5.77 20.75 5.68 20.75C5.58 20.75 5.48 20.68 5.38 20.68C5.27 20.68 5.16 20.68 5.05 20.73C4.94 20.77 4.82 20.85 4.72 20.95C4.61 21.06 4.49 21.20 4.41 21.34C4.32 21.48 4.25 21.65 4.20 21.79C4.16 21.93 4.14 22.08 4.15 22.20C4.16 22.32 4.20 22.42 4.25 22.51C4.30 22.60 4.38 22.66 4.45 22.75C4.52 22.84 4.61 22.95 4.66 23.06C4.72 23.17 4.77 23.29 4.79 23.41C4.82 23.54 4.82 23.68 4.79 23.81C4.77 23.94 4.72 24.09 4.65 24.21C4.58 24.34 4.49 24.46 4.39 24.56C4.29 24.65 4.17 24.73 4.06 24.78C3.94 24.83 3.81 24.85 3.69 24.87C3.56 24.88 3.43 24.87 3.31 24.87C3.19 24.86 3.09 24.83 2.98 24.85C2.86 24.87 2.74 24.91 2.62 24.99C2.50 25.08 2.37 25.21 2.25 25.37C2.13 25.53 2.01 25.74 1.91 25.94C1.82 26.14 1.74 26.37 1.69 26.56C1.65 26.76 1.63 26.95 1.64 27.10C1.65 27.25 1.70 27.37 1.75 27.47C1.81 27.58 1.91 27.63 1.97 27.72C2.04 27.81 2.11 27.91 2.16 28.02C2.21 28.13 2.26 28.25 2.28 28.38C2.29 28.52 2.29 28.68 2.27 28.83C2.24 28.99 2.19 29.17 2.13 29.33C2.07 29.48 1.98 29.65 1.89 29.78C1.80 29.91 1.69 30.03 1.58 30.12C1.47 30.21 1.36 30.26 1.24 30.31C1.13 30.36 0.99 30.38 0.90 30.40C0.81 30.43 0.79 30.42 0.73 30.47C0.66 30.51 0.60 30.56 0.53 30.66C0.46 30.75 0.38 30.89 0.31 31.04C0.23 31.19 0.15 31.39 0.09 31.56C0.03 31.74 -0.03 31.95 -0.07 32.11C-0.10 32.28 -0.13 32.44 -0.13 32.56C-0.14 32.68 -0.12 32.77 -0.10 32.84C-0.07 32.91 -0.02 32.97 -0.00 33.00C-0.03 32.96 -0.13 32.88 -0.20 32.78C-0.27 32.69 -0.34 32.59 -0.42 32.45C-0.49 32.32 -0.58 32.14 -0.65 31.96C-0.73 31.78 -0.82 31.55 -0.89 31.35C-0.97 31.14 -1.04 30.92 -1.09 30.73C-1.15 30.54 -1.19 30.35 -1.21 30.20C-1.24 30.05 -1.25 29.93 -1.25 29.82C-1.25 29.71 -1.28 29.62 -1.23 29.54C-1.18 29.46 -1.02 29.41 -0.94 29.32C-0.85 29.23 -0.78 29.14 -0.73 29.02C-0.69 28.90 -0.67 28.76 -0.68 28.61C-0.69 28.47 -0.73 28.30 -0.79 28.16C-0.85 28.02 -0.94 27.87 -1.03 27.76C-1.13 27.65 -1.24 27.57 -1.36 27.51C-1.47 27.46 -1.59 27.45 -1.71 27.45C-1.83 27.44 -1.94 27.51 -2.07 27.50C-2.20 27.49 -2.36 27.46 -2.50 27.41C-2.64 27.36 -2.78 27.30 -2.92 27.21C-3.06 27.11 -3.20 26.98 -3.32 26.82C-3.44 26.67 -3.55 26.48 -3.64 26.30C-3.73 26.11 -3.80 25.90 -3.85 25.72C-3.89 25.53 -3.90 25.34 -3.89 25.18C-3.88 25.01 -3.83 24.87 -3.78 24.73C-3.73 24.59 -3.63 24.44 -3.57 24.35C-3.52 24.26 -3.47 24.24 -3.44 24.17C-3.41 24.10 -3.38 24.01 -3.38 23.91C-3.38 23.81 -3.40 23.68 -3.44 23.55C-3.48 23.42 -3.55 23.26 -3.62 23.13C-3.70 23.00 -3.79 22.86 -3.88 22.76C-3.97 22.66 -4.06 22.57 -4.15 22.52C-4.24 22.46 -4.32 22.44 -4.40 22.43C-4.48 22.42 -4.54 22.46 -4.62 22.45C-4.70 22.45 -4.79 22.43 -4.88 22.40C-4.97 22.37 -5.06 22.33 -5.16 22.27C-5.25 22.20 -5.35 22.11 -5.44 22.01C-5.53 21.91 -5.62 21.78 -5.70 21.66C-5.78 21.54 -5.85 21.39 -5.90 21.27C-5.95 21.14 -5.99 21.02 -6.00 20.91C-6.02 20.80 -6.01 20.70 -6.00 20.61C-5.99 20.52 -5.97 20.44 -5.94 20.36C-5.90 20.27 -5.82 20.20 -5.80 20.10C-5.77 19.99 -5.75 19.88 -5.78 19.74C-5.80 19.59 -5.86 19.42 -5.94 19.24C-6.02 19.07 -6.15 18.86 -6.27 18.68C-6.40 18.51 -6.56 18.33 -6.70 18.20C-6.84 18.07 -6.99 17.96 -7.11 17.90C-7.24 17.83 -7.36 17.82 -7.46 17.81C-7.57 17.81 -7.65 17.85 -7.75 17.87C-7.85 17.89 -7.95 17.91 -8.06 17.92C-8.16 17.92 -8.27 17.92 -8.37 17.89C-8.48 17.86 -8.59 17.80 -8.69 17.74C-8.79 17.67 -8.90 17.57 -8.98 17.48C-9.06 17.38 -9.14 17.26 -9.19 17.15C-9.24 17.04 -9.27 16.92 -9.28 16.81C-9.29 16.71 -9.27 16.60 -9.25 16.50C-9.23 16.40 -9.18 16.29 -9.16 16.20C-9.13 16.12 -9.09 16.08 -9.08 16.00C-9.08 15.92 -9.08 15.83 -9.11 15.73C-9.15 15.62 -9.21 15.50 -9.29 15.37C-9.38 15.25 -9.49 15.11 -9.61 14.99C-9.72 14.87 -9.86 14.75 -9.98 14.66C-10.10 14.58 -10.22 14.51 -10.33 14.47C-10.43 14.43 -10.51 14.43 -10.59 14.44C-10.67 14.44 -10.77 14.49 -10.80 14.50C-10.79 14.47 -10.77 14.39 -10.73 14.32C-10.70 14.26 -10.66 14.20 -10.60 14.13C-10.54 14.06 -10.46 13.98 -10.38 13.90C-10.29 13.83 -10.18 13.75 -10.08 13.67C-9.98 13.60 -9.86 13.53 -9.76 13.47C-9.66 13.42 -9.56 13.37 -9.47 13.34C-9.38 13.31 -9.31 13.30 -9.24 13.29C-9.17 13.28 -9.12 13.26 -9.05 13.29C-8.98 13.32 -8.90 13.42 -8.81 13.47C-8.72 13.51 -8.62 13.55 -8.52 13.55C-8.41 13.56 -8.29 13.53 -8.17 13.49C-8.05 13.44 -7.92 13.36 -7.82 13.28C-7.71 13.19 -7.61 13.08 -7.54 12.97C-7.48 12.86 -7.43 12.75 -7.41 12.64C-7.40 12.54 -7.41 12.43 -7.44 12.34C-7.47 12.24 -7.54 12.17 -7.57 12.07C-7.60 11.96 -7.63 11.82 -7.64 11.69C-7.65 11.56 -7.65 11.43 -7.62 11.29C-7.59 11.16 -7.54 11.01 -7.46 10.88C-7.38 10.75 -7.27 10.61 -7.16 10.49C-7.04 10.38 -6.90 10.27 -6.77 10.19C-6.63 10.11 -6.49 10.05 -6.35 10.02C-6.22 9.99 -6.08 9.99 -5.95 10.00C-5.82 10.01 -5.68 10.04 -5.57 10.07C-5.46 10.10 -5.39 10.17 -5.29 10.19C-5.19 10.21 -5.09 10.22 -4.97 10.19C-4.86 10.17 -4.73 10.11 -4.61 10.02C-4.49 9.94 -4.36 9.82 -4.26 9.69C-4.16 9.57 -4.06 9.42 -4.00 9.29C-3.94 9.15 -3.91 9.01 -3.90 8.89C-3.90 8.78 -3.93 8.67 -3.97 8.58C-4.00 8.48 -4.09 8.40 -4.13 8.32C-4.18 8.24 -4.21 8.18 -4.23 8.10C-4.25 8.02 -4.27 7.94 -4.27 7.85C-4.27 7.76 -4.25 7.67 -4.22 7.58C-4.19 7.49 -4.14 7.39 -4.08 7.31C-4.02 7.23 -3.95 7.14 -3.87 7.08C-3.79 7.02 -3.71 6.98 -3.63 6.94C-3.54 6.91 -3.46 6.90 -3.38 6.90C-3.30 6.90 -3.23 6.90 -3.13 6.92C-3.03 6.93 -2.91 6.99 -2.79 7.00C-2.67 7.00 -2.54 6.99 -2.42 6.94C-2.29 6.88 -2.14 6.78 -2.02 6.66C-1.89 6.54 -1.75 6.36 -1.65 6.19C-1.55 6.03 -1.46 5.82 -1.41 5.65C-1.35 5.48 -1.33 5.30 -1.34 5.16C-1.35 5.02 -1.40 4.90 -1.46 4.79C-1.51 4.69 -1.61 4.62 -1.69 4.53C-1.76 4.43 -1.85 4.35 -1.92 4.25C-1.99 4.16 -2.05 4.06 -2.08 3.96C-2.12 3.86 -2.13 3.74 -2.13 3.64C-2.12 3.53 -2.09 3.42 -2.04 3.33C-1.99 3.23 -1.92 3.14 -1.84 3.07C-1.75 3.00 -1.65 2.95 -1.55 2.92C-1.44 2.89 -1.33 2.88 -1.21 2.87C-1.10 2.87 -0.94 2.90 -0.85 2.90C-0.77 2.90 -0.75 2.91 -0.69 2.88C-0.63 2.86 -0.57 2.83 -0.50 2.76C-0.43 2.70 -0.36 2.60 -0.29 2.50C-0.22 2.39 -0.14 2.25 -0.08 2.11C-0.02 1.98 0.03 1.83 0.07 1.71C0.10 1.58 0.12 1.46 0.13 1.37C0.13 1.27 0.11 1.20 0.09 1.14C0.07 1.08 0.02 1.02 0.00 1.00Z" fill="#ff7655" stroke="#536878" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"></path></g></g>`;
const setRot=r=>{S.rot=((r+180)%360+360)%360-180;dirty=true;readout()};
const dialTo=(e,snap)=>{const r=D.getBoundingClientRect(),a=Math.atan2(e.clientX-r.left-r.width/2,-(e.clientY-r.top-r.height/2))/rad;stopMove();
  if(snap){const b=Math.round(a/45)*45;go(S,'rot',S.rot+wrap(b-S.rot),600)}else setRot(a)};
let dd=null;D.addEventListener('pointerdown',e=>{dd=[e.clientX,e.clientY,0];D.setPointerCapture(e.pointerId)});
D.addEventListener('pointermove',e=>{if(dd&&(dd[2]||Math.hypot(e.clientX-dd[0],e.clientY-dd[1])>6)){dd[2]=1;dialTo(e)}});
D.addEventListener('pointerup',e=>{if(dd&&!dd[2])dialTo(e,1);dd=null});D.addEventListener('pointercancel',()=>dd=null);
const presenting=f=>{const k=[[-45,13.5],[0,11.5],[25,10.5],[50,9.5]];for(let i=0;i<3;i++)if(f<=k[i+1][0])return mix(k[i][1],k[i+1][1],(f-k[i][0])/(k[i+1][0]-k[i][0]));return 9.5};
// Two gates measured on this model, in cm: l/r = widest points side to side, f/b = front and back. The gate shown is the next one the widest part of the head has to pass.
const GATE=[{n:'the brim',s:'Brim',l:V(6.9,5.2,-5.4),r:V(-6.9,5.2,-5.4),f:V(0,.45,-3.98),b:V(0,11.1,-8.15)},{n:'the spines',s:'Spines',l:V(5.35,2.14,-11.7),r:V(-5.35,2.14,-11.7),f:V(0,-1.3,-4.2),b:V(0,4.6,-16.9)}];
for(const g of GATE){g.tr=g.l.distanceTo(g.r);g.ap=g.f.distanceTo(g.b);g.c=g.l.clone().add(g.r).multiplyScalar(.5);g.A=g.f.clone().sub(g.b).normalize()}
function fit(){const g=GATE[S.st<-1.5?0:1],L=presenting(S.fl),B=9.5+Math.abs(S.ti)/22*.9,r=S.rot*rad;let gap=9;
  for(let i=0;i<36;i++){const a=i*5*rad;gap=Math.min(gap,Math.hypot(g.ap*Math.cos(a),g.tr*Math.sin(a))-Math.hypot(L*Math.cos(a-r),B*Math.sin(a-r)))}
  return{g,L,B,gap,hx:Math.hypot(L*Math.sin(r),B*Math.cos(r)),ha:Math.hypot(L*Math.cos(r),B*Math.sin(r)),col:g=>g>.75?'#37b05c':g>=0?'#f2b21b':'#ff6a45'}}
/* Dimension lines, like on an architect's plan */
let hits=[],hov='';
const nearLine=(e,d)=>{const b=cv.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let id='';for(const h of hits){const vx=h.q[0]-h.p[0],vy=h.q[1]-h.p[1],t=clamp(((x-h.p[0])*vx+(y-h.p[1])*vy)/(vx*vx+vy*vy),0,1),k=Math.hypot(h.p[0]+t*vx-x,h.p[1]+t*vy-y);if(k<d){d=k;id=h.id}}return id};
const hover=id=>{if(id!=hov){hov=id;dirty=true}};
function measures(){hits=[];const el=$('dims'),show=S.mea>.5&&!mv&&O.dist<130;$('keyM').hidden=!show;if(!show){el.innerHTML='';return}
  const F=fit(),{g}=F,sm=W<560,px=v=>{const q=P.localToWorld(v.clone()).project(cam);return[(q.x+1)/2*W,(1-q.y)/2*H]},f1=p=>p.map(n=>n.toFixed(1));
  let s='';const ln=(p,q,c,w,x='')=>s+=`<path d="M${f1(p)}L${f1(q)}" stroke="${c}" stroke-width="${w}" ${x}/>`,
    dots=(p,q,w)=>{for(const[c,k]of[['#2f3f4c',w+2],['#ffffff',w]])ln(p,q,c,k,'stroke-dasharray="0.1 7" stroke-linecap="round"')},
    say=(x,y,t,z)=>s+=`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${z}">${t}</text>`;
  const line=(id,p,q,len,head)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<W*.09)return false;hits.push({id,p,q});const on=hov==id,u=[(q[0]-p[0])/l,(q[1]-p[1])/l],n=[-u[1],u[0]],
      cap=(c,k,col,w)=>{const a=[c[0]-n[0]*k,c[1]-n[1]*k],b=[c[0]+n[0]*k,c[1]+n[1]*k];ln(a,b,'#2f3f4c',w+2);ln(a,b,col,w)},m=t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
    dots(p,q,on?5:3.6);cap(p,8,'#ffffff',2);cap(q,8,'#ffffff',2);
    if(head)for(const e of[-1,1])cap(m(.5+e*head/len/2),6,F.col(len-head),3.5);   // where the head's edges fall on this line
    say(q[0]+u[0]*15,q[1]+u[1]*15+5,id,15);                                      // its letter in the map key
    if(on){const c=m(head?.5:.3);say(clamp(c[0]+n[0]*26,34,W-34),clamp(c[1]+n[1]*26+6,sm?112:20,H-70),len.toFixed(1)+' cm',18)}return true};
  // on the head: ear to ear (A), and front to back at this chin tuck (B)
  const t=headG.userData,c=headG.position.clone().addScaledVector(t.T,3.2),across=(id,d,len)=>line(id,px(c.clone().addScaledVector(d,-len/2)),px(c.clone().addScaledVector(d,len/2)),len);
  // the pelvis: drawn beside the bones, with lines leading back to where it is measured
  const beside=(id,A,B,dir,off,len,head)=>{const o=dir.clone().multiplyScalar(off),a=px(A.clone().add(o)),b=px(B.clone().add(o));if(line(id,a,b,len,head)){dots(px(A),a,1.8);dots(px(B),b,1.8)}};
  beside('C',g.r,g.l,g.A,sm?10.5:12.2,g.tr,F.hx);beside('D',g.f,g.b,V(-1,0,0),sm?11.6:13.2,g.ap,F.ha);across('A',t.side,9.5);across('B',t.dir,F.L);
  el.innerHTML=s;
  const v={A:9.5,B:F.L,C:g.tr,D:g.ap};for(const k in v){const r=$('k'+k);r.lastElementChild.textContent=v[k].toFixed(1)+' cm';r.classList.toggle('on',hov==k)}}
function readout(){
  const n=NAMES[idx()],F=fit(),{g,L,gap}=F;
  $('pos').textContent=n[0];$('posw').textContent=n[1];
  $('dh').setAttribute('transform',`rotate(${S.rot})`);D.querySelectorAll('text').forEach((t,i)=>t.classList.toggle('on',i==idx()));
  $('fitT').textContent=gap>.75?'Room to turn':gap>=0?'Snug':'Tight';$('fitB').style.width=clamp((gap+2.5)/4*100,4,100)+'%';
  $('fitB').style.background=F.col(gap);
  $('fitP').textContent=`${S.st<-1.5?'At':'Coming up to'} ${g.n}: ${F.ha-g.ap>F.hx-g.tr?g.ap.toFixed(1)+' cm front to back':g.tr.toFixed(1)+' cm across'}. The head is 9.5 cm ear to ear and ${L.toFixed(1)} cm front to back.`+(gap<0?(S.fl<30?' Tuck the chin.':' Correct the asynclitism or the spin.'):'');
  const st=Math.round(S.st),set=(i,v,t)=>{if(document.activeElement!=$('r'+i)||tw['s'+KEY[i]]||grab)$('r'+i).value=v;$('o'+i).textContent=t};
  set('Rot',S.rot,n[0]);set('St',S.st,`Station ${st>0?'+':st<0?'−':''}${Math.abs(st)}`);
  set('Fl',S.fl,S.fl>33?'Well tucked':S.fl>12?'Partly tucked':S.fl>-15?'Straight up':'Brow first');set('Ti',S.ti,Math.abs(S.ti)<4?'Synclitic (level)':Math.abs(S.ti)>12?'Asynclitic':'Slightly asynclitic')}
const KEY={Rot:'rot',St:'st',Fl:'fl',Ti:'ti'};
for(const i in KEY)$('r'+i).addEventListener('input',e=>{stopMove();delete tw['s'+KEY[i]];S[KEY[i]]=+e.target.value;dirty=true;readout()});
const PRE=[['Posterior, chin up',{rot:180,st:-2,fl:-2,ti:0}],['Sideways and stuck',{rot:90,st:0,fl:8,ti:0}],['Asynclitic',{rot:70,st:-1,fl:35,ti:19}],['Easy fit',{rot:0,st:1,fl:50,ti:0}]];
const to=(o,ms)=>{for(const k in o)go(S,k,k=='rot'?S.rot+wrap(o[k]-S.rot):o[k],ms)};
$('chips').innerHTML=PRE.map((p,i)=>`<button data-i="${i}">${p[0]}</button>`).join('');
$('chips').onclick=e=>{const b=e.target.closest('button');if(b){stopMove();to(PRE[b.dataset.i][1],900)}};

/* ---------- the three moves ---------- */
const base0={open:0,lig:0,floorA:0,ligA:0,jig:0,breath:0,drop:0,clothA:0,floor:0,bed:0,side:0};
const MOVES=[
 {n:'Shake the apple tree',d:'Jiggle the buttocks so tight muscles let go',cam:{yaw:-58,pit:15,dist:250,t:[4,-12,10]},near:{yaw:-64,pit:-4,dist:100,t:[0,2,-2]},src:['Spinning Babies: when not to use a technique','https://spinningbabies.com/?p=39663'],
  how:['On hands and knees, or leaning forward on a bed or ball.','A helper wraps a shawl (rebozo) snugly around the buttocks and jiggles in small, quick, even shakes. Hands work too.','In labor, jiggle through contractions. One UK hospital leaflet suggests 10 to 20 minutes, or as long as it feels good.','Keep it on the buttocks and thighs, away from the belly.'],
  stop:['There is, or has been, any bleeding in this pregnancy','You’re in the first trimester','Labor is preterm','You’ve had several losses or a very early birth'],
  s:[['She starts on all fours on the bed, so her belly hangs forward off her spine. This baby faces her front with the chin up and sits high.',{rot:150,st:-3,fl:10,ti:6,...base0,floorA:1,bed:1},['kneel','hk'],'wide'],
   ['A helper wraps the cloth around her buttocks and holds one end in each hand.',{clothA:1},['hk'],'wide'],
   ['One hand pulls up as the other lets down, quick and small. The buttocks jiggle and the tight muscles start to let go.',{jig:1},['hk'],'wide'],
   ['Look closer: the pelvic floor softens from red to pale, and the baby wriggles with each shake. The shaking doesn’t push the baby into place.',{jig:1,open:.6,rot:120,fl:24,ti:0},['hk'],'near'],
   ['The hope: with more give around it, the baby tucks the chin, starts to turn and settles lower.',{jig:0,clothA:0,open:.5,rot:80,fl:44,st:-1.6},['hk'],'near']]},
 {n:'Forward-leaning inversion',d:'Hips above head for three breaths',cam:{yaw:-64,pit:12,dist:275,t:[4,-24,14]},near:{yaw:-72,pit:4,dist:104,t:[0,-3,0]},src:['Spinning Babies: Forward-Leaning Inversion','https://spinningbabies.com/?p=84079'],
  how:['In labor, as shown: on all fours on a hospital bed with the foot section lowered and a helper beside you. Hold for one contraction.','In pregnancy: kneel at the edge of a stable couch, about knee high, and lower your hands to the floor one at a time. Then rest on your forearms.','Tuck your chin and let your head hang. It shouldn’t touch the floor.','In pregnancy, hold about 30 seconds (three breaths), once a day.','Come up the same way, kneel tall for two breaths, then sit back on your heels.'],
  stop:['You have high blood pressure or a raised stroke risk','There is bleeding or a known placenta problem','You have glaucoma, very high amniotic fluid or a growth-restricted baby','You’ve just eaten, or have heartburn','You have belly pain with no known cause, or the baby’s movements are suddenly frantic','Your shoulders are weak or you’ve had recent surgery'],
  s:[['She starts on all fours, facing the foot of the bed. This baby is posterior with the chin up. The pink bands hold the lower womb to the sacrum, drawn twisted.',{rot:-140,st:-2,fl:6,ti:0,...base0,bed:1,ligA:1},['kneel','hk'],'wide'],
   ['The foot of the bed goes down. She lowers her hands, then her forearms, and lets her head hang. Her hips stay high over her knees.',{drop:1},['reach','fli'],'wide',4200],
   ['Look closer: the womb now hangs toward her chest. The bands lengthen and untwist, and the head lifts back out of the brim.',{breath:1,lig:1,st:-4.4},['fli'],'near',4200],
   ['With more room low in the womb, the baby tucks the chin and begins to turn. She holds for about three breaths, or one contraction.',{fl:46,rot:-85},['fli'],'near',4200],
   ['She comes back up to all fours. The hope is that the baby drops in tucked and keeps turning toward the front.',{breath:0,drop:0,st:-1.2,rot:-45,fl:48},['reach','hk'],'wide',4200]]},
 {n:'Side-lying release',d:'Let the top leg hang, on both sides',cam:{yaw:24,pit:22,dist:290,t:[-14,-14,6]},near:{yaw:16,pit:8,dist:100,t:[0,2,2]},src:['Spinning Babies: Side-lying Release','https://www.spinningbabies.com/?p=84099'],
  how:['Lie on your side about 2 inches from the edge of a firm bed, with your neck straight on a pillow.','A helper stands in front and holds your top hip stacked over the lower one the whole time.','Straighten the lower leg. Lift the top leg over it and let it hang.','Hold about 2½ minutes. In labor, three contractions.','Always do the other side too, within a few minutes.'],
  stop:['Your joints are very loose, or you have Ehlers-Danlos','You have bad pubic joint, back or pelvic pain','You’ve had a serious back injury, or recent hip surgery','There is bleeding that isn’t normal labor show','Your helper can’t hold you safely','Labor is already moving well'],
  s:[['She lies on her side at the edge of the bed, hips stacked. This head is sideways, asynclitic, and paused at the level of the spines. The coral hammock is the pelvic floor.',{rot:92,st:-.2,fl:22,ti:19,...base0,side:1,floorA:1},['sit','slrA'],'wide'],
   ['She lifts the top leg and lets it hang over the edge. A helper (not drawn) keeps her hips stacked.',{},['slrB','slr'],'wide',3600],
   ['Look closer: the weight of the leg gives a slow stretch. The pelvis opens slightly and the head starts to come level.',{breath:1,open:.6,ti:10},['slr'],'near',4000],
   ['She sits up, lies down on the other side and does the same. Doing both evens out the pelvic floor.',{breath:0,open:1,ti:3,fl:36},['slrA','sit','slrA2','slrB2','slr2'],'wide',7000],
   ['The hope: the head is synclitic again, turns its back to her front, and moves down.',{breath:1,ti:0,rot:8,fl:48,st:1.4},['slr2'],'near',4200]]}];
$('picks').innerHTML=MOVES.map((m,i)=>`<button data-i="${i}"><b>${m.n}</b><span>${m.d}</span><i>Watch</i></button>`).join('');
$('picks').onclick=e=>{const b=e.target.closest('button');if(b)openMove(+b.dataset.i)};
function openMove(i){mv=MOVES[i];$('inl').hidden=false;bones(1);tip=0;setMea(false);$('picks').hidden=true;$('mv').hidden=false;$('pMov').scrollTop=0;$('mvT').textContent=mv.n;$('hint').style.opacity=0;
  $('how').innerHTML=mv.how.map(x=>`<li>${x}</li>`).join('');$('stop').innerHTML=mv.stop.map(x=>`<li>${x}</li>`).join('');$('src').textContent=mv.src[0];$('src').href=mv.src[1];
  $('dots').innerHTML=mv.s.map(()=>'<i></i>').join('');playing=true;step=0;goStep(0)}
function camTo(v,ms){off={yaw:0,pit:0};base=null;go(O,'yaw',O.yaw+wrap(v.yaw-O.yaw),ms);go(O,'pit',v.pit,ms);go(O,'dist',v.dist,ms);O.tA=O.t.clone();O.tB=V(...v.t);O.m=0;go(O,'m',1,ms);for(const b of $('views').children)b.setAttribute('aria-pressed',false)}
function goStep(i){clearTimeout(timer);const from=step;step=i;const[c,s,list,v,ms=2600]=mv.s[i];
  const full={};for(let k=0;k<=i;k++)Object.assign(full,mv.s[k][1]);to(full,ms);
  if(i&&i!=from+1){now=copyPose(PO[mv.s[i-1][2].at(-1)]);chain=null}                       // jumped: begin where the step before ended
  if(!i){now=copyPose(PO[list[0]]);chain=null;for(const k of['bed','side','floor','drop','clothA']){delete tw['s'+k];S[k]=full[k]}}
  moveTo(list.length>1&&!i?list.slice(1):list,ms);
  show('body',1);show('mom',1);camTo(v=='wide'?mv.cam:mv.near,1600);
  $('cap').innerHTML=`<b>Step ${i+1} of ${mv.s.length}</b>${c}`;[...$('dots').children].forEach((d,k)=>d.classList.toggle('on',k<=i));
  $('bPrev').disabled=!i;$('bNext').disabled=i==mv.s.length-1;label();if(playing)timer=setTimeout(next,ms+5200)}
function next(){if(step<mv.s.length-1)goStep(step+1);else{playing=false;label()}}
const label=()=>$('bGo').textContent=playing?'Pause':step==mv.s.length-1?'Play again':'Play';
$('bGo').onclick=()=>{if(playing){playing=false;clearTimeout(timer);label()}else{playing=true;step==mv.s.length-1?goStep(0):goStep(step+1)}};
$('bPrev').onclick=()=>{playing=false;goStep(Math.max(0,step-1))};$('bNext').onclick=()=>{playing=false;goStep(Math.min(mv.s.length-1,step+1))};
function stopMove(){if(!mv)return;playing=false;clearTimeout(timer);label();for(const k in tw)if(/^s(rot|st|fl|ti)$/.test(k))delete tw[k]}
function closeMove(quiet){if(!mv)return;stopMove();mv=null;$('inl').hidden=true;bones(0);$('picks').hidden=false;$('mv').hidden=true;to({...base0,floor:1},600);now=copyPose(PO.stand);chain=null;pose='stand';for(const k of['mom','clothA']){delete tw['s'+k];S[k]=0}if(quiet!==1)setView('below')}
$('bBack').onclick=closeMove;
const TABS=['Pos','Mov','About'];function tab(k){for(const t of TABS){$('t'+t).setAttribute('aria-selected',t==k);$('t'+t).tabIndex=t==k?0:-1;$('p'+t).hidden=t!=k}if(k=='Pos')closeMove()}
for(const t of TABS){$('t'+t).onclick=()=>tab(t);$('t'+t).onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){const n=TABS[(TABS.indexOf(t)+d+3)%3];tab(n);$('t'+n).focus()}}}

const small=matchMedia('(max-width:899px),(max-height:480px)'),putKey=()=>small.matches?$('pPos').insertBefore($('key'),$('pPos').children[1]):$('stage').append($('key'));small.addEventListener('change',putKey);putKey();

/* ---------- go ---------- */
size();setView('below',0);O.t.copy(O.tB);readout();$('wait').hidden=true;requestAnimationFrame(frame);setTimeout(()=>$('hint').style.opacity=0,9000);
window.demo={S,O,hits:()=>hits,setView,openMove,goStep,tab,settle(){for(const id in tw){tw[id].t0=-1e9}playing=false;clearTimeout(timer);frameOnce()}};
function frameOnce(){const n=performance.now();for(const id in tw){const w=tw[id];w.o[w.k]=w.b;delete tw[id]}if(chain)chain.ms=0;stepPose(n);if(S.jig)clock=.08;readout();draw()}
}
}
