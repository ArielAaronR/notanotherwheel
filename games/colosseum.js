{
const $=id=>document.getElementById(id), cv=$('cv'), ctx=cv.getContext('2d'), TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rnd=(a=1,b=0)=>b+Math.random()*(a-b), lerp=(a,b,t)=>a+(b-a)*t;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const MAX=1000, KEY='gladiators-v1';
const SAMPLE='Marcus,Flavia,Brutus,Octavia,Cassius,Livia,Spartacus,Drusilla,Titus,Aurelia,Nero,Valeria'.split(',').join('\n');
// saved: text = the name box, dur = seconds, log = finished rounds
const st={text:SAMPLE,dur:30,log:[],sound:true,vol:.8,drums:true};

/* ---------- names ---------- */
function parse(t){
  let a=t.split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  if(a.length===1&&/[,;]/.test(a[0]))a=a[0].split(/[,;]/).map(x=>x.trim()).filter(Boolean);
  return a;
}
const names=()=>parse(st.text);
// unbiased random integer below n
function pick(n){const lim=Math.floor(2**32/n)*n,b=new Uint32Array(1);do crypto.getRandomValues(b);while(b[0]>=lim);return b[0]%n}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=pick(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}

/* ---------- sound (all synthesised, no audio files) ---------- */
let ac,master,hall,crowdGain,crowdHi,noise,claps,nextBeat=0,beat=0,lastTick=99,duelled=false;const gate={};
const every=(k,ms)=>{const n=performance.now();if(n-(gate[k]||0)<ms)return false;gate[k]=n;return true}; // stops big fights piling up
const level=()=>st.sound?Math.pow(st.vol,1.5)*1.1:0;
function buffer(sec,fn){const b=ac.createBuffer(1,ac.sampleRate*sec|0,ac.sampleRate);fn(b.getChannelData(0),ac.sampleRate);return b}
function audio(){
  if(ac){if(ac.state!=='running')ac.resume?.();return}
  try{
    ac=new (window.AudioContext||window.webkitAudioContext)();
    master=ac.createGain();master.gain.value=level();const lim=ac.createDynamicsCompressor();lim.threshold.value=-12;lim.ratio.value=8;lim.attack.value=.003;lim.release.value=.18;const out=ac.createGain();out.gain.value=.78;master.connect(lim).connect(out).connect(ac.destination);
    noise=buffer(3,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
    // stone arena echo
    hall=ac.createConvolver();hall.buffer=buffer(1.5,d=>{for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3.2)});const wet=ac.createGain();wet.gain.value=.32;hall.connect(wet).connect(master);
    claps=buffer(5,(d,r)=>{for(let c=0;c<1500;c++){const at=Math.random()*(d.length-900)|0,v=rnd(.32,.06),l=rnd(.006,.002)*r;for(let i=0;i<900;i++)d[at+i]+=(Math.random()*2-1)*v*Math.exp(-i/l)}});
    const bed=(f,q)=>{const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;s.loop=true;b.type='bandpass';b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(master);s.start(0,Math.random()*2);return g};
    crowdGain=bed(520,.7);crowdHi=bed(1500,.9);
  }catch{ac=null}
}
const on=()=>ac&&st.sound&&st.vol>0;
function env(vol,len,at,atk=.004,echo=true){const g=ac.createGain(),t=ac.currentTime+at;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+atk);g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(len,atk+.01));g.connect(master);if(echo)g.connect(hall);return[g,t]}
function tone(type,f0,f1,len,vol,at=0,atk,echo){
  if(!on())return;const [g,t]=env(vol,len,at,atk,echo),o=ac.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);o.connect(g);o.start(t);o.stop(t+len+.03);
}
function hiss(type,f0,f1,q,len,vol,at=0,atk,echo,src=noise){
  if(!on())return;const [g,t]=env(vol,len,at,atk,echo),s=ac.createBufferSource(),b=ac.createBiquadFilter();s.buffer=src;b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f0,t);b.frequency.exponentialRampToValueAtTime(f1,t+len);s.connect(b).connect(g);s.start(t,Math.random()*1.2);s.stop(t+len+.03);
}
// a crowd of voices: detuned buzzes shaped by a vowel
function voices(n,lo,hi,bend,len,vol,vowel=700,at=0){
  if(!on())return;const [g,t]=env(vol,len,at,len*.18),b=ac.createBiquadFilter();b.type='bandpass';b.frequency.value=vowel;b.Q.value=.9;b.connect(g);
  for(let i=0;i<n;i++){const o=ac.createOscillator(),f=rnd(hi,lo),d=rnd(.12);o.type='sawtooth';o.frequency.setValueAtTime(f,t+d);o.frequency.linearRampToValueAtTime(f*bend*rnd(1.05,.95),t+len);o.connect(b);o.start(t+d);o.stop(t+len+.03)}
}
function metal(f,len,vol,at=0){[[1,1],[2.76,.6],[5.4,.35],[8.9,.16]].forEach(([r,v])=>tone(r<3?'triangle':'sine',f*r,f*r*.985,len/Math.sqrt(r),vol*v,at,.001));hiss('highpass',4200,3000,.5,.045,vol*1.3,at,.001)}
function clang(kind=0){ // blade on blade, blade on shield, spear on shield
  if(!every('clang',65))return;const r=Math.random();
  if(kind%2||r<.3){tone('triangle',rnd(250,190),110,.13,.32,0,.001);hiss('bandpass',900,500,1.4,.09,.35,0,.001);metal(rnd(620,480),.16,.06)}
  else metal(rnd(1250,720),rnd(.42,.2),.17);
}
const whoosh=(v=.11)=>{if(every('whoosh',90))hiss('bandpass',500,2100,1.6,.2,v,0,.09,false)};
function drop(big){if(!every('drop',75))return;
  tone('sine',135,42,.3,.6,0,.002);hiss('lowpass',700,120,.6,.28,.4,.02,.004);[.1,.17,.26].forEach(a=>metal(rnd(1500,700),.12,.045,a+rnd(.03)));
  if(every('ooh',900))voices(big?12:7,150,330,.72,big?1.1:.75,big?.3:.17,640)}
const drum=(at=0,v=.8)=>{tone('sine',125,48,.38,v,at,.002);hiss('lowpass',900,200,.7,.07,v*.45,at,.001)};
const rim=(at,v)=>{tone('triangle',330,190,.07,v,at,.001);hiss('bandpass',1800,1200,1,.05,v*.6,at,.001)};
function brass(f,at,len,v=.1){for(const [r,k] of[[1,1],[1.004,.8],[2,.3],[.5,.5]]){if(!on())return;const [g,t]=env(v*k,len,at,.03),o=ac.createOscillator(),b=ac.createBiquadFilter();o.type='sawtooth';o.frequency.value=f*r;b.type='lowpass';b.frequency.setValueAtTime(f*1.5,t);b.frequency.linearRampToValueAtTime(f*5,t+.07);b.frequency.linearRampToValueAtTime(f*2.4,t+len);o.connect(b).connect(g);o.start(t);o.stop(t+len+.03)}}
const horn=()=>{[[294,0,.2],[294,.2,.2],[440,.4,.75]].forEach(a=>brass(...a));roar(1.6,.3)};
const roar=(len,v)=>{voices(14,170,420,1.25,len,v,950);hiss('bandpass',700,1300,.6,len,v*.8,0,len*.2)};
const gong=()=>{[[98,3.2,.4],[147,2.6,.2],[233,2,.14],[371,1.5,.09],[588,.9,.05]].forEach(([f,l,v])=>tone('sine',f,f*.99,l,v,0,.006));hiss('bandpass',1200,400,.7,.9,.12,0,.01)};
const tick=n=>{tone('triangle',n===1?1175:880,n===1?1170:876,.22,.24,0,.002);drum(0,.45)};
function fanfare(){
  [[392,0,.17],[392,.18,.17],[392,.36,.17],[523,.54,.42],[392,.98,.2],[523,1.2,.26],[659,1.48,1.5]].forEach(([f,a,l])=>{brass(f,a,l,.11);brass(f*.75,a,l,.05)});
  for(const a of[0,.54,1.2,1.48])drum(a,.6);roar(3.4,.42);voices(12,220,520,.9,2.2,.2,1100,1.5);
  hiss('bandpass',2000,1700,.35,4.6,.75,.5,.5,false,claps);
}
const farewell=()=>{brass(440,0,.16,.07);brass(330,.16,.16,.07);brass(294,.32,.4,.07);tone('sine',90,45,.4,.4,.32)};
const welcome=()=>{brass(294,0,.14,.07);brass(440,.14,.35,.07)};
// war drums: faster in the last ten seconds, and again in the last five
function music(){
  if(!ac)return;const quiet=paused||mode==='idle',lv=quiet?0:cheerLv;
  crowdGain.gain.setTargetAtTime(lv*.34,ac.currentTime,.12);crowdHi.gain.setTargetAtTime(lv*lv*.2,ac.currentTime,.12);
  if(mode!=='fight'||paused){nextBeat=0;return}
  const left=T-elp,n=Math.ceil(left);
  if(rate===1&&n<=5&&n>0&&n!==lastTick&&T>6){lastTick=n;tick(n)}
  if(alive.length===2&&F.length>2&&!duelled){duelled=true;gong()}
  if(!st.drums)return;const c=ac.currentTime,gap=left<5?.17:left<10?.21:.26;
  if(!nextBeat||nextBeat<c-.3)nextBeat=c+.05;
  while(nextBeat<c+.1){const b=beat++%8,a=nextBeat-c;if(b===0||b===3||b===6)drum(a,b?.3:.42);else if(b===4)rim(a,.16);else rim(a,.06);nextBeat+=gap}
}

/* ---------- 3D world (three.js). Ground units: the arena is an ellipse RX by RZ, y is up ---------- */
const COL=['#1f5fbf','#d62839','#1b8a5a','#f2f0e6','#7b3fa0','#e8741e','#12a3a8','#3a4152','#e2559b','#a4c639'];
const SKIN=['#f1c7a0','#d99a6c','#a9683f','#7a4a2c'];
const RX=500,RZ=400,BRONZE='#e0a63c',STEEL='#e8eef5',DARK='#2b0a10',LEATHER='#6b3a1e',STONE='#d9a970';
let W=800,H=600,D=1,G=null; // G holds everything three.js; stays null if 3D can't start
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
// Join [geometry, colour, x,y,z, rotX,rotY,rotZ, scaleX,scaleY,scaleZ] rows into one coloured mesh
function build(rows){
  const pos=[],nor=[],col=[];
  for(const [g0,c,x=0,y=0,z=0,a=0,b=0,d=0,sx=1,sy=1,sz=1] of rows){
    const g=g0.index?g0.toNonIndexed():g0.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(a,b,d)),V(sx,sy,sz)));
    const p=g.attributes.position.array,n=g.attributes.normal.array,k=new THREE.Color(c||'#fff');
    for(let i=0;i<p.length;i+=3){pos.push(p[i],p[i+1],p[i+2]);nor.push(n[i],n[i+1],n[i+2]);col.push(k.r,k.g,k.b)}
  }
  const o=new THREE.BufferGeometry();for(const [n,a] of[['position',pos],['normal',nor],['color',col]])o.setAttribute(n,new THREE.Float32BufferAttribute(a,3));return o;
}
// A body part shared by every gladiator, drawn in one go
function part(scene,geo,mat,cap,shadow=true){
  const m=new THREE.InstancedMesh(geo,mat,cap);m.frustumCulled=false;m.castShadow=shadow;m.count=0;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);scene.add(m);let i=0;
  return{add(mx,c){if(i>=cap)return;m.setMatrixAt(i,mx);if(c)m.setColorAt(i,c);i++},
    flush(){m.count=i;m.visible=i>0;for(const [a,n] of[[m.instanceMatrix,16],[m.instanceColor,3]]){a.clearUpdateRanges();a.addUpdateRange(0,i*n);a.needsUpdate=true}i=0}};
}
function gladiatorParts(S){
  const T=THREE,cyl=(a,b,h,n=10,...r)=>new T.CylinderGeometry(a,b,h,n,1,...r),box=(x,y,z)=>new T.BoxGeometry(x,y,z),sph=(r,...a)=>new T.SphereGeometry(r,14,10,...a),cone=(r,h,n=8)=>new T.ConeGeometry(r,h,n),tor=(r,t,arc=Math.PI*2)=>new T.TorusGeometry(r,t,6,20,arc);
  const cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),metal=new T.MeshPhongMaterial({vertexColors:true,shininess:70,specular:'#8a7a5a',side:T.DoubleSide});
  const P=(rows,m=cloth,cap=MAX)=>part(S,build(rows),m,cap), Q=Math.PI/2, dome=sph(17,0,Math.PI*2,0,1.55);
  return{
    torso:P([[cyl(16,11,28,12),0,0,48,0,0,0,0,1,1,.72],[sph(7),0,17,57],[sph(7),0,-17,57],[cyl(5,6,6),0,0,63]]),
    skirt:P([[cyl(12.5,20,18,12),0,0,26,0,0,0,0,1,1,.85]]),
    belt:P([[cyl(13.2,13.2,5,12),BRONZE,0,35.5,0,0,0,0,1,1,.8],[box(5,34,2.5),LEATHER,0,49,10.4,-.12,0,.62],[sph(8.8,0,Math.PI*2,0,1.5),BRONZE,-17.5,57.5,0,0,0,.5],...[-10,-3.4,3.4,10].map(x=>[box(4,12,1.5),LEATHER,x,27,14-Math.abs(x)*.35,-.28])],metal),
    head:P([[sph(15),0,0,15]]),
    face:P([[sph(2.5),DARK,-5.5,15,13.4,0,0,0,1,1.4,.6],[sph(2.5),DARK,5.5,15,13.4,0,0,0,1,1.4,.6],[box(6,1.8,1.5),DARK,-5.5,20,13.6,0,0,-.25],[box(6,1.8,1.5),DARK,5.5,20,13.6,0,0,.25]]),
    helm:[
      P([[dome,BRONZE,0,17],[cyl(20,20,2,18),BRONZE,0,20],[box(4,15,9),BRONZE,-14,8,5],[box(4,15,9),BRONZE,14,8,5]],metal),
      P([[dome,'#3b1d10',0,17.5,-1.5,-.35]]),
      P([[dome,STEEL,0,17],[box(3,14,2.5),STEEL,0,17,16],[box(4,15,10),STEEL,-14,8,4],[box(4,15,10),STEEL,14,8,4]],metal),
      P([[dome,BRONZE,0,17],[cyl(17.8,17.8,4,16),'#a8651a',0,20],[box(4,13,9),BRONZE,-14,9,5],[box(4,13,9),BRONZE,14,9,5]],metal)],
    crest:[
      P([[tor(20,4.5,Math.PI*1.05),0,0,17,0,0,Q,0,1,1.12,.9]]),
      P([[tor(16.4,2),0,0,21,0,Q]]),
      P([[tor(20,4.5,Math.PI),0,0,17,-1,0,0,0,1,1.15,.9]]),
      P([[cone(4,18),0,0,42],[cone(4,15),0,-11,36,0,0,0,.5],[cone(4,15),0,11,36,0,0,0,-.5],[cone(4,14),0,0,36,-11,-.5]])],
    leg:P([[cyl(5.6,4.6,22),0,0,-11]],cloth,MAX*2),
    boot:P([[box(9,5,14),LEATHER,0,-21.5,2.5],[cyl(6.2,5.4,10),BRONZE,0,-13.5]],metal,MAX*2),
    arm:P([[cyl(5,4.2,22),0,0,-12],[sph(5.2),0,0,-24]],cloth,MAX*2),
    weapon:[
      P([[box(6,2,34),STEEL,0,0,24],[cone(4.2,10,4),STEEL,0,0,45,Q,0,0,1,1,.4],[box(14,3.5,3),BRONZE,0,0,6],[cyl(2,2,10),LEATHER,0,0,0,Q],[sph(3),BRONZE,0,0,-6]],metal),
      P([[cyl(1.9,1.9,88),'#7a4420',0,0,16,Q],[box(20,3,3),STEEL,0,0,58],...[-9,0,9].map(x=>[cone(2.6,20,6),STEEL,x,0,69,Q])],metal),
      P([[box(5.5,2,20),STEEL,0,0,15],[box(5,2,20),STEEL,0,5,31,-.55],[cone(3.5,9,4),STEEL,0,12,42,Q-.7,0,0,1,1,.4],[box(12,3.5,3),BRONZE,0,0,5],[cyl(2,2,10),LEATHER,0,0,0,Q]],metal),
      P([[cyl(1.9,1.9,88),'#7a4420',0,0,16,Q],[cone(5,20,4),STEEL,0,0,69,Q],[cyl(3,3,5),BRONZE,0,0,58,Q]],metal)],
    shield:[
      P([[new T.CylinderGeometry(20,20,42,10,1,true,-.85,1.7),0,0,0,-15]]),
      P([[cyl(11,11,3,16),0,0,0,0,Q]]),P([[cyl(18,18,3,20),0,0,0,0,Q]]),P([[cyl(18,18,3,6),0,0,0,0,Q,0,0,.85,1,1.3]])],
    trim:[
      P([[sph(5),BRONZE,0,0,5],...[21,-21].map(y=>[new T.CylinderGeometry(20.6,20.6,3,10,1,false,-.85,1.7),BRONZE,0,y,-15]),[box(2.5,40,1.5),BRONZE,0,0,5.2]],metal),
      P([[tor(11,1.6),BRONZE],[sph(3.6),BRONZE,0,0,2]],metal),P([[tor(18,2),BRONZE],[sph(6),BRONZE,0,0,2],[tor(11,1),BRONZE,0,0,2]],metal),P([[sph(6),BRONZE,0,0,2],[box(3,40,2),BRONZE,0,0,2],[box(26,3,2),BRONZE,0,0,2]],metal)],
    laurel:P([...Array(16)].map((_,i)=>{const a=.35+i/15*(Math.PI*2-.7);return[sph(3.4),'#ffd23f',Math.sin(a)*20,24+(i%2)*3,Math.cos(a)*20,.5,a,.5,.6,1.9,1]}),metal,1),
    dust:P([[new T.IcosahedronGeometry(1,1),'#f3d29a']],new T.MeshLambertMaterial({vertexColors:true,emissive:'#6b4a20'}),420),
    chip:part(S,build([[box(1,1,1),0]]),new T.MeshBasicMaterial({vertexColors:true}),420,false),
  };
}
function arena(S){
  const T=THREE,lam=(c,o)=>new T.MeshLambertMaterial({color:c,...o}),add=(g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);S.add(o);return o};
  const ring=RZ/RX,at=(a,r)=>[Math.sin(a)*r,Math.cos(a)*r*ring];
  // sand, with raked marks and a painted ring
  const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');x.fillStyle='#f0c581';x.fillRect(0,0,1024,1024);
  for(let i=0;i<9000;i++){x.fillStyle=Math.random()<.5?'#d9a55a40':'#fff0cc40';x.fillRect(rnd(1024),rnd(1024),rnd(4,1),rnd(4,1))}
  x.strokeStyle='#c98f4850';x.lineWidth=3;for(let i=0;i<150;i++){const X=rnd(1024),Y=rnd(1024),l=rnd(70,20);x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+l/2,Y-9,X+l,Y);x.stroke()}
  x.strokeStyle='#a83a2e66';x.lineWidth=9;for(const r of[150,410]){x.beginPath();x.arc(512,512,r,0,TAU);x.stroke()}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const sand=add(new T.CircleGeometry(548,72),lam('#fff',{map:tex}));sand.rotation.x=-Math.PI/2;sand.scale.y=ring;sand.receiveShadow=true;
  const land=add(new T.CircleGeometry(5000,40),lam('#d8b06c'),0,-4);land.rotation.x=-Math.PI/2;
  const lathe=(p,m)=>{const o=add(new T.LatheGeometry(p.map(q=>new T.Vector2(...q)),72),m);o.scale.z=ring;o.receiveShadow=true;return o};
  const flat={flatShading:true,side:T.DoubleSide},cut=new T.Plane(V(0,0,-1),260),open={clippingPlanes:[cut]}; // cut hides the roof between the camera and the fight
  lathe([[546,0],[546,62]],lam('#a5342b',flat));lathe([[543,60],[543,72],[562,72],[562,40]],lam('#f6ddb0',flat));lathe([[544,0],[544,9]],lam('#5c1a18',flat));
  const steps=[[562,48]];for(let k=0;k<8;k++)steps.push([570+k*38,48+k*27],[608+k*38,48+k*27],[608+k*38,75+k*27]);
  lathe(steps,lam('#cf9a62',flat));lathe([[874,264],[930,264],[930,0]],lam('#c08a55',{...flat,...open}));
  lathe([[884,372],[884,396],[934,396],[934,372],[884,372]],lam('#f0d3a0',{...flat,...open}));
  // colonnade
  const N=60,mx=new T.Matrix4(),cols=new T.InstancedMesh(new T.CylinderGeometry(8,9.5,110,8),lam('#f0d3a0',open),N);
  for(let i=0;i<N;i++){const [X,Z]=at(i/N*TAU,908);cols.setMatrixAt(i,mx.makeTranslation(X,318,Z))}S.add(cols);
  // striped awning over the top rows
  const p=[],q=[],cs=[new T.Color('#d62839'),new T.Color('#fff3df')];
  for(let i=0;i<N;i++){const a=i/N*TAU,b=(i+1)/N*TAU,[ax,az]=at(a,926),[bx,bz]=at(b,926),[dx,dz]=at(a,790),[ex,ez]=at(b,790),y=398,u=372;
    p.push(ax,y,az,bx,y,bz,dx,u,dz, bx,y,bz,ex,u,ez,dx,u,dz);const [mxx,mz]=at((a+b)/2,790);p.push(dx,u,dz,ex,u,ez,mxx,u-26,mz);for(let j=0;j<9;j++)q.push(cs[i%2].r,cs[i%2].g,cs[i%2].b)}
  const ag=new T.BufferGeometry();ag.setAttribute('position',new T.Float32BufferAttribute(p,3));ag.setAttribute('color',new T.Float32BufferAttribute(q,3));ag.computeVertexNormals();
  add(ag,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,...open}));
  // crowd, bouncing on the graphics card
  const spots=[];for(let k=0;k<8;k++){const r=592+k*38,n=Math.round(TAU*r*.9/25);for(let i=0;i<n;i++)if(Math.random()<.93)spots.push([(i+rnd(.3))/n*TAU,r+rnd(6,-6),48+k*27])}
  const uT={value:0},uC={value:0},fan=()=>{const m=new T.MeshLambertMaterial();m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.uniforms.uC=uC;s.vertexShader='uniform float uT,uC;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y+=abs(sin(uT*6.+instanceMatrix[3][0]*.7+instanceMatrix[3][2]))*uC*16.;')};return m};
  const bodies=new T.InstancedMesh(new T.CylinderGeometry(5.5,8.5,24,7),fan(),spots.length),heads=new T.InstancedMesh(new T.IcosahedronGeometry(6.4,1),fan(),spots.length),k=new T.Color();
  spots.forEach(([a,r,y],i)=>{const [X,Z]=at(a,r);bodies.setMatrixAt(i,mx.makeTranslation(X,y+12,Z));heads.setMatrixAt(i,mx.makeTranslation(X,y+29,Z));bodies.setColorAt(i,k.set(COL[Math.random()*10|0]));heads.setColorAt(i,k.set(SKIN[Math.random()*4|0]))});
  bodies.frustumCulled=heads.frustumCulled=false;S.add(bodies,heads);
  // gates, banners and fires round the wall
  const fires=[];
  for(let i=0;i<16;i++){const a=i/16*TAU,[X,Z]=at(a,543),g=new T.Group(),b=(w,h,d,c,x,y,z)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),lam(c));m.position.set(x,y,z);g.add(m)};
    g.position.set(X,0,Z);g.rotation.y=Math.atan2(-X,-Z/ring/ring*1);
    if(i%4===0){b(112,86,16,'#f0d3a0',0,43,0);b(128,12,22,'#f6ddb0',0,90,0);b(72,66,18,DARK,0,33,0);for(let j=-2;j<3;j++)b(4,66,20,'#8a6a4a',j*15,33,0);for(const y of[20,44])b(72,4,20,'#8a6a4a',0,y,0)}
    else if(i%2){b(38,54,3,'#1f5fbf',0,40,6);b(38,5,4,'#ffd23f',0,16,6);const d=new T.Mesh(new T.CylinderGeometry(10,10,3,16),lam('#ffd23f'));d.rotation.x=Math.PI/2;d.position.set(0,44,8);g.add(d)}
    else{b(16,14,16,DARK,0,79,0);const f=new T.Mesh(new T.ConeGeometry(9,34,7),new T.MeshBasicMaterial({color:'#ffb31f'})),f2=new T.Mesh(new T.ConeGeometry(5,20,7),new T.MeshBasicMaterial({color:'#fff2a8'}));f.position.y=101;f2.position.set(0,95,5);g.add(f,f2);fires.push(f)}
    S.add(g)}
  return{uT,uC,fires,cut};
}
function world(){
  const T=THREE,R=new T.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'}),S=new T.Scene();
  R.localClippingEnabled=true;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;S.background=new T.Color('#8fd0f0');S.fog=new T.Fog('#bfe0ee',2200,5200);
  S.add(new T.HemisphereLight('#dff1ff','#d99a5a',1.7));const sun=new T.DirectionalLight('#fff0cf',2.7);sun.position.set(-520,900,380);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-600,right:600,top:600,bottom:-600,near:100,far:2200});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=1.5;S.add(sun);
  const cam=new T.PerspectiveCamera(38,1,5,9000);
  G={R,S,cam,env:arena(S),p:gladiatorParts(S),yaw:.35,tx:0,tz:0,ty:0,d:1500,pitch:.62,grab:0,ratio:Math.min(2,devicePixelRatio||1),slow:0,skin:SKIN.map(c=>new T.Color(c)),col:COL.map(c=>new T.Color(c))};
  // drag to look around; vertical swipes still scroll the page on a phone
  const g=$('gl');let last=null;
  g.addEventListener('pointerdown',e=>{last=[e.clientX,e.clientY];g.setPointerCapture(e.pointerId)});
  g.addEventListener('pointermove',e=>{if(!last)return;G.yaw-=(e.clientX-last[0])*.006;if(e.pointerType==='mouse')G.lift=clamp((G.lift||0)+(e.clientY-last[1])*.004,-.35,.6);last=[e.clientX,e.clientY];G.grab=now+4});
  for(const n of['pointerup','pointercancel'])g.addEventListener(n,()=>last=null);
}
function resize(){
  const b=$('stage').getBoundingClientRect();if(b.width<2)return;W=b.width;H=b.height;D=Math.min(2,devicePixelRatio||1);cv.width=W*D;cv.height=H*D;
  if(G){G.R.setPixelRatio(G.ratio);G.R.setSize(W,H,false);G.cam.aspect=W/H;G.cam.updateProjectionMatrix()}
}
/* one gladiator: work out each joint, then hand its matrix to the shared parts */
let M;
function pose(f,t){
  if(!M){M={};for(const k of['r','b','j','w','a'])M[k]=new THREE.Matrix4()}
  const {r,b,j,w,a}=M,P=G.p,k=f.s/100,dead=f.dead?t-f.dead:0,skin=G.skin[f.skin],col=G.col[f.col],K=f.kind;
  const T=(m,x,y,z)=>m.multiply(a.makeTranslation(x,y,z)),X=(m,v)=>m.multiply(a.makeRotationX(v)),Y=(m,v)=>m.multiply(a.makeRotationY(v));
  if(f.dead&&dead>3.2){r.makeTranslation(f.x,3*k,f.z);Y(r,f.yaw);X(r,-Math.PI/2);r.multiply(a.makeScale(k,k,k));P.shield[K].add(r,col);P.trim[K].add(r);return}
  r.makeTranslation(f.x,f.dead?-Math.max(0,dead-2.2)*f.s*.45:0,f.z);Y(r,f.yaw);
  if(f.dead){const p=Math.min(1,dead/.45);T(r,0,11*k*p,0);X(r,-Math.PI/2*p*p)}
  r.multiply(a.makeScale(k,k,k));
  const step=Math.sin(f.step),mv=f.dead?0:f.move;
  for(const s of[-1,1]){j.copy(r);T(j,s*7,24,0);X(j,s*step*.75*mv);P.leg.add(j,skin);P.boot.add(j)}
  const p=f.swing>0?1-f.swing/.36:-1,seg=(...v)=>p<.4?lerp(v[0],v[1],p/.4):p<.6?lerp(v[1],v[2],(p-.4)/.2):lerp(v[2],v[0],(p-.6)/.4);
  b.copy(r);T(b,0,f.dead?0:Math.abs(step)*3*mv+Math.sin(t*3+f.seed)*.7,0);if(p>=0)Y(b,seg(0,-.45,.4));if(!f.dead)X(b,.07+mv*.1);
  P.torso.add(b,skin);P.skirt.add(b,col);P.belt.add(b);
  j.copy(b);T(j,0,62,0);P.head.add(j,skin);P.face.add(j);P.helm[K].add(j);P.crest[K].add(j,col);if(f.cheer&&f.crown)P.laurel.add(j);
  // weapon arm: th turns the shoulder, wp is where the blade points
  const long=K===1||K===3;let th=long?-.7:-.95,wp=long?-.6:-1.05,out=0;
  if(p>=0){if(long){th=seg(-.7,.25,-1.45);wp=seg(-.6,-.1,.02);out=seg(0,-6,14)}else{th=seg(-.95,-2.9,-1);wp=seg(-1.05,-2.2,.3)}}
  if(f.cheer){th=-2.9+Math.sin(t*6)*.12;wp=-1.5}
  j.copy(b);T(j,-18,57,out);X(j,th);P.arm.add(j,skin);w.copy(j);T(w,0,-24,0);X(w,wp-th);P.weapon[K].add(w);
  j.copy(b);T(j,18,57,0);X(j,-1.05);P.arm.add(j,skin);
  j.copy(b);T(j,15,43,25);P.shield[K].add(j,col);P.trim[K].add(j);
}
function camera(dt){
  const c=G.cam,vf=Math.tan(c.fov*Math.PI/360),hf=vf*c.aspect;let x=0,z=0,rad=540,ty=0,pitch=.66,d;
  const won=mode==='won'&&phaseT>.7;
  if(won){x=champ.x;z=champ.z;ty=champ.s*.56;pitch=.13;d=champ.s*Math.max(1.3/vf,.8/hf)}
  else{
    if((mode==='fight'||mode==='idle')&&alive.length){for(const f of alive){x+=f.x;z+=f.z}x/=alive.length;z/=alive.length;rad=0;for(const f of alive)rad=Math.max(rad,Math.hypot(f.x-x,f.z-z));rad=clamp(rad+size*1.1,mode==='idle'?340:size*1.9,540);pitch=lerp(.36,.66,clamp((rad-200)/300,0,1));ty=size*.45}
    d=Math.max(rad/hf,rad*.86/vf)*1.04;
  }
  const e=1-Math.exp(-dt*(won?3.2:1.5)),first=!G.ready;for(const [k,v] of[['tx',x],['tz',z],['ty',ty],['d',d],['pitch',pitch]])G[k]=first?v:lerp(G[k],v,e);G.ready=true;
  if(now>G.grab){G.lift=(G.lift||0)*(1-Math.min(1,dt));if(!calm.matches&&!paused)G.yaw+=dt*(won?.22:.06)}
  const pt=clamp(G.pitch+(G.lift||0)*(won?.4:1),.06,1.35),X=G.tx+Math.sin(G.yaw)*Math.cos(pt)*G.d,Z=G.tz+Math.cos(G.yaw)*Math.cos(pt)*G.d;let Y=G.ty+Math.sin(pt)*G.d;
  const out=Math.hypot(X/RX,Z/RZ);if(out>1)Y=Math.max(Y,130+(Math.min(out,1.9)-1)*470); // stay above the stands
  G.env.cut.normal.set(-Math.sin(G.yaw),0,-Math.cos(G.yaw));
  c.position.set(X+rnd(shake,-shake),Y+rnd(shake,-shake),Z);c.lookAt(G.tx,G.ty,G.tz);c.updateMatrixWorld();
}

/* ---------- battle ---------- */
let F=[],alive=[],P=[],J=[],mode='idle',T=30,elp=0,ev=[],evi=0,rate=1,paused=false,phaseT=0,cheerLv=.15,shake=0,now=0,size=80,champ=null,wonShown=false;
const sizeFor=n=>clamp(Math.sqrt(RX*RZ*Math.PI/Math.max(1,n))*.8,21,132);
function muster(list){
  const n=list.length,g=Math.PI*(3-Math.sqrt(5)),spots=shuffle([...Array(n).keys()]);
  F=list.map((name,i)=>{const r=Math.sqrt((spots[i]+.6)/n)*.86,a=spots[i]*g+.4,x=Math.cos(a)*r*RX,z=Math.sin(a)*r*RZ;
    return{name,x,z,vx:0,vz:0,yaw:Math.atan2(-x,-z),col:i%10,kind:(i*7+(i/10|0))%4,skin:(i*3+(i/4|0))%4,hp:1,cd:rnd(1.4),swing:0,struck:false,step:rnd(6),move:0,seed:rnd(9),re:0,tg:null,att:0,kills:0,dead:0,hot:0,s:sizeFor(n)}});
  alive=F.slice();P=[];J=[];champ=null;size=sizeFor(n);
}
function aim(f,t){if(f.tg)f.tg.att--;f.tg=t;if(t)t.att++;f.re=rnd(4,1.5)}
function retarget(f){
  let best=null,bs=1e18;for(const o of alive){if(o===f)continue;const dx=o.x-f.x,dz=o.z-f.z,s=(dx*dx+dz*dz)*(1+o.att*.9)*rnd(1.4,.7);if(s<bs){bs=s;best=o}}
  aim(f,best);
}
function nearest(v){let b=null,bs=1e18;for(const o of alive){if(o===v||o.doom)continue;const s=(o.x-v.x)**2+(o.z-v.z)**2;if(s<bs){bs=s;b=o}}return b||alive.find(o=>o!==v)}
function dust(x,z,n,s){for(let i=0;i<n&&P.length<400;i++)P.push({k:0,x,y:s*4,z,vx:rnd(70,-70)*s,vy:rnd(70,10)*s,vz:rnd(70,-70)*s,l:rnd(.8,.4),m:.8,r:rnd(9,4)*s})}
function sparks(x,y,z,s){for(let i=0;i<5&&P.length<400;i++)P.push({k:1,x,y,z,vx:rnd(200,-200)*s,vy:rnd(220,-30)*s,vz:rnd(200,-200)*s,l:rnd(.3,.12),m:.3,r:3*s,a:0})}
function fall(v,k){
  const dx=v.x-k.x,dz=v.z-k.z,d=Math.hypot(dx,dz)||1;
  if(d>v.s*1.1)J.push({x:k.x,z:k.z,y:k.s*.6,dx,dz,yaw:Math.atan2(dx,dz),s:k.s,l:.22}),whoosh(.25);
  v.dead=now;v.hp=0;v.vx=dx/d*v.s*2;v.vz=dz/d*v.s*2;v.yaw=Math.atan2(-dx,-dz);k.yaw=Math.atan2(dx,dz);if(v.tg)v.tg.att--;v.tg=null;
  alive.splice(alive.indexOf(v),1);for(const o of alive)if(o.tg===v){o.tg=null;o.re=0}
  k.kills++;k.hot=now+1.3;k.hp=Math.min(1,k.hp+.35);k.swing=Math.max(k.swing,.18);k.struck=true;
  dust(v.x,v.z,9,v.s/70);drop(alive.length<4);clang(k.kind);cheerLv=Math.min(1,cheerLv+.35);if(!calm.matches)shake=Math.min(5,shake+v.s*.03);
  const p=document.createElement('p');p.textContent=`${k.name} defeats ${v.name}`;$('feed').append(p);while($('feed').children.length>4)$('feed').firstChild.remove();
  if(v.li){v.li.className='out';$('roster').append(v.li)}
}
function keepIn(a){const e=Math.hypot(a.x/(RX*.97),a.z/(RZ*.97));if(e>1){a.x/=e;a.z/=e}}
function turn(f,to,k){let d=(to-f.yaw)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;f.yaw+=d*Math.min(1,k)}
function sim(dt,t){
  size+=(sizeFor(alive.length)-size)*Math.min(1,dt*1.2);const s=size,reach=s*.74,still=mode==='idle'&&calm.matches;
  for(const f of F){
    if(f.dead){f.x+=f.vx*dt;f.z+=f.vz*dt;f.vx*=1-Math.min(1,dt*6);f.vz*=1-Math.min(1,dt*6);keepIn(f);continue}
    f.s=s*(1+Math.min(.15,f.kills*.02));
    if(mode==='intro'||still){f.move=0;continue}
    f.re-=dt;f.cd-=dt;if(!f.tg||(f.re<0&&!f.doom&&!f.rush))retarget(f);
    const o=f.tg;let mx=0,mz=0;
    if(o){
      const ox=f.x-o.x,oz=f.z-o.z,l=Math.hypot(ox,oz)||1,sw=Math.sin(t*.7+f.seed)*s*.22; // sw makes pairs circle each other
      const dx=ox/l*(reach-l)-oz/l*sw,dz=oz/l*(reach-l)+ox/l*sw,d=Math.hypot(dx,dz),sp=s*(f.rush?3.4:1.3);
      turn(f,Math.atan2(-ox,-oz),dt*9);
      if(d>s*.05){const v=Math.min(sp,d*5);mx=dx/d*v;mz=dz/d*v}
      if(Math.abs(l-reach)<s*.35&&f.cd<0&&f.swing<=0){f.swing=.36;f.struck=false;f.cd=rnd(1.5,.5);if(mode==='fight'&&(alive.length<12||Math.random()<.2))whoosh()}
      if(f.swing>0&&!f.struck&&f.swing<.17){f.struck=true;
        sparks((f.x+o.x)/2,s*.5,(f.z+o.z)/2,s/90);if(mode==='fight'&&(alive.length<30||Math.random()<.25))clang(f.kind);
        if(Math.random()<.55){o.vx-=ox/l*s*1.7;o.vz-=oz/l*s*1.7;dust(o.x,o.z,2,s/90);if(mode==='fight')o.hp=Math.max(.12,o.hp-rnd(.14,.04))}}
    }
    f.swing=Math.max(0,f.swing-dt);
    f.x+=(mx+f.vx)*dt;f.z+=(mz+f.vz)*dt;f.vx*=1-Math.min(1,dt*7);f.vz*=1-Math.min(1,dt*7);
    const m=Math.min(1,Math.hypot(mx,mz)/(s*.7));f.move+=(m-f.move)*Math.min(1,dt*10);f.step+=dt*(f.rush?17:11);
  }
  // keep fighters apart, and on the sand
  alive.sort((a,b)=>a.z-b.z);const w=s*.52;
  for(let i=0;i<alive.length;i++){const a=alive[i];
    for(let j=i+1;j<alive.length&&alive[j].z-a.z<w;j++){const b=alive[j],dx=b.x-a.x;if(Math.abs(dx)<w){const dz=b.z-a.z,d=Math.hypot(dx,dz)||.01;if(d<w){const p=(w-d)*Math.min(1,dt*6)*.5/d;a.x-=dx*p;a.z-=dz*p;b.x+=dx*p;b.z+=dz*p}}}
    keepIn(a)}
}
// Falls thin out as the field shrinks; the last one lands exactly on the timer.
function schedule(order,T){
  const n=order.length,l=Math.log(n);
  ev=order.slice(0,-1).map((v,i)=>({v,t:T*(.08+.92*(1-Math.log(n-i-1)/l))}));
  for(let i=0;i<ev.length-1;i++)ev[i].t+=(ev[i+1].t-ev[i].t)*rnd(.6);
}
function battle(real){
  elp=Math.min(T,elp+real*rate);
  for(let i=evi;i<ev.length&&ev[i].t-elp<1.1*rate;i++){const e=ev[i];if(!e.k){e.v.doom=true;e.k=nearest(e.v);aim(e.k,e.v);aim(e.v,e.k);e.k.rush=true}}
  while(evi<ev.length&&ev[evi].t<=elp){const e=ev[evi++];let k=e.k;if(!k||k.dead||k===e.v)k=nearest(e.v);fall(e.v,k);k.rush=false;if(e.k)e.k.rush=false}
  if(elp>=T&&alive.length===1)victory();
}
function victory(){
  mode='won';phaseT=0;wonShown=false;champ=alive[0];champ.swing=0;champ.sx=champ.x;champ.sz=champ.z;
  $('ctl').hidden=true;cheerLv=1;fanfare();
  st.log.push({name:champ.name,of:F.length,removed:false});save();
}
function start(){
  let list=names();const er=$('err');er.hidden=true;
  if(list.length<2){er.textContent=list.length?'Only one name left. Add at least one more to fight.':'Add at least two names first.';er.hidden=false;if(document.fullscreenElement||!$('win').hidden){$('msg').textContent=er.textContent;$('msg').hidden=false}return}
  list=list.slice(0,MAX);audio();readTime();T=st.dur;elp=0;evi=0;rate=1;paused=false;$('pause').textContent='Pause';
  size=sizeFor(list.length);muster(list);
  schedule(shuffle(F.slice()),T); // the whole order is drawn here, every name with the same chance
  const ul=$('roster');ul.textContent='';for(const f of F){f.li=document.createElement('li');f.li.textContent=f.name;ul.append(f.li)}
  $('feed').textContent='';$('win').hidden=true;$('hud').hidden=false;$('setup').hidden=true;$('fight').hidden=false;$('ctl').hidden=true;
  mode='intro';phaseT=0;lastN=0;lastTick=99;duelled=false;beat=0;nextBeat=0;save();
  if(innerWidth<900)(window.frameElement||$('stage')).scrollIntoView({block:'start',behavior:calm.matches?'auto':'smooth'});
}
let lastN=0;
function showWin(){
  wonShown=true;$('hud').hidden=true;$('setup').hidden=false;$('fight').hidden=true;$('feed').textContent='';
  $('win').hidden=false;$('wround').textContent=`Round ${st.log.length} winner`;$('wname').textContent=champ.name;winButtons();draw();
}
function winButtons(){
  const e=st.log.at(-1),n=names().length;if(!e)return;
  $('drop').textContent=e.removed?'Put winner back':'Remove winner';$('drop').className=e.removed?'':'go';$('again').className=e.removed?'go':'';
  $('again').textContent=e.removed?`Start round ${st.log.length+1}`:'Fight again';
  $('msg').hidden=!e.removed;$('msg').textContent=`${e.name} is off the list. ${n} ${n===1?'name':'names'} left.`;
}
function toggleOut(e){
  const a=names();
  if(e.removed){a.splice(Math.min(e.at??a.length,a.length),0,e.name);e.removed=false}
  else{const i=a.indexOf(e.name);if(i>=0)a.splice(i,1);e.at=i<0?a.length:i;e.removed=true}
  st.text=a.join('\n');$('names').value=st.text;$('err').hidden=true;save();draw();winButtons();
}

/* ---------- frame ---------- */
const fmt=s=>{s=Math.ceil(s-1e-6);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function shout(t){const s=$('shout');s.hidden=!t;s.textContent=t||''}
let prev=0,avg=16;
// drop the resolution a notch when a device can't keep up
function tune(real){if(!G||document.hidden||real>.5)return;avg+=(real*1000-avg)*.04;if(avg>30&&G.ratio>.75&&(G.slow+=real)>1.5){G.ratio=Math.max(.75,G.ratio*.75);G.slow=0;avg=20;resize()}}
function frame(ms){
  requestAnimationFrame(frame);const t=ms/1000,real=Math.min(t-prev,3600);prev=t;tune(real);
  const dt=Math.min(real,.05);
  if(!paused){
    now+=real;phaseT+=real;
    if(mode==='intro'){const n=3-Math.floor(phaseT/.75);if(n!==lastN){lastN=n;if(n>0){shout(n);drum()}else{mode='fight';phaseT=0;shout('Fight');horn();$('ctl').hidden=false;cheerLv=1}}}
    else if(mode==='fight'){if(phaseT>.8&&!$('shout').hidden)shout('');battle(real)}
    if(mode==='won'){
      shout('');const p=clamp((phaseT-.7)/.9,0,1),q=p*p*(3-2*p);
      if(p>0){champ.cheer=true;champ.crown=p>.5;champ.move=0;champ.x=lerp(champ.sx,0,q);champ.z=lerp(champ.sz,0,q);if(G)turn(champ,G.yaw,dt*6)}
      if(p>=1&&!wonShown)showWin();
      if(p>0&&!calm.matches&&P.length<220)for(let i=0;i<2;i++)P.push({k:2,x:champ.x+rnd(190,-190),y:rnd(260,190),z:champ.z+rnd(190,-190),vx:rnd(20,-20),vy:rnd(-45,-80),vz:rnd(20,-20),l:7,m:7,r:rnd(3.4,1.8),c:COL[Math.random()*10|0],a:rnd(6)});
    }else{const n=Math.min(6,Math.ceil(real/.034))||1,h=Math.min(real/n,.04)*(rate>1?1.5:1);for(let i=0;i<n;i++)sim(h,now)}
    for(const p of P){p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.k===1)p.vy-=500*dt;if(p.k===0){p.vx*=1-dt*3;p.vy*=1-dt*3;p.vz*=1-dt*3}}
    P=P.filter(p=>p.l>0&&p.y>0);for(const j of J)j.l-=dt;J=J.filter(j=>j.l>0);
    cheerLv+=((mode==='won'?.7:mode==='fight'?.25:.06)-cheerLv)*Math.min(1,dt*.9);shake*=1-Math.min(1,dt*8);
  }
  music();
  render(now,dt);hud();
}
const cut=s=>s.length>16?s.slice(0,15)+'…':s;
let m4,co,v3;
function render(t,dt){
  if(!G)return;m4??=new THREE.Matrix4();co??=new THREE.Color();v3??=V(0,0,0);
  camera(dt);const E=G.env,Q=G.p;E.uT.value=t;E.uC.value=calm.matches?0:cheerLv;E.fires.forEach((f,i)=>f.scale.y=calm.matches?1:1+Math.sin(t*11+i*2)*.18);
  for(const f of F)if(mode!=='won'||f.dead||f===champ)pose(f,t);
  for(const p of P){const q=p.k?Q.chip:Q.dust,r=p.k===2?p.r:p.r*clamp(p.l/p.m,.05,1);
    if(p.k===2){m4.makeRotationFromEuler(new THREE.Euler(t*3+p.a,t*2+p.a,p.a));m4.scale(v3.set(r*2,r*.2,r))}else m4.makeScale(r,r,r);
    m4.setPosition(p.x,p.y,p.z);q.add(m4,p.k?co.set(p.k===1?'#fff4b0':p.c):null)}
  for(const j of J){const p=1-j.l/.22;m4.makeRotationY(j.yaw);m4.scale(v3.set(j.s/100,j.s/100,j.s/100));m4.setPosition(j.x+j.dx*p,j.y,j.z+j.dz*p);Q.weapon[3].add(m4)}
  for(const k in Q)for(const q of[].concat(Q[k]))q.flush();
  G.R.render(G.S,G.cam);
  // name tags and health, drawn flat on top so they stay sharp
  ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,W,H);if(mode==='won')return;
  const all=alive.length<=60,tags=[];
  for(const f of alive){if(!all&&!(f.hot>t+.7))continue;v3.set(f.x,f.s*1.22,f.z).project(G.cam);if(v3.z>1)continue;
    const x=(v3.x+1)*W/2,y=(1-v3.y)*H/2,d=v3.z;v3.set(f.x,0,f.z).project(G.cam);tags.push([d,x,y,Math.abs((1-v3.y)*H/2-y),f])}
  tags.sort((a,b)=>b[0]-a[0]);ctx.textAlign='center';ctx.lineJoin='round';
  for(const [,x,y,h,f] of tags){ctx.font=`800 ${clamp(h*.2,12,19)}px "Alegreya Sans",system-ui,sans-serif`;
    if(mode==='fight'&&all){const w=clamp(h*.55,18,90),b=clamp(h*.05,3,7);ctx.fillStyle='#2b0a10';ctx.fillRect(x-w/2-1,y-1,w+2,b+2);ctx.fillStyle=f.hp>.35?'#fff':'#ffd23f';ctx.fillRect(x-w/2,y,w*f.hp,b)}
    ctx.strokeStyle='#2b0a10';ctx.lineWidth=4;ctx.fillStyle='#fff';const n=cut(f.name);ctx.strokeText(n,x,y-5);ctx.fillText(n,x,y-5)}
}
function set(id,v){const e=$(id);if(e.textContent!==v)e.textContent=v}
function hud(){
  const run=mode==='fight'||mode==='intro'||mode==='won',left=run?T-elp:st.dur;
  set('clock',fmt(left));$('bar').firstChild.style.transform=`scaleX(${run?left/T:1})`;$('hud').classList.toggle('last',mode==='fight'&&left<=5);
  const n=alive.length;set('left',!run?`${n} ${n===1?'gladiator':'gladiators'} ready`:n===2&&mode==='fight'?'Final duel':`${n} standing`);
  if(run)set('rhead',`${n} of ${F.length} standing`);
}

/* ---------- panel ---------- */
const PRE=[[10,'10 s'],[20,'20 s'],[30,'30 s'],[60,'1 min'],[120,'2 min'],[300,'5 min']];
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));localStorage.setItem(SHARED,st.text)}catch{}}
function readTime(){st.dur=clamp(Math.round((+$('mins').value||0)*60+(+$('secs').value||0)),5,3600);showTime()}
function showTime(){$('mins').value=Math.floor(st.dur/60);$('secs').value=st.dur%60;marks()}
function marks(){for(const b of $('pre').children)b.setAttribute('aria-pressed',+b.dataset.s===st.dur)}
function draw(){ // everything in the side panel
  const a=names(),dup=a.length-new Set(a).size;set('count',`Names (${a.length})`);
  set('hint',a.length>MAX?`Only the first ${MAX.toLocaleString()} names will fight.`:dup?`${dup} repeated ${dup===1?'name':'names'}. Each copy fights, so repeats have a better chance.`:st.text===SAMPLE?'Sample names. Paste your own list over them.':'One name per line.');
  $('dedupe').hidden=!dup;$('start').textContent=st.log.length?`Start round ${st.log.length+1}`:'Start the fight';
  $('hist').hidden=!st.log.length;const ol=$('log');ol.textContent='';
  st.log.map((e,i)=>[e,i]).reverse().forEach(([e,i])=>{const li=document.createElement('li'),d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');
    b.textContent=e.name;s.textContent=`Round ${i+1}, beat ${e.of-1}${e.removed?', removed from list':''}`;d.append(b,s);li.append(d);
    if(e.removed){const x=document.createElement('button');x.className='link';x.textContent='Put back';x.onclick=()=>toggleOut(e);li.append(x)}ol.append(li)});
}
function preview(){if(mode==='idle')muster(names().slice(0,MAX))}
function toIdle(){if(mode==='won'&&wonShown){mode='idle';$('win').hidden=true;$('hud').hidden=false;preview()}}
let deb=0;
$('names').addEventListener('input',()=>{st.text=$('names').value.slice(0,LIMIT);$('err').hidden=true;save();draw();clearTimeout(deb);deb=setTimeout(()=>{toIdle();preview()},250)});
$('names').addEventListener('focus',()=>{if(st.text===SAMPLE)$('names').select()});
function setText(t){st.text=t;$('names').value=t;save();draw();toIdle();preview()}
$('clear').onclick=()=>{setText('');$('names').focus()};
$('dedupe').onclick=()=>setText([...new Set(names())].join('\n'));
$('pre').append(...PRE.map(([s,l])=>{const b=document.createElement('button');b.textContent=l;b.dataset.s=s;b.onclick=()=>{st.dur=s;showTime();save()};return b}));
for(const i of['mins','secs']){$(i).addEventListener('input',()=>{st.dur=clamp(Math.round((+$('mins').value||0)*60+(+$('secs').value||0)),5,3600);marks();save()});$(i).addEventListener('change',readTime)}
$('start').onclick=$('again').onclick=start;
$('drop').onclick=()=>{const e=st.log.at(-1);toggleOut(e);e.removed?farewell():welcome()};
function pause(){if(mode!=='fight')return;paused=!paused;$('pause').textContent=paused?'Resume':'Pause';shout(paused?'Paused':'')}
$('pause').onclick=pause;
$('skip').onclick=()=>{if(mode!=='fight')return;if(paused)pause();rate=Math.max(1,(T-elp)/2)};
function sound(on){st.sound=on;$('muted').setAttribute('aria-pressed',on);$('vol').value=Math.round((on?st.vol:0)*100);if(ac)master.gain.setTargetAtTime(level(),ac.currentTime,.02);save()}
$('vol').addEventListener('input',()=>{const v=$('vol').value/100;if(v)st.vol=v;audio();sound(v>0)});
$('vol').addEventListener('change',()=>{if(mode!=='fight')metal(900,.4,.17)});
$('drums').addEventListener('change',()=>{st.drums=$('drums').checked;save()});
$('test').onclick=()=>{audio();if(!st.sound)sound(true);horn();metal(980,.4,.17,.9);metal(760,.4,.17,1.15);metal(1150,.4,.17,1.35)};
$('muted').onclick=()=>{audio();sound(!st.sound)};
const full=()=>{(document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen()).catch(()=>{})};
if(document.fullscreenEnabled)$('full').onclick=full;else $('full').hidden=true;
$('copy').onclick=async()=>{const b=$('copy');try{await navigator.clipboard.writeText(st.log.map((e,i)=>`Round ${i+1}: ${e.name}`).join('\n'));b.textContent='Copied'}catch{b.textContent='Copy failed'}setTimeout(()=>b.textContent='Copy',1500)};
$('wipe').onclick=()=>{st.log=[];save();draw();toIdle()};
addEventListener('keydown',e=>{if(e.target.closest('input,textarea,button')||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();if(k===' '){e.preventDefault();pause()}else if(k==='m')sound(!st.sound);else if(k==='f'&&document.fullscreenEnabled)full()});

// Saved data is checked field by field, so a damaged or tampered value can never reach the game.
const SHARED='lns-names',LIMIT=200000;
function restore(){
  let d={},t=null;try{d=JSON.parse(localStorage.getItem(KEY))||{};t=localStorage.getItem(SHARED)}catch{}
  const own=k=>Object.hasOwn(d,k)?d[k]:undefined,bool=k=>{if(typeof own(k)==='boolean')st[k]=own(k)},num=(k,a,b)=>{if(Number.isFinite(own(k)))st[k]=clamp(own(k),a,b)};
  if(typeof own('text')==='string')st.text=own('text').slice(0,LIMIT);if(t!==null)st.text=t.slice(0,LIMIT);
  num('dur',5,3600);st.dur=Math.round(st.dur);num('vol',.01,1);for(const k of['sound','drums','anime'])bool(k);if(['auto','0','1','2'].includes(own('gfx')))st.gfx=own('gfx');
  st.log=(Array.isArray(own('log'))?own('log'):[]).slice(-200).filter(e=>e&&typeof e.name==='string').map(e=>({name:e.name.slice(0,200),of:clamp(e.of|0,2,1000),removed:e.removed===true,...(Number.isInteger(e.at)?{at:clamp(e.at,0,100000)}:{})}));
}
function boot(){
  restore();
  $('names').value=st.text;showTime();$('drums').checked=st.drums!==false;sound(st.sound);draw();try{world()}catch(e){G=null;console.warn(e);$('no3d').hidden=false}resize();size=sizeFor(names().length);preview();
  const ro=new ResizeObserver(resize);ro.observe($('stage'));
  requestAnimationFrame(ms=>{prev=ms/1000;frame(ms)});
}
boot();
}
