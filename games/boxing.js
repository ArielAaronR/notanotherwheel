{
const $=id=>document.getElementById(id), cv=$('cv'), ctx=cv.getContext('2d'), TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rnd=(a=1,b=0)=>b+Math.random()*(a-b), lerp=(a,b,t)=>a+(b-a)*t;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const MAX=1000, KEY='boxers-v1';
const SAMPLE='Rocco,Tess,Big Lou,Marisol,Dutch,Ivy,Bruno,Joanie,Sonny,Pepper,Duke,Lucille'.split(',').join('\n');
// saved: text = the name box, dur = seconds, log = finished rounds
const st={text:SAMPLE,dur:30,log:[],sound:true,vol:.8,drums:true,anime:true};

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
let ac,master,hall,crowdGain,crowdHi,noise,claps,nextBeat=0,beat=0,lastTick=99,duelled=false,warned=false;const gate={};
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
function bell(at=0,v=.3){[[1,1,1.9],[2.02,.55,1.3],[2.74,.4,1],[4.1,.25,.6],[5.4,.15,.35]].forEach(([r,k,l])=>tone('sine',830*r,828*r,l,v*k,at,.001));hiss('highpass',5000,3500,.5,.03,v,at,.001)}
function punch(kind=0,big=1){ // jabs snap, body shots thump, some land on the gloves
  if(!every('punch',60))return;const block=Math.random()<.35,v=.55*big;
  tone('sine',kind===2?150:190,55,.12,v,0,.001);hiss('lowpass',block?900:2400,300,.7,block?.07:.055,v*1.1,0,.001);if(!block)hiss('bandpass',1700,900,1.1,.04,v*.7,.004,.001);
}
const whoosh=(v=.12)=>{if(every('whoosh',90))hiss('bandpass',600,1900,1.5,.13,v,0,.05,false)};
function drop(big){if(!every('drop',75))return;
  tone('sine',170,45,.16,.8,0,.001);hiss('lowpass',3200,300,.7,.09,.8,0,.001);        // the knockout punch
  tone('sine',88,36,.5,.75,.42,.003);hiss('lowpass',420,90,.7,.3,.5,.42,.004);           // the body hits the canvas
  if(every('ooh',900))voices(big?14:7,160,340,big?1.2:.75,big?1.3:.75,big?.34:.17,big?900:640,.08)}
const drum=(at=0,v=.8)=>{tone('sine',125,48,.38,v,at,.002);hiss('lowpass',900,200,.7,.07,v*.45,at,.001)};
const rim=(at,v)=>{tone('triangle',330,190,.07,v,at,.001);hiss('bandpass',1800,1200,1,.05,v*.6,at,.001)};
function brass(f,at,len,v=.1){for(const [r,k] of[[1,1],[1.004,.8],[2,.3],[.5,.5]]){if(!on())return;const [g,t]=env(v*k,len,at,.03),o=ac.createOscillator(),b=ac.createBiquadFilter();o.type='sawtooth';o.frequency.value=f*r;b.type='lowpass';b.frequency.setValueAtTime(f*1.5,t);b.frequency.linearRampToValueAtTime(f*5,t+.07);b.frequency.linearRampToValueAtTime(f*2.4,t+len);o.connect(b).connect(g);o.start(t);o.stop(t+len+.03)}}
const horn=()=>{bell();roar(1.8,.32)};
const roar=(len,v)=>{voices(14,170,420,1.25,len,v,950);hiss('bandpass',700,1300,.6,len,v*.8,0,len*.2)};
const gong=()=>{brass(147,0,.9,.1);brass(220,0,.9,.08);drum(0,.8);roar(1.4,.25)};
const clack=()=>[0,.16,.32].forEach(a=>{tone('triangle',1500,900,.05,.4,a,.001);hiss('bandpass',2600,1800,1.2,.04,.5,a,.001)}); // ten-second warning
const tick=n=>{tone('triangle',n===1?1175:880,n===1?1170:876,.22,.24,0,.002);drum(0,.45)};
function fanfare(){
  [0,.28,.56].forEach(a=>bell(a,.26));setTimeout(cheers,850);
}
function cheers(){
  [[392,0,.17],[392,.18,.17],[392,.36,.17],[523,.54,.42],[392,.98,.2],[523,1.2,.26],[659,1.48,1.5]].forEach(([f,a,l])=>{brass(f,a,l,.11);brass(f*.75,a,l,.05)});
  for(const a of[0,.54,1.2,1.48])drum(a,.6);roar(3.4,.42);voices(12,220,520,.9,2.2,.2,1100,1.5);
  hiss('bandpass',2000,1700,.35,4.6,.75,.5,.5,false,claps);
}
const farewell=()=>{brass(440,0,.16,.07);brass(330,.16,.16,.07);brass(294,.32,.4,.07);tone('sine',90,45,.4,.4,.32)};
const welcome=()=>{brass(294,0,.14,.07);brass(440,.14,.35,.07)};
// the beat: faster in the last ten seconds, and again in the last five
function music(){
  if(!ac)return;const quiet=paused||mode==='idle',lv=quiet?0:cheerLv;
  crowdGain.gain.setTargetAtTime(lv*.34,ac.currentTime,.12);crowdHi.gain.setTargetAtTime(lv*lv*.2,ac.currentTime,.12);
  if(mode!=='fight'||paused){nextBeat=0;return}
  const left=T-elp,n=Math.ceil(left);
  if(rate===1&&n<=5&&n>0&&n!==lastTick&&T>6){lastTick=n;tick(n)}
  if(rate===1&&left<=10&&T>=15&&!warned){warned=true;clack()}
  if(alive.length===2&&F.length>2&&!duelled){duelled=true;gong()}
  if(!st.drums)return;const c=ac.currentTime,gap=left<5?.17:left<10?.21:.26;
  if(!nextBeat||nextBeat<c-.3)nextBeat=c+.05;
  while(nextBeat<c+.1){const b=beat++%8,a=nextBeat-c;if(b===0||b===3||b===6)drum(a,b?.3:.42);else if(b===4)rim(a,.16);else rim(a,.06);nextBeat+=gap}
}

/* ---------- cinematic rendering. Quality q: 2 high, 1 medium (phones), 0 basic (the plain cartoon look) ---------- */
const phone=matchMedia('(pointer:coarse)').matches;
// tiling procedural noise
function noise2(per,seed){const g=new Float32Array(per*per);let s=seed*7919+17;for(let i=0;i<g.length;i++){s=(s*16807)%2147483647;g[i]=s/2147483647}
  return(u,v)=>{const x=u*per,y=v*per,i=Math.floor(x),j=Math.floor(y),f=x-i,h=y-j,a=f*f*(3-2*f),b=h*h*(3-2*h),m=n=>((n%per)+per)%per,p=(q,r)=>g[m(r)*per+m(q)];return lerp(lerp(p(i,j),p(i+1,j),a),lerp(p(i,j+1),p(i+1,j+1),a),b)}}
function fbm2(per,oct,seed){const n=[...Array(oct)].map((_,i)=>noise2(per<<i,seed+i));return(u,v)=>{let s=0,a=.5,t=0;for(const f of n){s+=a*f(u,v);t+=a;a*=.5}return s/t}}
function cells(per,seed){const a=noise2(per,seed),b=noise2(per,seed+5);return(u,v)=>{const x=u*per,y=v*per,i=Math.floor(x),j=Math.floor(y);let d1=9,d2=9;for(let q=-1;q<2;q++)for(let r=-1;r<2;r++){const m=(i+q+.001)/per,n=(j+r+.001)/per,dx=i+q+a(m,n)-x,dy=j+r+b(m,n)-y,d=Math.hypot(dx,dy);if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d}return d2-d1}}
// height field -> normal map (RG), roughness (B) and cavity occlusion (A), packed in one texture
function surfaceMaps(kind,n){
  const f1=fbm2(6,4,3),f2=fbm2(32,3,11),c=cells(22,5),H=new Float32Array(n*n),w=TAU*(kind==='canvas'?20:26);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n;let h;
    if(kind==='leather')h=Math.min(1,c(u,v)*3.2)*.75+f2(u,v)*.25;
    else if(kind==='skin')h=f2(u,v)*.6+Math.min(1,c(u,v)*4)*.4;
    else if(kind==='concrete')h=f1(u,v)*.7+f2(u,v)*.3;
    else{const a=Math.sin(u*w),b=Math.sin(v*w);h=.5+.25*((Math.sin(u*w/2)*Math.sin(v*w/2)>0?Math.abs(a):Math.abs(b)))+.25*f2(u,v)}
    H[y*n+x]=h}
  const at=(x,y)=>H[((y+n)%n)*n+(x+n)%n],k={leather:3.2,skin:2,concrete:4,canvas:3.4,cloth:3.4}[kind]*n/256,full=new Uint8Array(n*n*4),pk=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,h=at(x,y),dx=(at(x-1,y)-at(x+1,y))*k,dy=(at(x,y-1)-at(x,y+1))*k,l=1/Math.hypot(dx,dy,1),r=clamp(kind==='leather'?1-h*.8+f1(x/n,y/n)*.3:.25+f1(x/n,y/n)*.9-h*.25,0,1);
    pk[i]=full[i]=(dx*l*.5+.5)*255;pk[i+1]=full[i+1]=(dy*l*.5+.5)*255;full[i+2]=(l*.5+.5)*255;full[i+3]=255;pk[i+2]=r*255;pk[i+3]=clamp(.45+h*.75,0,1)*255}
  const tex=d=>{const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};
  return{packed:tex(pk),normal:tex(full)};
}
// Physical material with maps projected from three sides, baked occlusion and, for skin, light bleeding under the surface
function surface(map,{size=22,bump=1,rough=[.4,.8],skin=0,...o}={}){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,...o});
  m.customProgramCacheKey=()=>'hd'+skin;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{uS:{value:map},uK:{value:1/size},uN:{value:bump},uR:{value:new THREE.Vector2(...rough)}});
    s.vertexShader='attribute float ao;varying float vAo;varying vec3 vOP,vON;varying mat3 vNM;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vAo=ao;vOP=position;vON=normal;
      #ifdef USE_INSTANCING
      vNM=normalMatrix*mat3(instanceMatrix);
      #else
      vNM=normalMatrix;
      #endif`);
    let f=s.fragmentShader.replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness;
      vec3 bw=pow(abs(normalize(vON)),vec3(4.));bw/=bw.x+bw.y+bw.z;
      vec4 tx=texture2D(uS,vOP.zy*uK),ty=texture2D(uS,vOP.xz*uK),tz=texture2D(uS,vOP.xy*uK),ts=tx*bw.x+ty*bw.y+tz*bw.z;
      roughnessFactor=mix(uR.x,uR.y,ts.b);diffuseColor.rgb*=.86+.2*ts.a;`)
      .replace('#include <normal_fragment_maps>',`vec3 dN=vec3(0.,tx.g-.5,tx.r-.5)*bw.x+vec3(ty.r-.5,0.,ty.g-.5)*bw.y+vec3(tz.r-.5,tz.g-.5,0.)*bw.z;
      normal=normalize(normal+vNM*dN/max(length(vNM[0]),1e-4)*uN);`)
      .replace('#include <aomap_fragment>',`float occ=vAo*mix(1.,ts.a,.5);reflectedLight.indirectDiffuse*=occ;reflectedLight.indirectSpecular*=vAo*occ;reflectedLight.directDiffuse*=mix(1.,vAo,.5);reflectedLight.directSpecular*=mix(1.,vAo,.6);`)
      .replace('#include <opaque_fragment>','outgoingLight=(outgoingLight.r+outgoingLight.g+outgoingLight.b<1e4)?clamp(outgoingLight,0.,1.02):diffuseColor.rgb*.3;\n#include <opaque_fragment>');
    if(skin)f=f.replace('#include <lights_physical_pars_fragment>',THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`
      vec3 wr=vec3(.30,.16,.11);vec3 irradiance=pow(saturate((vec3(dot(geometryNormal,directLight.direction))+wr)/(1.+wr)),vec3(1.3))*directLight.color;
      irradiance+=directLight.color*vec3(.42,.12,.06)*pow(saturate(dot(geometryViewDir,-normalize(directLight.direction+geometryNormal*.35))),3.)*.7;`));
    s.fragmentShader='uniform sampler2D uS;uniform float uK,uN;uniform vec2 uR;varying float vAo;varying vec3 vOP,vON;varying mat3 vNM;\n'+f};
  return m;
}
// ambient occlusion baked per vertex: how much of the sky each point loses to the rest of the body and the floor
const BODY=[[0,53,0,12.5],[0,42,0,11],[0,29,0,12.5],[0,61,0,8],[18,57,0,7],[-18,57,0,7],[0,77,0,15],[7.5,13,0,6],[-7.5,13,0,6],[7.5,3,2,7],[-7.5,3,2,7]];
function bakeAO(geo,off){
  const p=geo.attributes.position,n=geo.attributes.normal,a=new Float32Array(p.count).fill(1);
  if(off)for(let i=0;i<p.count;i++){const x=p.getX(i)+off[0],y=p.getY(i)+off[1],z=p.getZ(i)+off[2];let o=1;
    for(const [X,Y,Z,r] of BODY){const dx=X-x,dy=Y-y,dz=Z-z,d=Math.hypot(dx,dy,dz);if(d<r*1.14)continue;const c=(dx*n.getX(i)+dy*n.getY(i)+dz*n.getZ(i))/d;if(c>0)o*=1-Math.min(.9,c*r*r/(d*d)*1.15)}
    a[i]=Math.max(.12,o*(1-.5*Math.exp(-Math.max(0,y)/9)*(.5-.5*n.getY(i))))}
  geo.setAttribute('ao',new THREE.BufferAttribute(a,1));return geo;
}
// contact-hardening soft shadows: sharp where feet touch the canvas, blurrier further away
function softShadows(q){
  const C=THREE.ShaderChunk,k='shadowmap_pars_fragment';C._sm??=C[k];const a='#if defined( SHADOWMAP_TYPE_PCF )',b='#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',i=C._sm.indexOf(a),j=C._sm.indexOf(b,i),n=q>1?16:9,m=q>1?10:6;
  if(i<0||j<0)return;
  C[k]=C._sm.slice(0,i)+a+`
    vec2 px1=1./shadowMapSize;float an=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),bz=0.,bn=0.;
    for(int i=0;i<${m};i++){float g=float(i)*2.39996+an;float z=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/${m}.)*shadowRadius*px1));if(z<shadowCoord.z){bz+=z;bn+=1.;}}
    if(bn>.5){float zr=1150000./(2300.-shadowCoord.z*1800.),zb=1150000./(2300.-bz/bn*1800.),w=clamp((zr-zb)*.085*shadowRadius/20.,1.1,shadowRadius);shadow=0.;
      for(int i=0;i<${n};i++){float g=float(i)*2.39996+an;shadow+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/${n}.)*w*px1,shadowCoord.z);}
      shadow/=${n}.;}
  `+C._sm.slice(j);
}
// High-dynamic-range night sky, painted from noise: stars, moon, drifting cloud and city glow. "studio" adds the ring lights for reflections.
function hdrSky(w,studio){
  const h=w/2,d=new Uint16Array(w*h*4),half=THREE.DataUtils.toHalfFloat,cl=fbm2(5,5,21),st1=noise2(256,9),mo=[-.52,.42,-.74];
  for(let j=0;j<h;j++){const e=((j+.5)/h-.5)*Math.PI,y=Math.sin(e),c=Math.cos(e);for(let i=0;i<w;i++){
    const a=((i+.5)/w-.5)*TAU,x=Math.cos(a)*c,z=Math.sin(a)*c,up=Math.max(0,y),hz=Math.pow(1-up,5),g=.5+.5*Math.cos(a-2.2);
    let r=.012+hz*(.17+.42*g*g),G1=.016+hz*(.06+.13*g*g),b=.05+hz*(.17+.02*g);
    if(y>.02){const s=.16/(y+.22),k=clamp((cl(x*s+.5,z*s+.5)-.47)*3.4,0,1);r=lerp(r,.10+.34*hz*g,k*.8);G1=lerp(G1,.07+.12*hz*g,k*.8);b=lerp(b,.15+.08*hz,k*.8);
      const m=x*mo[0]+y*mo[1]+z*mo[2],halo=Math.pow(Math.max(0,m/.997),220)*.5+Math.pow(Math.max(0,m/.997),24)*.07;r+=halo*.8;G1+=halo*.9;b+=halo*1.1;if(m/.9969>.9990){const f=.75+.4*cl(i/w*30%1,j/h*30%1);r+=5*f;G1+=5.2*f;b+=5.6*f}
      if(!studio&&k<.35){const n=st1(i/w*4%1+(i%7)*.13%1,j/h*2%1+(i*31+j*17)%97/97);if(n>.965&&((i*7349+j*9151)%11)===0){const v=(n-.965)*70*up*1.6;r+=v;G1+=v;b+=v*1.2}}}
    else if(y<=.02){const k=clamp(-y*9,0,1);r=lerp(r,.035,k);G1=lerp(G1,.022,k);b=lerp(b,.04,k)}
    if(studio){if(y>.66&&y<.73&&Math.abs(((a/TAU*4)%1+1)%1-.5)<.2){r+=11;G1+=9.8;b+=8}if(y>-.1&&y<.16){const n=st1(i/w,j/h);r+=n*.16;G1+=n*.09;b+=n*.12}}
    const o=(j*w+i)*4;d[o]=half(r);d[o+1]=half(G1);d[o+2]=half(b);d[o+3]=half(1)}}
  const t=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.wrapS=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const GNOISE=`float hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
  float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fb(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
function skyDome(tex){const m=new THREE.Mesh(new THREE.SphereGeometry(6000,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{t:{value:tex}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;uniform sampler2D t;void main(){vec3 n=normalize(d);gl_FragColor=vec4(texture2D(t,vec2(atan(n.z,n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5)).rgb,1.);}'}));m.renderOrder=-9;return m}
// light shafts: smoke drifting through each beam, fading at its edges and towards the floor
function shaft(uT,cutU){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uT,cut:cutU},
  vertexShader:'varying vec3 w,n;varying float h;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;h=uv.y;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:'varying vec3 w,n;varying float h;uniform float uT;uniform vec4 cut;'+GNOISE+`void main(){if(dot(cut.xyz,w)+cut.w<0.)discard;vec3 v=normalize(cameraPosition-w);
    float e=pow(abs(dot(normalize(n),v)),1.7),s=smoothstep(.25,.85,fb(w*.0085+vec3(uT*.09,-uT*.05,uT*.04)));float a=e*(.25+.95*s)*smoothstep(0.,.35,h)*(.35+.65*h)*.12;gl_FragColor=vec4(vec3(1.,.9,.72)*a,1.);}`})}
// dust floating in the light
function motes(n,uT){const p=new Float32Array(n*3),s=new Float32Array(n);for(let i=0;i<n;i++){p[i*3]=rnd(560,-560);p[i*3+1]=rnd(480);p[i*3+2]=rnd(560,-560);s[i]=Math.random()}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('s',new THREE.BufferAttribute(s,1));
  const m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uT,sc:{value:600}},vertexShader:`attribute float s;varying float a;uniform float uT,sc;void main(){vec3 p=position;float t=uT*(.3+s*.4)+s*50.;p+=vec3(sin(t*.7+s*9.),sin(t*.43),cos(t*.6+s*5.))*26.;p.y=mod(p.y-uT*(3.+s*7.),480.);
    a=(.35+.65*sin(t*2.+s*20.)*sin(t*2.+s*20.))*smoothstep(0.,40.,p.y)*smoothstep(480.,380.,p.y);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(sc*(1.6+s*2.6)/-v.z,1.,9.);}`,
    fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.88,.68)*a*smoothstep(.5,.05,d)*.55,1.);}'}));m.frustumCulled=false;return m}
// the canvas mirrors the fighters: the scene is drawn again from below the ring and blended in by angle and gloss
function mirror(q){
  const T=THREE,s=q>1?768:384,rt=new T.WebGLRenderTarget(s,s,{type:T.HalfFloatType,samples:q>1?4:0}),cam=new T.PerspectiveCamera(),M=new T.Matrix4(),pl=new T.Plane(),v=new T.Vector4(),u=new T.Vector4(),a=V(0,0,0),b=V(0,0,0),bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  return{rt,M,on:true,draw(R,S,main){
    cam.position.setFromMatrixPosition(main.matrixWorld);cam.position.y*=-1;main.getWorldDirection(a);a.y*=-1;b.set(0,1,0).transformDirection(main.matrixWorld);cam.up.set(b.x,-b.y,b.z).negate();cam.up.set(-cam.up.x,-cam.up.y,-cam.up.z);cam.up.set(b.x,-b.y,b.z);
    cam.lookAt(a.add(cam.position));cam.updateMatrixWorld();cam.projectionMatrix.copy(main.projectionMatrix);M.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // cut away everything under the canvas
    pl.set(V(0,1,0),0).applyMatrix4(cam.matrixWorldInverse);v.set(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant);const e=cam.projectionMatrix.elements;u.x=(Math.sign(v.x)+e[8])/e[0];u.y=(Math.sign(v.y)+e[9])/e[5];u.z=-1;u.w=(1+e[10])/e[14];v.multiplyScalar(2/v.dot(u));e[2]=v.x;e[6]=v.y;e[10]=v.z+1;e[14]=v.w;
    R.setRenderTarget(rt);R.clear();R.render(S,cam)}};
}
function canvasMat(map,maps,mir,uT){
  const T=THREE,n=256,f=fbm2(4,5,31),d=new Uint8Array(n*n*4),o=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,u=x/n,v=y/n,k=f(u,v),e=Math.min(u,1-u,v,1-v),c=Math.hypot(Math.min(u,1-u),Math.min(v,1-v));d[i+1]=clamp(.5-(k-.5)*.9,.25,.8)*255;d[i+3]=255;o[i]=255*clamp(.5+e*9,0,1)*clamp(.45+c*6,0,1)*clamp(.8+.3*k,0,1);o[i+3]=255}
  const tex=a=>{const t=new T.DataTexture(a,n,n);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t},nm=maps.normal;nm.repeat.set(26,26);
  const m=new T.MeshStandardMaterial({map,normalMap:nm,normalScale:new T.Vector2(.55,.55),roughnessMap:tex(d),roughness:1,aoMap:tex(o),aoMapIntensity:1});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tR:{value:mir.rt.texture},uM:{value:mir.M},uOn:mir.uOn={value:1}});
    s.vertexShader='uniform mat4 uM;varying vec4 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=uM*modelMatrix*vec4(position,1.);');
    s.fragmentShader='uniform sampler2D tR;uniform float uOn;varying vec4 vR;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(uOn>.5){vec2 ru=vR.xy/vR.w+(normal-nonPerturbedNormal).xy*.03;float an=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),rr=.002+roughnessFactor*.012;vec3 rf=vec3(0.);
        for(int i=0;i<7;i++){float g=float(i)*2.39996+an;rf+=min(texture2D(tR,ru+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/7.)*rr).rgb,vec3(6.));}
        float fr=.17+.83*pow(1.-saturate(dot(normalize(vViewPosition),nonPerturbedNormal)),4.);outgoingLight+=rf/7.*fr*(1.25-roughnessFactor);}
      #include <opaque_fragment>`)};
  return m;
}
// lens and film: glow, motion blur, tone mapping, colour grade, vignette and grain, wrapped round the impact frames
function cinePost(q){
  const T=THREE,mk=(o)=>new T.WebGLRenderTarget(4,4,o),half=T.HalfFloatType,rt=mk({type:half,samples:4}),b1=mk({type:half,depthBuffer:false}),b2=mk({type:half,depthBuffer:false}),vs='varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const base=postFX(),u={...base.u,tD:{value:rt.texture},tB:{value:b1.texture},inv:{value:new T.Matrix4()},prev:{value:new T.Matrix4()},eye:{value:V(0,0,0)},foc:{value:900},mb:{value:0},time:{value:0}};base.rt.dispose();
  const src=base.sc.children[0].material.fragmentShader,taps=q>1?14:8;
  const frag=src.replace('varying vec2 q;',`varying vec2 q;uniform sampler2D tB;uniform mat4 inv,prev;uniform vec3 eye;uniform float foc,mb,time;
    vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
    vec3 grade(vec3 x){float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,1.16);x=mix(x,x*x*(3.-2.*x),.28);
      x+=mix(vec3(-.004,.006,.022),vec3(.024,.008,-.022),smoothstep(.05,.7,l))*(1.-l);return max(x,0.);}
`)
    .replace(/vec3 sum=vec3\(0\.\);.*?col=sum\/12\.;/s,`vec4 wp=inv*vec4(q*2.-1.,1.,1.);vec4 pp=prev*vec4(eye+normalize(wp.xyz/wp.w-eye)*foc,1.);vec2 vel=(q-(pp.xy/pp.w*.5+.5))*mb;float vl=length(vel);vel*=min(1.,.07/max(vl,1e-5));
        float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 sum=vec3(0.);
        if(vl>.0006||blur>.012){for(int i=0;i<${taps};i++){float t=(float(i)+jt)/${taps}.;sum+=min(texture2D(tD,q+vel*(t-.5)+(c-q)*blur*.32*t).rgb,vec3(12.));}col=sum/${taps}.;}else col=texture2D(tD,q).rgb;
        vec2 ca=(q-.5)*dot(q-.5,q-.5)*.010;col.r=mix(col.r,texture2D(tD,q+ca).r,.7);col.b=mix(col.b,texture2D(tD,q-ca).b,.7);
        col+=texture2D(tB,q).rgb*.4;vec2 vg=(q-.5)*vec2(1.,.9);col*=1.-.75*dot(vg,vg);col=grade(aces(col*1.12));
        col+=(fract(sin(dot(q*vec2(913.7,717.3)+fract(time)*71.,vec2(12.9898,78.233)))*43758.5453)-.5)*.011;col=max(col,0.);`);
  const pass=(f,un)=>{const s=new T.Scene(),m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:un,vertexShader:vs,fragmentShader:f,depthTest:false,depthWrite:false}));m.frustumCulled=false;s.add(m);return s};
  const uB={t:{value:rt.texture},d:{value:new T.Vector2()}},uG={t:{value:null},d:{value:new T.Vector2()}};
  const bright=pass('varying vec2 q;uniform sampler2D t;uniform vec2 d;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*d;vec3 c=min(texture2D(t,q+o).rgb,vec3(8.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(1.3,3.,l);}gl_FragColor=vec4(s*.25,1.);}',uB);
  const gauss=pass('varying vec2 q;uniform sampler2D t;uniform vec2 d;void main(){vec3 s=texture2D(t,q).rgb*.227;s+=(texture2D(t,q+d*1.385).rgb+texture2D(t,q-d*1.385).rgb)*.316;s+=(texture2D(t,q+d*3.231).rgb+texture2D(t,q-d*3.231).rgb)*.0703;gl_FragColor=vec4(s,1.);}',uG);
  return{rt,u,sc:pass(frag,u),cam:base.cam,scenes:[bright,gauss],
    size(w,h){rt.setSize(w,h);const k=q>1?4:5,a=Math.max(8,w/k|0),b=Math.max(8,h/k|0);b1.setSize(a,b);b2.setSize(a,b);uB.d.value.set(1.2/w,1.2/h);this.a=a;this.b=b},
    glow(R){R.setRenderTarget(b1);R.render(bright,this.cam);for(let i=0;i<(q>1?3:2);i++){const s=1+i*1.6;uG.t.value=b1.texture;uG.d.value.set(s/this.a,0);R.setRenderTarget(b2);R.render(gauss,this.cam);uG.t.value=b2.texture;uG.d.value.set(0,s/this.b);R.setRenderTarget(b1);R.render(gauss,this.cam)}}};
}
/* ---------- 3D world (three.js). Ground units: the ring is a square reaching RX and RZ each way from the middle, y is up ---------- */
const COL=['#d62839','#1f5fd0','#f2b90f','#16915a','#7b3fb0','#ef7a1a','#0fa3ad','#3b3f4d','#e64f9b','#8bbf2a'];
const SKIN=['#f2cdaa','#dba67c','#ad7449','#7d5236'];
const RX=445,RZ=445,BRONZE='#e0a63c',STEEL='#e8eef5',DARK='#17110f',LEATHER='#6b3a1e',STONE='#d9a970';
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
// A body part shared by every boxer, drawn in one go
function part(scene,geo,mat,cap,shadow=true){
  const m=new THREE.InstancedMesh(geo,mat,cap);m.frustumCulled=false;m.castShadow=shadow;m.count=0;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);scene.add(m);let i=0,o=null;
  if(mat.isMeshToonMaterial){ // the same shape again, slightly swollen and inside out: an ink line
    const k=part.ink??=(()=>{const q=new THREE.MeshBasicMaterial({color:'#120c0b',side:THREE.BackSide});q.onBeforeCompile=z=>{z.vertexShader=z.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=normal*.6;')};return q})();
    o=new THREE.InstancedMesh(geo,k,1);o.instanceMatrix=m.instanceMatrix;o.frustumCulled=false;scene.add(o)}
  return{add(mx,c){if(i>=cap)return;m.setMatrixAt(i,mx);if(c)m.setColorAt(i,c);i++},
    flush(){m.count=i;m.visible=i>0;if(o){o.count=i;o.visible=i>0&&F.length<=120}for(const [a,n] of[[m.instanceMatrix,16],[m.instanceColor,3]]){a.clearUpdateRanges();a.addUpdateRange(0,i*n);a.needsUpdate=true}i=0}};
}
/* An original cast of six exaggerated cartoon fighters: huge arms and chests, small heads, thin legs.
   The shapes are sculpted meshes from MODELS. 100 units tall, feet at 0, facing +z */
function meshOf(name){
  const m=window.MODELS[name],raw=(t,A)=>{const b=atob(t),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new A(u.buffer)},g=new THREE.BufferGeometry(),f=(t,A,k,n)=>new THREE.BufferAttribute(Float32Array.from(raw(t,A),x=>x/k),n);
  g.setAttribute('position',f(m.v,Int16Array,300,3));g.setAttribute('normal',f(m.n,Int8Array,127,3));g.setAttribute('color',f(m.c,Uint8Array,255,3));g.setAttribute('ao',f(m.a,Uint8Array,255,1));g.setIndex(new THREE.BufferAttribute(raw(m.i,Uint16Array),1));return g;
}
const IRIS=['#4a2f18','#2f7fc0','#6b6a5a','#7a45b0','#3b2414','#b06a1a'];
function boxerParts(S,q,maps){
  const T=THREE,Q=Math.PI/2,cyl=(a,b,h,n=28)=>new T.CylinderGeometry(a,b,h,n),box=(x,y,z)=>new T.BoxGeometry(x,y,z),sph=(r,...a)=>new T.SphereGeometry(r,18,12,...a),GOLD='#ffcf3a';
  let mats;
  if(q){const two={side:T.DoubleSide};mats={skin:surface(maps.skin.packed,{size:13,bump:.42,rough:[.36,.6],skin:1,envMapIntensity:.9}),leather:surface(maps.leather.packed,{size:20,bump:.7,rough:[.16,.42]}),boot:surface(maps.leather.packed,{size:12,bump:.9,rough:[.28,.55]}),cloth:surface(maps.cloth.packed,{size:9,bump:.7,rough:[.42,.8],...two}),hair:surface(maps.leather.packed,{size:26,bump:.35,rough:[.34,.62]}),eye:surface(maps.skin.packed,{size:60,bump:0,rough:[.05,.1]}),gold:surface(maps.leather.packed,{size:12,bump:.5,rough:[.2,.42],metalness:.35,emissive:'#3a2200',...two})}}
  else{const g=new T.DataTexture(new Uint8Array([95,95,185,255]),4,1,T.RedFormat);g.minFilter=g.magFilter=T.NearestFilter;g.needsUpdate=true;const m=new T.MeshToonMaterial({vertexColors:true,gradientMap:g,side:T.DoubleSide});mats=new Proxy({},{get:()=>m})}
  const geo={},P=(lod,n,m,cap,k=1)=>part(S,geo[lod+n]??=meshOf(lod+'.'+n),mats[m],cap*k),K=1.16;
  const solid=(rows,m,cap)=>{const g=build(rows);bakeAO(g);return part(S,g,mats[m],cap)},eyes=[-1,1];
  const set=(l,cap)=>({torso:P(l,'torso','skin',cap),torsoF:P(l,'torsoF','skin',cap),vest:P(l,'vest','cloth',cap),upper:P(l,'upper','skin',cap,2),fore:P(l,'fore','skin',cap,2),glove:P(l,'glove','leather',cap,2),thigh:P(l,'thigh','skin',cap,2),shin:P(l,'shin','skin',cap,2),boot:P(l,'boot','boot',cap,2),
    trim:P(l,'trim','cloth',cap),hips:P(l,'hips','cloth',cap),sleeve:P(l,'sleeve','cloth',cap,2),stripe:[P(l,'stripeL','cloth',cap),P(l,'stripeR','cloth',cap)],
    head:[0,1,2,3,4,5].map(i=>P(l,'head'+i,'skin',cap)),brow:[0,1,2,3,4,5].map(i=>P(l,'brow'+i,'hair',cap)),hair:[0,1,2,3,4,5].map(i=>P(l,'hair'+i,i?'hair':'leather',cap)),
    eye:solid(eyes.flatMap(s=>[[sph(2.05*K),'#fbf7f0',s*2.55*K,8.95*K,4.35*K],[sph(.62*K),'#0c0807',s*2.42*K,8.95*K,6.12*K,0,0,0,1,1,.5]]),'eye',cap),iris:solid(eyes.map(s=>[sph(1.12*K),0,s*2.44*K,8.95*K,5.72*K,0,0,0,1,1,.55]),'eye',cap)});
  return{hi:set('hi',16),lo:set('lo',MAX),
    loot:part(S,(()=>{const a=meshOf('lo.glove'),b=a.clone();a.applyMatrix4(new T.Matrix4().makeRotationX(Q).setPosition(-10,9,22));b.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(Q,.4,.7)).setPosition(16,9,16));const o=new T.BufferGeometry(),n=a.attributes.position.count;for(const k of['position','normal','color','ao'])o.setAttribute(k,new T.Float32BufferAttribute([...a.attributes[k].array,...b.attributes[k].array],a.attributes[k].itemSize));const ix=[...a.index.array];o.setIndex([...ix,...ix.map(i=>i+n)]);return o})(),mats.leather,MAX),
    belt:solid([[cyl(11.8,11.8,6.4,28),'#7a1420',0,40.4,0,0,0,0,1,1,.8],[cyl(9.4,9.4,2.6,32),GOLD,0,41,9.9,Q],[cyl(7,7,3.4,6),'#a8741a',0,41,10.1,Q],[cyl(5,5,4.2,32),'#fff0a8',0,41,10.1,Q],[box(5.4,8.6,2.4),GOLD,-9.6,40.6,5.8,0,-.85],[box(5.4,8.6,2.4),GOLD,9.6,40.6,5.8,0,.85]],'gold',1),
    dust:part(S,build([[new T.IcosahedronGeometry(1,1),'#ffffff']]),new T.MeshLambertMaterial({vertexColors:true,emissive:'#4a4a50'}),420),
    chip:part(S,build([[box(1,1,1),0]]),new T.MeshBasicMaterial({vertexColors:true}),900,false),
    blob:q?part(S,(()=>{const g=new T.PlaneGeometry(2,2);g.rotateX(-Math.PI/2);return g})(),new T.MeshBasicMaterial({color:'#120a10',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,map:paintTex(128,128,x=>{const g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(255,255,255,.62)');g.addColorStop(.5,'rgba(255,255,255,.26)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)})}),MAX,false):null,
  };
}
function paintTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function arena(S,q,maps,mir){
  const T=THREE,lam=(c,o)=>q?new T.MeshStandardMaterial({color:c,roughness:.72,...o}):new T.MeshLambertMaterial({color:c,...o}),clad=(mesh,kind,o)=>{if(!q)return mesh;mesh.geometry=mesh.geometry.clone();const g=mesh.geometry,n=g.attributes.position.count;g.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(1),3));bakeAO(g);mesh.material=surface(maps[kind].packed,{color:mesh.material.color,map:mesh.material.map||null,...o});return mesh},add=(g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);S.add(o);return o},FLOOR=-95,E=535;
  const flat={flatShading:true,side:T.DoubleSide},cut=new T.Plane(V(0,0,-1),60),open={clippingPlanes:[cut]}; // cut hides the light rig between the camera and the fight
  const face="Anton,Impact,sans-serif";
  // canvas mat
  const mat=paintTex(1024,1024,x=>{x.fillStyle='#dcd6c8';x.fillRect(0,0,1024,1024);x.fillStyle='#1f58c4';x.fillRect(0,0,1024,56);x.fillRect(0,968,1024,56);x.fillRect(0,0,56,1024);x.fillRect(968,0,56,1024);
    x.strokeStyle='#cf2130';x.lineWidth=20;x.beginPath();x.arc(512,512,212,0,TAU);x.stroke();x.lineWidth=5;x.beginPath();x.arc(512,512,190,0,TAU);x.stroke();
    x.fillStyle='#cf2130';x.textAlign='center';x.textBaseline='middle';x.font='190px '+face;x.fillText('KO',512,520);
    for(let i=0;i<2600;i++){x.fillStyle=Math.random()<.5?'#00000008':'#ffffff18';x.fillRect(rnd(1024),rnd(1024),rnd(16,2),2)}});
  const m=add(new T.PlaneGeometry(E*2,E*2),q?canvasMat(mat,maps.canvas,mir):lam('#fff',{map:mat}));m.layers.set(q?1:0);m.rotation.x=-Math.PI/2;m.receiveShadow=true;
  // apron with lettering
  const ap=paintTex(1024,96,x=>{x.fillStyle='#b81c2a';x.fillRect(0,0,1024,96);x.fillStyle='#ffcf3a';x.fillRect(0,0,1024,8);x.fillStyle='#fff';x.font='56px '+face;x.textAlign='center';x.textBaseline='middle';x.fillText('LAST BOXER STANDING',512,54);for(const X of[180,844]){x.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?11:25;x.lineTo(X+Math.cos(a)*r,52+Math.sin(a)*r)}x.fillStyle='#ffcf3a';x.fill()}});
  for(let i=0;i<4;i++){const g=new T.Group();g.rotation.y=i*Math.PI/2;S.add(g);const o=new T.Mesh(new T.PlaneGeometry(E*2,95),lam('#fff',{map:ap,emissive:'#401015'}));o.position.set(0,FLOOR/2-.5,E);clad(o,'cloth',{size:30,bump:1,rough:[.5,.8]});o.layers.set(q?1:0);g.add(o);
    // three ropes and a tie on each side
    [[34,'#d62839'],[66,'#f6f2ea'],[98,'#1f5fbf']].forEach(([y,c])=>{const r=new T.Mesh(new T.CylinderGeometry(3.6,3.6,960,8),new T.MeshPhongMaterial({color:c,shininess:50}));r.rotation.z=Math.PI/2;r.position.set(0,y,480);r.castShadow=true;clad(r,'cloth',{size:16,bump:1.2,rough:[.28,.55]});g.add(r)});
    for(const X of[-170,170]){const t=new T.Mesh(new T.BoxGeometry(3,66,3),lam('#f6f2ea'));t.position.set(X,66,480);g.add(t)}
    // corner post and pad
    const p=new T.Mesh(new T.CylinderGeometry(9,9,230,12),lam('#8d939c'));p.position.set(492,15,492);p.castShadow=true;clad(p,'concrete',{size:60,bump:.3,rough:[.18,.42],metalness:.85});g.add(p);
    const c=['#d62839','#f6f2ea','#1f5fbf','#f6f2ea'][i],pad=new T.Mesh(new T.BoxGeometry(30,92,14),lam(c));pad.position.set(474,66,474);pad.rotation.y=Math.PI/4;pad.castShadow=true;clad(pad,'leather',{size:44,bump:1,rough:[.26,.55]});g.add(pad);
    const cap=new T.Mesh(new T.SphereGeometry(12,12,8),lam('#ffcf3a'));cap.position.set(492,132,492);clad(cap,'leather',{size:40,bump:.3,rough:[.15,.35],metalness:.9});g.add(cap);
    if(i%2===0)for(let k=0;k<3;k++){const st=new T.Mesh(new T.BoxGeometry(110,28,30),lam('#5a5f6b'));st.position.set(400,FLOOR+14+k*28,E+75-k*28);g.add(st)}
    // big screens; only the ones facing the camera show
    const sc=new T.Mesh(new T.PlaneGeometry(760,210),new T.MeshBasicMaterial({map:screenTex()}));sc.position.set(0,430,-1290);if(q)sc.layers.set(1);g.add(sc)}
  function screenTex(){return S.screen??=paintTex(1024,284,x=>{x.fillStyle='#f6c62d';x.fillRect(0,0,1024,284);x.strokeStyle='#17110f';x.lineWidth=14;x.strokeRect(14,14,996,256);x.fillStyle='#17110f';x.font='190px '+face;x.textAlign='center';x.textBaseline='middle';x.fillText('MAIN EVENT',512,152)})}
  // floor and square terraces
  const ground=add(new T.CircleGeometry(4200,32),lam('#2a2130'),0,FLOOR-1);ground.rotation.x=-Math.PI/2;if(q){const n=maps.concrete.normal;n.repeat.set(60,60);Object.assign(ground.material,{normalMap:n,roughness:.45});ground.layers.set(1)}
  const R0=690,DR=46,DY=19,ROWS=12,steps=[[R0-26,FLOOR]];for(let k=0;k<ROWS;k++)steps.push([R0-26+k*DR,FLOOR+(k+1)*DY],[R0+20+k*DR,FLOOR+(k+1)*DY]);steps.push([R0+20+ROWS*DR,q?300:620]);
  const lg=new T.LatheGeometry(steps.map(([r,y])=>new T.Vector2(r*Math.SQRT2,y)),4);const terr=add(lg,lam('#4a3550',flat));terr.rotation.y=Math.PI/4;if(q)terr.layers.set(1);
  // crowd, bouncing on the graphics card
  const spots=[];for(let k=0;k<ROWS;k++){const h=R0+k*DR,n=Math.floor(h*2/32);for(let s=0;s<4;s++)for(let i=0;i<n;i++){if(Math.random()<.06)continue;const u=-h+(i+.5)*h*2/n+rnd(4,-4),a=s*Math.PI/2;spots.push([u*Math.cos(a)+h*Math.sin(a),FLOOR+(k+1)*DY,-u*Math.sin(a)+h*Math.cos(a)])}}
  const uT={value:0},uC={value:0},mx=new T.Matrix4(),k=new T.Color(),fan=()=>{const m=new T.MeshLambertMaterial();m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.uniforms.uC=uC;s.vertexShader='uniform float uT,uC;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y+=abs(sin(uT*6.+instanceMatrix[3][0]*.7+instanceMatrix[3][2]))*uC*17.;')};return m};
  const bodies=new T.InstancedMesh(new T.CylinderGeometry(7,10,30,7),fan(),spots.length),heads=new T.InstancedMesh(new T.IcosahedronGeometry(7.6,1),fan(),spots.length);
  spots.forEach(([X,y,Z],i)=>{bodies.setMatrixAt(i,mx.makeTranslation(X,y+15,Z));heads.setMatrixAt(i,mx.makeTranslation(X,y+36,Z));bodies.setColorAt(i,k.set(COL[Math.random()*10|0]));heads.setColorAt(i,k.set(SKIN[Math.random()*4|0]))});if(q)for(const m of[bodies.material,heads.material])m.color.multiplyScalar(1.7);
  bodies.frustumCulled=heads.frustumCulled=false;S.add(bodies,heads);if(q){bodies.layers.set(1);heads.layers.set(1)}
  // camera flashes in the stands
  const flash=new T.InstancedMesh(new T.IcosahedronGeometry(11,1),new T.MeshBasicMaterial({color:new T.Color('#fff').multiplyScalar(q?7:1),fog:false}),14);flash.frustumCulled=false;flash.count=0;S.add(flash);
  // light rig with visible beams
  const cutU={value:new T.Vector4(0,0,-1,60)};
  if(q){const d=motes(q>1?620:320,uT);d.layers.set(1);S.add(d);for(const [x,z] of[[1,1],[1,-1],[-1,1],[-1,-1]]){const w=new T.Mesh(new T.CylinderGeometry(9,11,790,10),lam('#565b68',{...open,metalness:.7,roughness:.4}));w.position.set(x*600,300,z*600);S.add(w)}}
  for(let i=0;i<4;i++){const g=new T.Group();g.rotation.y=i*Math.PI/2;S.add(g);for(const [y,z] of[[640,430],[680,430]]){const b=new T.Mesh(new T.BoxGeometry(880,8,8),lam('#6d7280',open));b.position.set(0,y,z);g.add(b)}
    for(let j=-3;j<4;j++){const l=new T.Mesh(new T.CylinderGeometry(13,19,34,12),lam('#23202a',open));l.position.set(j*120,618,430);l.rotation.x=.4;g.add(l);const b=new T.Mesh(new T.SphereGeometry(13,10,8),new T.MeshBasicMaterial({color:new T.Color('#fff6d8').multiplyScalar(q?6:1),...open}));b.position.set(j*120,604,424);g.add(b)}
    const co=new T.Mesh(new T.ConeGeometry(330,640,q?40:28,1,true),q?shaft(uT,cutU):new T.MeshBasicMaterial({color:'#fff1cc',transparent:true,opacity:.045,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false,...open}));co.position.set(0,300,330);co.rotation.x=.3;if(q)co.layers.set(1);g.add(co)}
  let nextF=0;
  return{uT,uC,cut,cutU,flashes(t,lv){if(t<nextF)return;nextF=t+.09;flash.count=lv>.2?Math.floor(rnd(lv*7)):0;for(let i=0;i<flash.count;i++){const s=spots[Math.random()*spots.length|0],r=rnd(1.3,.5);mx.makeScale(r,r,r);mx.setPosition(s[0],s[1]+44,s[2]);flash.setMatrixAt(i,mx)}flash.instanceMatrix.needsUpdate=true}};
}
function world(q){
  const T=THREE,R=new T.WebGLRenderer({canvas:$('gl'),antialias:!q,powerPreference:'high-performance'}),S=new T.Scene();
  R.localClippingEnabled=true;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;S.background=new T.Color('#171019');S.fog=new T.Fog('#171019',1500,3600);
  let maps,mir,dome;
  if(q){
    R.shadowMap.type=T.PCFShadowMap;R.shadowMap.autoUpdate=false;R.info.autoReset=true;softShadows(q);
    const n=q>1?256:128;maps={skin:surfaceMaps('skin',n),leather:surfaceMaps('leather',n),cloth:surfaceMaps('cloth',n),canvas:surfaceMaps('canvas',n),concrete:surfaceMaps('concrete',n)};
    const pm=new T.PMREMGenerator(R),e=hdrSky(256,true);S.environment=pm.fromEquirectangular(e).texture;e.dispose();pm.dispose();
    dome=skyDome(hdrSky(q>1?1536:768));dome.layers.set(1);S.background=null;S.fog=new T.Fog('#2a1626',1700,5200);mir=mirror(q);
  }
  S.add(new T.HemisphereLight('#cfc6ff','#7a4a58',q?.85:1.25));
  const key=new T.SpotLight('#fff0d6',q?3.1:2.7,0,.56,.45,0);key.position.set(-260,1450,330);key.castShadow=true;key.shadow.mapSize.set(q===1?1024:2048,q===1?1024:2048);if(q)key.shadow.radius=q>1?22:12;key.shadow.camera.near=500;key.shadow.camera.far=2300;key.shadow.normalBias=1.5;key.shadow.bias=-.0004;S.add(key,key.target);
  for(const [c,x,z] of[['#ff5a4a',-1,.5],['#5a8cff',1,-.5]]){const l=new T.DirectionalLight(c,q?.75:.55);l.position.set(x*600,260,z*600);S.add(l)}
  const cam=new T.PerspectiveCamera(38,1,5,9000);
  const envG=new T.Group();S.add(envG);R.setClearColor('#000',0);
  G={R,S,cam,envG,q,mir,fx:q?cinePost(q):postFX(),env:arena(envG,q,maps,mir),p:boxerParts(S,q,maps),yaw:.35,tx:0,tz:0,ty:0,d:1500,pitch:.62,grab:0,ratio:Math.min(q===1?1.75:2,devicePixelRatio||1),slow:0,skin:SKIN.map(c=>new T.Color(c)),iris:IRIS.map(c=>new T.Color(c)),col:COL.map(c=>new T.Color(c))};
  if(q){cam.layers.enable(1);envG.add(dome);G.fill=new T.DirectionalLight('#ffe9d8',.75);S.add(G.fill)}
  // drag to look around; vertical swipes still scroll the page on a phone
  const g=$('gl');let last=null;
  g.addEventListener('pointerdown',e=>{last=[e.clientX,e.clientY];g.setPointerCapture(e.pointerId)});
  g.addEventListener('pointermove',e=>{if(!last)return;G.yaw-=(e.clientX-last[0])*.006;if(e.pointerType==='mouse')G.lift=clamp((G.lift||0)+(e.clientY-last[1])*.004,-.35,.6);last=[e.clientX,e.clientY];G.grab=now+4});
  for(const n of['pointerup','pointercancel'])g.addEventListener(n,()=>last=null);
}
function resize(){
  const b=$('stage').getBoundingClientRect();if(b.width<2)return;W=b.width;H=b.height;D=Math.min(2,devicePixelRatio||1);cv.width=W*D;cv.height=H*D;
  if(G){G.R.setPixelRatio(G.ratio);G.R.setSize(W,H,false);G.fx.size?G.fx.size(Math.round(W*G.ratio),Math.round(H*G.ratio)):G.fx.rt.setSize(Math.round(W*G.ratio),Math.round(H*G.ratio));G.cam.aspect=W/H;G.cam.updateProjectionMatrix()}
}
/* one boxer: work out each joint, then hand its matrix to the shared parts */
let M;
function pose(f,t){
  if(!M){M={};for(const k of['r','b','j','a'])M[k]=new THREE.Matrix4()}
  const {r,b,j,a}=M,A=G.p,near=f===champ||shot&&(f===shot.k||f===shot.v)||F.length<=(G.q===1?6:14),P=near?A.hi:A.lo,k=f.s/100,dead=f.dead?t-f.dead:0,skin=G.skin[f.skin],col=G.col[f.col],K=f.kind,slim=K===3;
  const T=(m,x,y,z)=>m.multiply(a.makeTranslation(x,y,z)),X=(m,v)=>m.multiply(a.makeRotationX(v)),Y=(m,v)=>m.multiply(a.makeRotationY(v)),Z=(m,v)=>m.multiply(a.makeRotationZ(v));
  if(f.dead&&dead>3.2){const q=k*.8;r.makeTranslation(f.x,0,f.z);Y(r,f.yaw);r.multiply(a.makeScale(q,q,q));A.loot.add(r,col);return} // only the gloves stay on the mat
  if(A.blob){const z=k*(f.dead?36:30);r.makeScale(z,1,z);r.setPosition(f.x,.7,f.z);A.blob.add(r)}
  const fly=f.dead?Math.max(0,Math.sin(Math.min(1,dead/.5)*Math.PI))*f.s*.32:0;
  r.makeTranslation(f.x,fly-(f.dead?Math.max(0,dead-2.3)*f.s*.5:0),f.z);Y(r,f.yaw);
  if(f.dead){const p=Math.min(1,dead/.5);T(r,0,13*k*p,0);X(r,-Math.PI/2*p)}
  r.multiply(a.makeScale(k*f.bulk*.96,k*.96,k*f.bulk*.96));
  const free=f.dead||f.cheer,hop=f.cheer?Math.abs(Math.sin(t*8+f.seed))*8:0;T(r,0,hop,0);
  // boxer's rhythm: a light bounce on the toes, weight rolling from foot to foot, and slips and ducks under punches
  const busy=f.swing>0?.35:1,calmBody=free||f.still,bob=calmBody?0:Math.abs(Math.sin(t*3.5+f.seed))*2.3*busy,roll=calmBody?0:Math.sin(t*1.75+f.seed)*busy;
  const dg=f.dodge>0?Math.sin((1-f.dodge/.46)*Math.PI):0,side=f.dk||0,drop=(free?.6:5)+bob+dg*(side?4.5:10),bx=roll*1.7+dg*side*5.5,bz=(calmBody?0:Math.cos(t*1.75+f.seed)*1.1)+dg*(side?1.5:3);
  // footwork: each foot stays planted while the body moves over it, then slides to its next spot. Feet never cross.
  const inv=100/f.s,vf=clamp((f.vf||0)*inv*.13,-7.5,7.5),vl=clamp((f.vl||0)*inv*.13,-6.5,6.5),go=Math.min(1,Math.hypot(vf,vl)/2.2);
  for(const s of[-1,1]){const lead=s>0;j.copy(r);
    if(f.dead){const th=-.35-s*.25,sh=.3-s*.2;T(j,s*5.6,40.6,0);Z(j,s*.24);X(j,th);P.thigh.add(j,skin);P.sleeve.add(j,col);P.stripe[lead?0:1].add(j);T(j,0,-18,0);X(j,sh-th);P.shin.add(j,skin);P.boot.add(j);continue}
    let ph=(f.step+(lead===(vf>=0)?0:.68))%1,o,up;if(ph<.6){o=1-ph/.3;up=0}else{const u=(ph-.6)/.4;o=lerp(-1,1,u*u*(3-2*u));up=Math.sin(u*Math.PI)*2.6*go}
    const heel=f.cheer?0:(lead?.05:.34)+bob*.05+up*.05,hx=s*5.6+bx*.55,H=40.6-drop,fx=(f.cheer?s*7:lead?6.6:-8)+vl*o,fz=(f.cheer?0:lead?8.4:-8.6)+vf*o,dx=fx-hx,dy=5+up+Math.sin(heel)*4.2-H,dz=fz-bz*.6;
    const rz=Math.atan2(dx,-dy),dn=Math.hypot(dx,dy),d=clamp(Math.hypot(dn,dz),8,35.7),al=-Math.atan2(dz,dn),th=al-Math.acos(d/36),sh=al+Math.acos(d/36);
    T(j,hx,H,bz*.6);Z(j,rz);X(j,th);P.thigh.add(j,skin);P.sleeve.add(j,col);P.stripe[lead?0:1].add(j);T(j,0,-18,0);X(j,sh-th);P.shin.add(j,skin);
    T(j,0,-18,0);X(j,-sh);Z(j,-rz);Y(j,f.cheer?s*.25:lead?-.12:-.62);X(j,heel);T(j,0,18,0);P.boot.add(j)}
  // e is how far the punch is thrown: a short wind-up, a snap out, then back to guard
  const p=f.swing>0?1-f.swing/.36:-1,e=p<0?0:p<.3?-.35*p/.3:p<.5?lerp(-.35,1,(p-.3)/.2):lerp(1,0,(p-.5)/.5),kd=f.punch|0,arm=kd===0||kd===4?1:-1,ouch=f.ouch>0?f.ouch/.28:0;
  const tw=(free?0:-.34)+roll*.07+(p>=0?-arm*e*(kd===0?.4:.85):0),br=1+Math.sin(t*2.6+f.seed)*.012;
  b.copy(r);T(b,bx*.75,42-(f.dead?0:drop),bz);if(!free)Z(b,-roll*.045-dg*side*.42);Y(b,tw);if(!free)X(b,.19-ouch*.5+dg*(side?.14:.5)+(kd===2?-e*.16:e*.12)-clamp(f.aim,-.4,.3)*(.35+Math.max(0,e)*.35));b.multiply(a.makeScale(br,1,br));T(b,0,-37,0);
  (slim?P.torsoF:P.torso).add(b,skin);if(slim)P.vest.add(b,col);P.hips.add(b,col);P.trim.add(b);if(f.crown)A.belt.add(b);
  j.copy(b);T(j,0,75,4.2);Y(j,-tw*.85);X(j,(free?-.04:.05)-ouch*.6-dg*(side?.05:.3));Z(j,free?0:roll*.04+dg*side*.22);P.head[K].add(j,skin);P.brow[K].add(j);P.hair[K].add(j,K?null:col);P.eye.add(j);P.iris.add(j,G.iris[K]);
  const w=slim?17.4:23.4;
  for(const s of[-1,1]){const cov=f.guard>0?Math.min(1,f.guard/.12):dg*.7,sway=Math.sin(t*3.5+f.seed+s*.9)*.06;let sh=lerp(s>0?-.98:-.62,-1.02,cov)+sway,fo=lerp(s>0?-2.2:-2.42,-2.72,cov)+sway*1.4,out=lerp(s>0?.34:.42,.46,cov)*s; // shoulder angle, forearm angle, elbow out
    if(f.dead){sh=-2.2-s*.3;fo=sh-.2;out=-.6*s}
    else if(f.cheer){sh=-2.62+Math.sin(t*8+s)*.1;fo=-3.0;out=-.3*s}
    else if(p>=0&&s===arm){
      const g0=sh,f0=fo;out=lerp(out,-.3*s,Math.max(0,e));
      if(kd===4){const q=Math.max(0,e);j.copy(b);T(j,s*w,66.5,0);Y(j,s*lerp(.75,-.62,q));X(j,lerp(-.9,-1.62,Math.min(1,q*1.6+.3))-q*f.aim);P.upper.add(j,skin);T(j,0,-17,0);Z(j,-s*1.45);P.fore.add(j,skin);P.glove.add(j,col);continue} // lead hook
      if(kd<2){sh=lerp(g0,-1.92,e);fo=lerp(f0,-1.92,e)}
      else if(kd===2){sh=lerp(-.35,-2.02,e);fo=lerp(-1.8,-2.75,e)}
      else{sh=lerp(-1.75,-1.8,e);fo=lerp(-3.2,-1.62,e)}}
    if(p>=0&&s===arm){const q=Math.max(0,e)*f.aim;sh-=q;fo-=q}
    j.copy(b);T(j,s*w,66.5,0);Z(j,out);X(j,sh);P.upper.add(j,skin);T(j,0,-17,0);X(j,fo-sh);P.fore.add(j,skin);P.glove.add(j,col)}
}
function camera(dt){
  const c=G.cam,vf=Math.tan(38*Math.PI/360),hf=vf*c.aspect;let x=0,z=0,rad=580,ty=0,pitch=.66,d;
  const won=mode==='won'&&phaseT>KO&&!shot;
  if(won){x=champ.x;z=champ.z;ty=champ.s*.56;pitch=.13;d=(champ.s*.65+size*.4)*Math.max(1.08/vf,.74/hf)}
  else{
    if((mode==='fight'||mode==='idle')&&alive.length){for(const f of alive){x+=f.x;z+=f.z}x/=alive.length;z/=alive.length;rad=0;for(const f of alive)rad=Math.max(rad,Math.hypot(f.x-x,f.z-z));rad=clamp(rad+size*1.1,mode==='idle'?(F.length<=4?235:320):size*1.45,580);pitch=lerp(.36,.66,clamp((rad-200)/300,0,1));ty=size*.45}
    d=Math.max(rad/hf,rad*.86/vf)*1.04;
  }
  let pace=won?3.2:1.5;direct(dt);
  if(wild()&&!won){const w={x,z,ty,pitch,d};pace=animeCamera(dt,vf,hf,w);({x,z,ty,pitch,d}=w)}else G.roll=(G.roll||0)*(1-Math.min(1,dt*6));
  const e=1-Math.exp(-dt*pace),first=!G.ready;for(const [k,v] of[['tx',x],['tz',z],['ty',ty],['d',d],['pitch',pitch]])G[k]=first?v:lerp(G[k],v,e);G.ready=true;
  if(now>G.grab){G.lift=(G.lift||0)*(1-Math.min(1,dt));if(!calm.matches&&!paused&&!(wild()&&mode==='fight'))G.yaw+=dt*(won?.22:.06)}
  const pt=clamp(G.pitch+(G.lift||0)*(won?.4:1),.06,1.35),X=G.tx+Math.sin(G.yaw)*Math.cos(pt)*G.d,Z=G.tz+Math.cos(G.yaw)*Math.cos(pt)*G.d;let Y=G.ty+Math.sin(pt)*G.d;
  const out=Math.max(Math.abs(X),Math.abs(Z));if(out>600)Y=Math.max(Y,60+(out-600)*.5); // stay above the stands
  G.env.cut.normal.set(-Math.sin(G.yaw),0,-Math.cos(G.yaw));G.env.cutU.value.set(-Math.sin(G.yaw),0,-Math.cos(G.yaw),60);
  c.position.set(X+rnd(shake,-shake),Y+rnd(shake,-shake),Z);c.lookAt(G.tx,G.ty,G.tz);c.rotateZ(G.roll||0);
  const fov=38+(G.kick||0)+(shot&&!shot.hit?5:0);if(Math.abs(fov-c.fov)>.01){c.fov=fov;c.updateProjectionMatrix()}c.updateMatrixWorld();if(G.fill)G.fill.position.copy(c.position).setY(c.position.y+160).sub(v3.set(G.tx,G.ty,G.tz));
}

/* ---------- anime direction: impact frames, speed lines, hit-stop and a restless camera ---------- */
const SFX=['BOOG!','BLAG!','SAPOL!','BAGSAK!','KABOG!'],LAST=['TUMBA!','TULOG!','PLAKDA!'],hits=[];let rt=0,shot=null,lastShot=-9;
const wild=()=>!!G&&st.anime&&!calm.matches;
// Close-up on one knockout. Never more than one flash sequence every couple of seconds.
function openShot(e,final){
  const k=e.k&&!e.k.dead?e.k:nearest(e.v),a=Math.atan2(e.v.x-k.x,e.v.z-k.z)+Math.PI/2;
  let d=(a-G.yaw)%Math.PI;if(d>Math.PI/2)d-=Math.PI;if(d<-Math.PI/2)d+=Math.PI; // film side-on, from the nearer side
  const dir=Math.random()<.5?1:-1;
  shot={v:e.v,k,final,dir,yaw:G.yaw+d,t0:rt,hit:0,sfx:final?LAST[pick(LAST.length)]:SFX[pick(SFX.length)]};
  G.yaw=shot.yaw+dir*1.1;G.blur=.5;whoosh(.4);
}
function landShot(v,k){
  shot.k=k;shot.hit=rt;shot.seed=rnd(50);k.swing=.18;if(k.punch===2)k.punch=4;k.punch=Math.random()<.6?1:3;v.ouch=.28;
  const a=Math.atan2(v.x-k.x,v.z-k.z);const gap=(v.s+k.s)*.31;k.x=v.x-Math.sin(a)*gap;k.z=v.z-Math.cos(a)*gap;k.aim=clamp(Math.atan2((v.s-k.s)*.84,gap*.85),-.75,.75);k.vx=k.vz=0;let d=(a+Math.PI/2-G.yaw)%Math.PI;if(d>Math.PI/2)d-=Math.PI;if(d<-Math.PI/2)d+=Math.PI;shot.yaw=G.yaw+d;
  tone('sine',74,26,shot.final?1.6:.9,1,0,.002);hiss('lowpass',5200,140,.6,shot.final?.9:.5,.8,0,.001);
}
// 0 = normal picture, 1 = black, 2 = white, 3 = colour
function ink(){if(!shot?.hit)return 0;const a=rt-shot.hit;return a<.075?1:a<(shot.final?.18:.16)?2:shot.final&&a<.29?3:0}
// how fast the action runs: frozen on impact, then slow motion easing back to full speed
function tempo(){if(!shot?.hit)return 1;const a=rt-shot.hit,f=shot.final?.29:.16;return a<f?0:clamp(.14+(a-f)*(shot.final?.45:1.3),0,1)}
function direct(dt){
  if(shot&&(shot.hit?rt-shot.hit>(shot.final?1.75:.85):rt-shot.t0>1.2)){lastShot=rt;shot=null;G.nextW=rt+.7;G.roll=-G.roll;G.blur=.45;whoosh(.2)}
  G.blur=(G.blur||0)*Math.exp(-dt*6);G.kick=(G.kick||0)*Math.exp(-dt*9);
}
function animeCamera(dt,vf,hf,want){
  let rollT=0,yawT=null,rate=4.5;
  if(shot){
    const {k,v}=shot,s=Math.max(k.s,v.s*.95),a=shot.hit?rt-shot.hit:0,q=shot.hit?.38:.5,out=shot.hit?1+Math.min(.55,a*.6):1.5-Math.min(.5,(rt-shot.t0)*1.4);
    Object.assign(want,{x:lerp(k.x,v.x,q),z:lerp(k.z,v.z,q),ty:s*.62,pitch:shot.hit?.05+a*.22:.1,d:s*Math.max(.95/vf,.78/hf)*out});
    rollT=shot.dir*(shot.hit?.2:.12);yawT=shot.yaw+(shot.hit?-shot.dir*a*.75:0);rate=13;
  }else if(mode==='intro'){G.yaw+=dt*2.1;want.pitch=.42;want.d*=lerp(.62,1,clamp(phaseT/2,0,1))}
  else if(mode==='fight'){
    if(rt>(G.nextW||0)&&now>G.grab){ // whip to a new angle, sometimes onto one pair
      G.nextW=rt+rnd(2.4,1.3);G.wy=G.yaw+(Math.random()<.5?-1:1)*rnd(1.7,.7);G.wp=rnd(.12,-.24);G.wr=rnd(.13,-.13);G.blur=.4;
      G.pair=alive.length>3&&Math.random()<.5?alive[pick(alive.length)]:null;if(alive.length<60)whoosh(.1)}
    const f=G.pair;if(f&&!f.dead){const s=size*2.1;want.x=f.x;want.z=f.z;want.ty=size*.5;want.d=Math.max(s/hf,s*.86/vf)}
    if(G.wy!=null&&now>G.grab){G.wy+=dt*.22;yawT=G.wy}want.pitch=clamp(want.pitch+(G.wp||0),.16,.8);rollT=G.wr||0;rate=5.5;
  }
  if(yawT!=null)G.yaw+=(yawT-G.yaw)*(1-Math.exp(-dt*(shot?11:7)));
  G.roll=lerp(G.roll||0,rollT,1-Math.exp(-dt*8));return rate;
}
function postFX(){
  const T=THREE,rt2=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4}),u={tD:{value:rt2.texture},c:{value:new T.Vector2(.5,.5)},mode:{value:0},blur:{value:0},lines:{value:0},seed:{value:0},asp:{value:1},px:{value:new T.Vector2()}};
  const m=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
    varying vec2 q;uniform sampler2D tD;uniform vec2 c,px;uniform float mode,blur,lines,seed,asp;
    float h(float n){return fract(sin(n*127.1+seed*31.7)*43758.5453);}
    float spike(float a,float n,float r,float r0){float u=a*n,i=mod(floor(u),n),f=abs(fract(u)-.5)*2.,k=h(i);return step(f+.002,clamp((r-r0-k*.5)*(.5+k)*1.9,0.,.94));}
    void main(){
      vec2 p=(q-c)*vec2(asp,1.);float r=length(p),a=atan(p.y,p.x)/6.2831853+.5;vec3 col;
      if(mode>.5){
        vec4 s=texture2D(tD,q);float l=dot(s.rgb,vec3(.3,.59,.11)),e=0.;
        for(int i=0;i<8;i++){float t=float(i)*.7853982;e=max(e,abs(s.a-texture2D(tD,q+vec2(cos(t),sin(t))*px*3.).a));}
        float b=max(spike(a,58.,r,.2),spike(a,130.,r,.34));
        vec3 K=vec3(.006),Wh=vec3(1.),Rd=vec3(.72,.012,.022),Ye=vec3(1.,.62,.02);
        float hi=step(.2,l);
        if(mode<1.5){col=mix(K,Wh,b);col=mix(col,mix(Rd,Wh,hi),step(.5,s.a));}
        else if(mode<2.5){col=mix(Wh,K,b);col=mix(col,mix(K,Wh,step(.42,l)),step(.5,s.a));}
        else{col=mix(Ye,Rd,b);col=mix(col,mix(K,Wh,step(.36,l)),step(.5,s.a));}
        col=mix(col,mode<1.5?Wh:K,step(.35,e));
        float j=abs(fract(a*11.)-.5)*2.,rr=.055+.085*j*(.6+.8*h(floor(a*11.)+90.)); // burst where the glove lands
        col=mix(col,K,step(r,rr+.012));col=mix(col,mode<1.5?Rd:mode<2.5?Rd:Wh,step(r,rr));col=mix(col,Wh,step(r,rr*.5));
      }else{
        vec3 sum=vec3(0.);for(int i=0;i<12;i++)sum+=texture2D(tD,q+(c-q)*blur*.32*float(i)/11.).rgb;col=sum/12.;
        float b=max(spike(a,90.,r,.5),spike(a,170.,r,.58));col=mix(col,vec3(1.),b*lines);
      }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`});
  const sc=new T.Scene();sc.add(new T.Mesh(new T.PlaneGeometry(2,2),m));sc.children[0].frustumCulled=false;
  return{rt:rt2,u,sc,cam:new T.Camera()};
}
function paint(t){
  const {R,S,cam,fx,envG,q,mir}=G,m=wild()?ink():0,on=q||wild()&&(m||G.blur>.02||shot);
  if(!on){R.render(S,cam);return}
  const u=fx.u;u.mode.value=m;u.blur.value=G.blur;u.lines.value=!wild()?0:shot?.55:clamp(G.blur*1.6,0,.5);u.seed.value=m?shot.seed+m:Math.floor(rt*14)%97;u.asp.value=W/H;u.px.value.set(1/fx.rt.width*G.ratio,1/fx.rt.height*G.ratio);
  if(shot){const f=shot.v;v3.set(lerp(shot.k.x,f.x,.72),f.s*.84,lerp(shot.k.z,f.z,.72)).project(cam);u.c.value.set(v3.x*.5+.5,v3.y*.5+.5)}else u.c.value.set(.5,.5);
  const bg=S.background;if(m){envG.visible=false;S.background=null}
  if(q){
    G.n=(G.n||0)+1;if(mir.on&&!m&&(q>1||G.n%2))mir.draw(R,S,cam);if(mir.uOn)mir.uOn.value=mir.on?1:0;
    R.shadowMap.needsUpdate=true;u.time.value=t;u.eye.value.copy(cam.position);u.foc.value=G.d;
    G.vp??=new THREE.Matrix4();G.vq??=new THREE.Matrix4();G.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);u.inv.value.copy(G.vp).invert();u.prev.value.copy(G.n>1?G.vq:G.vp);G.vq.copy(G.vp);u.mb.value=calm.matches||m?0:.65;
  }
  R.setRenderTarget(fx.rt);R.clear();R.render(S,cam);if(q&&!m)fx.glow(R);R.setRenderTarget(null);envG.visible=true;S.background=bg;R.render(fx.sc,fx.cam);
}
// little burst on ordinary hits, big lettering on the knockout
function comic(){
  for(let i=hits.length;i--;)if(rt-hits[i].t>.13)hits.splice(i,1);
  if(ink())return;
  for(const h of hits){v3.set(h.x,h.y,h.z).project(G.cam);if(v3.z>1)continue;const x=(v3.x+1)*W/2,y=(1-v3.y)*H/2,r=h.s*(W+H)/G.d*.32*(.7+(rt-h.t)*4);
    for(const [k,c] of[[1.25,'#17110f'],[1,'#ffcf3a'],[.55,'#fff']]){ctx.beginPath();for(let i=0;i<18;i++){const a=i*Math.PI/9+h.a,q=r*k*(i%2?.45:.8+((i*7)%5)*.09);ctx.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}ctx.closePath();ctx.fillStyle=c;ctx.fill()}}
  if(shot?.hit){const a=rt-shot.hit,z=Math.min(W*.2,H*.24)*(1+.5*Math.exp(-(a-.16)*16)),al=clamp((shot.final?1.6:.8)-a,0,.2)*5;ctx.save();ctx.globalAlpha=al;ctx.translate(W*(shot.dir>0?.31:.69),H*.36);ctx.rotate(-shot.dir*.2);ctx.transform(1,0,-.18,1,0,0);
    ctx.font=`${z}px "Dela Gothic One","Hiragino Kaku Gothic StdN","Yu Gothic",sans-serif`;const fit=Math.min(1,W*.5/ctx.measureText(shot.sfx).width);ctx.scale(fit,fit);ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='miter';ctx.miterLimit=3;const j=()=>rnd(3,-3),X=j(),Y=j();
    for(const [w,c] of[[z*.3,'#17110f'],[z*.15,'#fff']]){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.strokeText(shot.sfx,X,Y)}ctx.fillStyle='#e0182a';ctx.fillText(shot.sfx,X,Y);ctx.restore();ctx.textBaseline='alphabetic'}
}

/* ---------- battle ---------- */
let F=[],alive=[],P=[],mode='idle',T=30,elp=0,ev=[],evi=0,rate=1,paused=false,phaseT=0,cheerLv=.15,shake=0,now=0,size=80,champ=null,wonShown=false;const KO=1.75; // seconds held on the final knockout
const sizeFor=n=>clamp(Math.sqrt(RX*RZ*3.4/Math.max(1,n))*.8,21,132);
// every name gets its own build: [height, width]. The same name always gets the same one, and size never changes the odds.
const BUILDS=[[.74,.96],[.8,1.22],[.86,.86],[.92,1.08],[1,1],[1,1.16],[1.08,.88],[1.12,1.1],[1.2,.96],[1.28,1.2]];
function build4(name,i){let h=2166136261;for(const c of name.toLowerCase())h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;h=(h^(h>>>13))>>>0;const [t,b]=BUILDS[h%BUILDS.length];return{tall:t+((h>>>8)%7-3)*.008,bulk:b+((h>>>16)%7-3)*.01,aim:0}}
function muster(list){
  const n=list.length,g=Math.PI*(3-Math.sqrt(5)),spots=shuffle([...Array(n).keys()]);
  F=list.map((name,i)=>{const r=Math.sqrt((spots[i]+.6)/n)*.95,a=spots[i]*g+.4,x=Math.cos(a)*r*RX,z=Math.sin(a)*r*RZ;
    return{name,x,z,vx:0,vz:0,yaw:Math.atan2(-x,-z),col:i%10,kind:(i+(i/30|0))%6,...build4(name,i),skin:(i*3+(i/4|0))%4,hp:1,cd:rnd(1.4),swing:0,struck:false,step:rnd(6),move:0,seed:rnd(9),re:0,tg:null,att:0,kills:0,dead:0,punch:0,ouch:0,combo:[],circ:1,ct:0,pace:.6,gap:0,dodge:0,dk:0,guard:0,vf:0,vl:0,hot:0,s:sizeFor(n)}});for(const f of F)f.s*=f.tall;
  alive=F.slice();P=[];hits.length=0;shot=null;lastShot=-9;champ=null;size=sizeFor(n);
}
function aim(f,t){if(f.tg)f.tg.att--;f.tg=t;if(t)t.att++;f.re=rnd(4,1.5)}
function retarget(f){
  let best=null,bs=1e18;for(const o of alive){if(o===f)continue;const dx=o.x-f.x,dz=o.z-f.z,s=(dx*dx+dz*dz)*(1+o.att*.9)*rnd(1.4,.7);if(s<bs){bs=s;best=o}}
  aim(f,best);
}
function nearest(v){let b=null,bs=1e18;for(const o of alive){if(o===v||o.doom)continue;const s=(o.x-v.x)**2+(o.z-v.z)**2;if(s<bs){bs=s;b=o}}return b||alive.find(o=>o!==v)}
function dust(x,z,n,s){for(let i=0;i<n&&P.length<400;i++)P.push({k:0,x,y:s*4,z,vx:rnd(70,-70)*s,vy:rnd(70,10)*s,vz:rnd(70,-70)*s,l:rnd(.8,.4),m:.8,r:rnd(9,4)*s})}
function sweat(x,y,z,s){for(let i=0;i<5&&P.length<400;i++)P.push({k:1,x,y,z,vx:rnd(170,-170)*s,vy:rnd(200,20)*s,vz:rnd(170,-170)*s,l:rnd(.4,.18),m:.4,r:3.2*s,a:0})}
function fall(v,k){
  const dx=v.x-k.x,dz=v.z-k.z,d=Math.hypot(dx,dz)||1;
  if(d>v.s*.9){dust(k.x,k.z,4,k.s/90);k.x=v.x-dx/d*(v.s+k.s)*.33;k.z=v.z-dz/d*(v.s+k.s)*.33;whoosh(.25)} // too far off: dash in
  k.punch=1+pick(4);v.dodge=v.guard=k.dodge=k.guard=0;sweat(v.x,v.s*.8,v.z,v.s/60);
  v.dead=now;v.hp=0;v.vx=dx/d*v.s*3.4;v.vz=dz/d*v.s*3.4;v.yaw=Math.atan2(-dx,-dz);k.yaw=Math.atan2(dx,dz);if(v.tg)v.tg.att--;v.tg=null;
  alive.splice(alive.indexOf(v),1);for(const o of alive)if(o.tg===v){o.tg=null;o.re=0}
  k.kills++;k.hot=now+1.3;k.hp=Math.min(1,k.hp+.35);k.swing=Math.max(k.swing,.18);k.struck=true;
  if(shot?.v===v)landShot(v,k);
  dust(v.x,v.z,6,v.s/90);drop(alive.length<4);cheerLv=Math.min(1,cheerLv+.35);if(!calm.matches)shake=Math.min(5,shake+v.s*.03);
  const p=document.createElement('p');p.textContent=`${k.name} knocks out ${v.name}`;$('feed').append(p);while($('feed').children.length>4)$('feed').firstChild.remove();
  if(v.li){v.li.className='out';$('roster').append(v.li)}
}
function keepIn(a){a.x=clamp(a.x,-RX*.96,RX*.96);a.z=clamp(a.z,-RZ*.96,RZ*.96)}
function turn(f,to,k){let d=(to-f.yaw)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;f.yaw+=d*Math.min(1,k)}
// jab, cross, uppercut, overhand and lead hook, thrown the way boxers string them together
const COMBO=[[0],[0,0],[0,1],[0,1],[0,1,4],[0,0,1],[4,1],[1,4],[0,1,2],[2,4],[0,3]];
function sim(dt,t){
  size+=(sizeFor(alive.length)-size)*Math.min(1,dt*1.2);const s=size,still=mode==='idle'&&calm.matches;
  for(const f of F){
    if(f.dead){f.x+=f.vx*dt;f.z+=f.vz*dt;f.vx*=1-Math.min(1,dt*6);f.vz*=1-Math.min(1,dt*6);keepIn(f);continue}
    f.s=s*f.tall*(1+Math.min(.1,f.kills*.015));
    if(mode==='intro'||still){f.vf=f.vl=0;f.still=still;continue}
    f.still=false;f.ouch=Math.max(0,f.ouch-dt);
    f.re-=dt;f.cd-=dt;if(!f.tg||(f.re<0&&!f.doom&&!f.rush))retarget(f);
    const o=f.tg,held=shot?.hit&&f===shot.k,reach=o?(f.s*.62+o.s*.38)*.66:s*.66;let mx=0,mz=0; // whoever threw the knockout holds the pose
    f.dodge=Math.max(0,f.dodge-dt);f.guard=Math.max(0,f.guard-dt);f.gap-=dt;f.ct-=dt;
    if(f.ct<0){f.ct=rnd(2.8,1);f.circ=Math.random()<.5?-1:1;f.pace=rnd(1,.3)} // change the way they circle
    if(o&&!held){
      const ox=f.x-o.x,oz=f.z-o.z,l=Math.hypot(ox,oz)||1,ux=ox/l,uz=oz/l,busy=f.swing>0||f.combo.length>0;
      turn(f,Math.atan2(-ox,-oz),dt*10);f.aim+=(clamp(Math.atan2((o.s-f.s)*.84,l*.85),-.75,.75)-f.aim)*Math.min(1,dt*8); // aim up or down at their chin
      // stay just out of range, step in to punch, step out again, and circle in between
      const want=f.rush||busy||f.cd<.28?reach*.97:reach*(1.27+.13*Math.sin(t*1.6+f.seed)),sp=s*(f.rush?3.4:1.25),push=f.rush?1:.6+.8*Math.max(0,Math.sin(f.step*TAU)),in_=clamp((want-l)*5,-sp,sp*.95)*push,lat=busy||f.rush||f.dodge>0?0:f.circ*f.pace*s*.45*push;
      mx=ux*in_-uz*lat;mz=uz*in_+ux*lat;
      if(f.swing<=0&&f.dodge<=0&&f.gap<=0&&l<reach*1.16){
        if(!f.combo.length&&f.cd<0)f.combo=COMBO[Math.random()*COMBO.length|0].slice();
        if(f.combo.length){f.punch=f.combo.shift();f.swing=.36;f.struck=false;f.gap=.02;if(!f.combo.length)f.cd=rnd(1.7,.7);
          if(mode==='fight'&&(alive.length<12||Math.random()<.2))whoosh();
          if(o.swing<=0&&o.dodge<=0&&o.guard<=0){const q=Math.random();if(q<.3){o.dodge=.46;o.dk=(Math.random()*3|0)-1}else if(q<.6)o.guard=.5}}} // slip, duck or cover up
      if(f.swing>0&&!f.struck&&f.swing<.17){f.struck=true;
        if(l<reach*1.35&&o.dodge<=.06){const blocked=o.guard>0;
          if(mode==='fight'&&(alive.length<30||Math.random()<.25))punch(f.punch,blocked?.4:.8);
          o.vx-=ux*s*(blocked?.6:1.3);o.vz-=uz*s*(blocked?.6:1.3);
          if(!blocked){o.ouch=.28;sweat(o.x,s*.8,o.z,s/100);if(mode==='fight'){o.hp=Math.max(.12,o.hp-rnd(.14,.04));if(wild()&&alive.length<=14&&hits.length<6){hits.push({x:(f.x+o.x*2)/3,y:s*.84,z:(f.z+o.z*2)/3,s:s*.32,t:rt,a:rnd(6)});G.kick=-1.6;shake=Math.min(4,shake+1.6)}}}}}
    }
    f.swing=Math.max(0,f.swing-dt*(f.punch===0?1.3:1.05));
    const gx=mx+f.vx,gz=mz+f.vz,sn=Math.sin(f.yaw),cs=Math.cos(f.yaw),e=Math.min(1,dt*9);
    f.x+=gx*dt;f.z+=gz*dt;f.vx*=1-Math.min(1,dt*7);f.vz*=1-Math.min(1,dt*7);
    f.vf+=((gx*sn+gz*cs)-f.vf)*e;f.vl+=((gx*cs-gz*sn)-f.vl)*e;f.step+=dt*(f.rush?3.6:2.35);
  }
  // keep fighters apart, and inside the ropes
  alive.sort((a,b)=>a.z-b.z);const W0=s*.7;
  for(let i=0;i<alive.length;i++){const a=alive[i];
    for(let j=i+1;j<alive.length&&alive[j].z-a.z<W0;j++){const b=alive[j],dx=b.x-a.x,w=(a.s*a.bulk+b.s*b.bulk)*.275;if(Math.abs(dx)<w){const dz=b.z-a.z,d=Math.hypot(dx,dz)||.01;if(d<w){const p=(w-d)*Math.min(1,dt*6)*.5/d;a.x-=dx*p;a.z-=dz*p;b.x+=dx*p;b.z+=dz*p}}}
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
  const nx=ev[evi],end=evi===ev.length-1;if(nx&&wild()&&nx.t-elp<.42*rate&&(end?!shot?.final:!shot&&rate===1&&rt-lastShot>1.6))openShot(nx,end);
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
  mode='intro';phaseT=0;lastN=0;lastTick=99;duelled=warned=false;beat=0;nextBeat=0;save();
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
function tune(real){if(!G||document.hidden||real>.5)return;avg+=(real*1000-avg)*.04;if(avg>30&&G.mir?.on&&G.ratio<=1.01&&(G.slow+=real)>1.5){G.mir.on=false;G.slow=0;avg=20}
  if(avg>30&&G.ratio>.75&&(G.slow+=real)>1.5){G.ratio=Math.max(.75,G.ratio*.75);G.slow=0;avg=20;resize()}}
function frame(ms){
  requestAnimationFrame(frame);const t=ms/1000,real=Math.min(t-prev,3600);prev=t;tune(real);
  const dt=Math.min(real,.05);
  if(!paused){
    rt+=real;phaseT+=real;const ts=wild()?tempo():1;now+=real*ts;
    if(mode==='intro'){const n=3-Math.floor(phaseT/.75);if(n!==lastN){lastN=n;if(n>0){shout(n);drum()}else{mode='fight';phaseT=0;shout('Box!');horn();$('ctl').hidden=false;cheerLv=1}}}
    else if(mode==='fight'){if(phaseT>.8&&!$('shout').hidden)shout('');battle(real)}
    if(mode==='won'){
      shout(phaseT>(wild()?.6:0)&&phaseT<KO-.1?'KO!':'');const p=clamp((phaseT-KO)/.9,0,1),q=p*p*(3-2*p);
      for(const f of F)if(f.dead){const h=dt*ts;f.x+=f.vx*h;f.z+=f.vz*h;f.vx*=1-Math.min(1,h*6);f.vz*=1-Math.min(1,h*6);keepIn(f)}
      if(p>0){champ.cheer=true;champ.crown=p>.5;champ.move=0;champ.x=lerp(champ.sx,0,q);champ.z=lerp(champ.sz,0,q);if(G)turn(champ,G.yaw,dt*6)}
      if(p>=1&&!wonShown)showWin();
      if(p>0&&!calm.matches&&P.length<220)for(let i=0;i<2;i++)P.push({k:2,x:champ.x+rnd(190,-190),y:rnd(260,190),z:champ.z+rnd(190,-190),vx:rnd(20,-20),vy:rnd(-45,-80),vz:rnd(20,-20),l:7,m:7,r:rnd(3.4,1.8),c:COL[Math.random()*10|0],a:rnd(6)});
    }else{const n=Math.min(6,Math.ceil(real/.034))||1,h=Math.min(real/n,.04)*(rate>1?1.5:1)*ts;for(let i=0;i<n;i++)sim(h,now)}
    const pd=dt;for(const p of P){const dt=pd*ts;p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.k===1)p.vy-=500*dt;if(p.k===0){p.vx*=1-dt*3;p.vy*=1-dt*3;p.vz*=1-dt*3}}
    P=P.filter(p=>p.l>0&&p.y>0);
    cheerLv+=((mode==='won'?.7:mode==='fight'?.25:.06)-cheerLv)*Math.min(1,dt*.9);shake*=1-Math.min(1,dt*8);
  }
  music();
  render(now,dt);hud();
}
const cut=s=>s.length>16?s.slice(0,15)+'…':s;
let m4,co,v3;
function render(t,dt){
  if(!G||!G.live)return;m4??=new THREE.Matrix4();co??=new THREE.Color();v3??=V(0,0,0);
  camera(dt);const E=G.env,Q=G.p;E.uT.value=t;E.uC.value=calm.matches?0:cheerLv;if(!calm.matches)E.flashes(t,cheerLv);
  const im=wild()&&ink();for(const f of F)if(im?f===shot.k||f===shot.v:mode!=='won'||f.dead||f===champ)pose(f,t);
  for(const p of P){const q=p.k?Q.chip:Q.dust,r=p.k===2?p.r:p.r*clamp(p.l/p.m,.05,1);
    if(p.k===2){m4.makeRotationFromEuler(new THREE.Euler(t*3+p.a,t*2+p.a,p.a));m4.scale(v3.set(r*2,r*.2,r))}else m4.makeScale(r,r,r);
    m4.setPosition(p.x,p.y,p.z);q.add(m4,p.k?co.set(p.k===1?'#e6f6ff':p.c):null)}
  // stars circle anyone knocked down
  if(F.length-alive.length<400||alive.length<60)for(const f of F){const d=t-f.dead;if(!f.dead||d<.5||d>2.8)continue;const k=f.s/100,hx=f.x-Math.sin(f.yaw)*80*k,hz=f.z-Math.cos(f.yaw)*80*k;
    for(let i=0;i<4;i++){const a=t*4+i*TAU/4,r=5*k;m4.makeRotationFromEuler(new THREE.Euler(a,a,.6));m4.scale(v3.set(r,r,r));m4.setPosition(hx+Math.cos(a)*22*k,34*k,hz+Math.sin(a)*22*k);Q.chip.add(m4,co.set('#ffd23f'))}}
  G.all??=(function all(o){return!o?[]:o.flush?[o]:Object.values(o).flatMap(all)})(Q);for(const q of G.all)q.flush();
  paint(t);
  // name tags and health, drawn flat on top so they stay sharp
  ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,W,H);if(wild())comic();if(mode==='won'||im)return;
  const all=alive.length<=60,tags=[];
  for(const f of alive){if(shot?f!==shot.k&&f!==shot.v:!all&&!(f.hot>t+.7))continue;v3.set(f.x,f.s*1.12,f.z).project(G.cam);if(v3.z>1)continue;
    const x=(v3.x+1)*W/2,y=(1-v3.y)*H/2,d=v3.z;v3.set(f.x,0,f.z).project(G.cam);tags.push([d,x,y,Math.abs((1-v3.y)*H/2-y),f])}
  tags.sort((a,b)=>b[0]-a[0]);ctx.textAlign='center';ctx.lineJoin='round';
  for(const [,x,y,h,f] of tags){ctx.font=`800 ${clamp(h*.2,12,19)}px "Barlow",system-ui,sans-serif`;
    if(mode==='fight'&&all){const w=clamp(h*.55,18,90),b=clamp(h*.05,3,7);ctx.fillStyle='#17110f';ctx.fillRect(x-w/2-1,y-1,w+2,b+2);ctx.fillStyle=f.hp>.35?'#fff':'#ffd23f';ctx.fillRect(x-w/2,y,w*f.hp,b)}
    ctx.strokeStyle='#17110f';ctx.lineWidth=4;ctx.fillStyle='#fff';const n=cut(f.name);ctx.strokeText(n,x,y-5);ctx.fillText(n,x,y-5)}
}
function set(id,v){const e=$(id);if(e.textContent!==v)e.textContent=v}
function hud(){
  const run=mode==='fight'||mode==='intro'||mode==='won',left=run?T-elp:st.dur;
  set('clock',fmt(left));$('bar').firstChild.style.transform=`scaleX(${run?left/T:1})`;$('hud').classList.toggle('last',mode==='fight'&&left<=5);
  const n=alive.length;set('left',!run?`${n} ${n===1?'boxer':'boxers'} ready`:n===2&&mode==='fight'?'Final two':`${n} standing`);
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
$('vol').addEventListener('change',()=>{if(mode!=='fight')bell()});
$('drums').addEventListener('change',()=>{st.drums=$('drums').checked;save()});
if(calm.matches){$('anime').disabled=true;$('flashnote').textContent='Off because this device is set to reduce motion.'}
$('anime').addEventListener('change',()=>{st.anime=$('anime').checked;shot=null;save()});
$('test').onclick=()=>{audio();if(!st.sound)sound(true);horn();[500,680,1000].forEach((d,i)=>setTimeout(()=>punch(i),d))};
$('muted').onclick=()=>{audio();sound(!st.sound)};
const full=()=>{(document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen()).catch(()=>{})};
if(document.fullscreenEnabled)$('full').onclick=full;else $('full').hidden=true;
$('copy').onclick=async()=>{const b=$('copy');try{await navigator.clipboard.writeText(st.log.map((e,i)=>`Round ${i+1}: ${e.name}`).join('\n'));b.textContent='Copied'}catch{b.textContent='Copy failed'}setTimeout(()=>b.textContent='Copy',1500)};
$('wipe').onclick=()=>{st.log=[];save();draw();toIdle()};
addEventListener('keydown',e=>{if(e.target.closest('input,textarea,button')||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();if(k===' '){e.preventDefault();pause()}else if(k==='m')sound(!st.sound);else if(k==='f'&&document.fullscreenEnabled)full()});

let booted=false;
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
  if(booted)return;booted=true;
  restore();
  $('names').value=st.text;showTime();st.vol=clamp(+st.vol||.8,.01,1);$('drums').checked=st.drums!==false;st.anime=st.anime!==false;$('anime').checked=st.anime&&!calm.matches;try{document.fonts.load('40px "Dela Gothic One"',SFX.concat(LAST).join('')).catch(()=>{})}catch{}sound(st.sound);draw();resize();size=sizeFor(names().length);preview();
  const ro=new ResizeObserver(resize);ro.observe($('stage'));
  requestAnimationFrame(ms=>{prev=ms/1000;frame(ms)});
  $('gfx').value=st.gfx??'auto';load3d();
}
const wait=ms=>new Promise(r=>setTimeout(r,ms)),within=(p,ms)=>Promise.race([p,wait(ms).then(()=>{throw new Error('timed out')})]);
// Only these two files, both from this site, can ever be loaded by the game.
const FILES={three:'../vendor/three-0.160.0.min.js',models:'boxing-models.js'},local=window.trustedTypes?.createPolicy('local-files',{createScriptURL:k=>{if(!Object.hasOwn(FILES,k))throw new TypeError('blocked');return FILES[k]}})??{createScriptURL:k=>FILES[k]};
function script(k){return new Promise((ok,no)=>{const e=document.createElement('script');e.src=local.createScriptURL(k);e.onload=ok;e.onerror=()=>no(new Error('a game file did not load'));document.head.append(e)})}
// The level being tried is written down first, so if the page crashes the next visit starts one level lower.
const GFX='boxers-gfx-6',mem={get(){try{return JSON.parse(localStorage.getItem(GFX))||{}}catch{return{}}},set(v){try{localStorage.setItem(GFX,JSON.stringify(v))}catch{}}};
const say=t=>{$('no3d').hidden=!t;$('no3d').textContent=t};
async function load3d(){
  $('start').disabled=true;say('Loading the ring…');
  try{
    await wait(60);const was=mem.get();let drop=(was.drop||0)+(was.trying?1:0);
    if(!window.THREE)await within(script('three'),45000);
    if(!window.MODELS)await within(script('models'),45000);
    const top=st.gfx==null||st.gfx==='auto'?(phone?1:2):+st.gfx;
    for(let q=Math.max(0,top-drop);;q--){
      mem.set({drop:top-q,trying:true});say(q?'Setting up the lights…':'Drawing the boxers…');await wait(60);
      try{
        world(q);resize();let bad='';G.R.debug.onShaderError=(gl,p,v,f)=>{bad=gl.getShaderInfoLog(f)||gl.getShaderInfoLog(v)||'shader error'};
        const {R,S,cam,fx}=G,jobs=[];if(R.compileAsync){R.setRenderTarget(q?fx.rt:null);jobs.push(R.compileAsync(S,cam));for(const p of fx.scenes||[])jobs.push(R.compileAsync(p,fx.cam));R.setRenderTarget(null);jobs.push(R.compileAsync(fx.sc,fx.cam))}
        await within(Promise.all(jobs),25000).catch(()=>{});
        G.live=true;render(now,.016);if(bad)throw new Error(bad);
        if(q&&flatPicture())throw new Error('blank picture');
        G.level=q;break;
      }catch(e){console.warn('Graphics level',q,'failed:',e);reset3d();if(!q)throw e}
    }
    say('');const g=G;setTimeout(()=>{if(G===g)mem.set({drop:top-g.level})},5000);
  }catch(e){reset3d();mem.set({});console.warn(e);say(`The 3D ring couldn't start (${String(e.message||e).slice(0,120)}). The draw still works: press Start.`)}
  $('start').disabled=false;
}
function flatPicture(){const gl=G.R.getContext(),w=gl.drawingBufferWidth,b=new Uint8Array(w*4);gl.readPixels(0,gl.drawingBufferHeight>>1,w,1,gl.RGBA,gl.UNSIGNED_BYTE,b);for(let i=4;i<b.length;i+=4)if(Math.abs(b[i]-b[0])>12)return false;return true}
function reset3d(){const g=G;G=null;part.ink=null;try{g?.R.dispose();g?.R.forceContextLoss()}catch{}const o=$('gl'),n=o.cloneNode();o.replaceWith(n)}
$('gfx').addEventListener('change',()=>{st.gfx=$('gfx').value;save();mem.set({});shot=null;reset3d();load3d()});
addEventListener('pagehide',()=>{const v=mem.get();if(v.trying)mem.set({drop:v.drop})}); // leaving early is not a crash
boot();
}
