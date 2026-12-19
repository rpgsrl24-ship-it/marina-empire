import * as T from './three.mjs';
import {makeResult, better, loadRecords, saveRecords} from './results.mjs';
import {GLTFLoader} from './GLTFLoader.mjs';
const $=q=>document.querySelector(q), clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const PI=Math.PI;
const stern={x:10,z:-13.5};
const sternGuide=[[-2.8,-2.55],[0,-2.55],[3,-2.55],[-2.8,2.55],[0,2.55],[3,2.55]].map(([x,z])=>[stern.x+x,stern.z+z]);
const headingError=a=>Math.abs(Math.atan2(Math.sin(a+PI/2),Math.cos(a+PI/2)));
const missions=[
  {x:1.55,flow:0,scene:'Porto canale · Tramonto',hint:'Porta lo yacht al posto verde. Metti in folle per fermarlo.'},
  {x:3.4,flow:-.29,scene:'Porto canale · Vento al traverso',hint:'Il vento ti spinge a sinistra. Correggi col timone prima di mettere in folle.'},
  {x:5.7,z:-12.5,a:-1.06,flow:0,scene:'Porto canale · Posto 18',hint:'Gira la prua verso il canale, poi entra di poppa nel posto verde.'}
]; let canvas=$('#sea'), renderer;
try {renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});} catch {
  const clean=canvas.cloneNode();canvas.replaceWith(clean);canvas=clean;renderer=canvas2D();
}
if(renderer) boot();
function canvas2D(){
 const ctx=canvas.getContext('2d');if(!ctx){$('#unsupported').hidden=false;return null;}
 let w=1,h=1,lastHue=0;
 const vec=new T.Vector3(),world=new T.Vector3(),local=new T.Vector3();
 const points=[];let cached=null;
 const faces=[[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6]];
 const K=[.84,.93,.87,1.05,.64,1.14];
 const ripple=[];for(let i=0;i<94;i++)ripple.push([Math.sin(i*31.7)*12,-(i%31)*2.1,Math.cos(i*54.3)*.5+.5]);
 const cloudBands=[[.18,.19,.28],[.48,.29,.26],[.71,.16,.28],[.92,.34,.15]];
 function stroke(p,color,width){if(p.some(q=>!q))return;ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(const q of p.slice(1))ctx.lineTo(q[0],q[1]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
 function get(x,y,z,c){world.set(x,y,z);local.copy(world).applyMatrix4(c.matrixWorldInverse);if(local.z>-.13)return null;vec.copy(world).project(c);if(!isFinite(vec.x)) return null;return[(vec.x*.5+.5)*w,(.5-vec.y*.5)*h,-local.z];}
 function poly(p,fill){if(p.some(q=>!q))return;ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
 return {setClearColor(){},setPixelRatio(){},setSize(x,y){w=canvas.width=x;h=canvas.height=y;},
 render(scene,c,external,boat,mode){
  const t=performance.now()/1000; c.updateMatrixWorld();scene.updateMatrixWorld(true);
  const hz=get(c.position.x+-Math.sin(c.rotation.y)*450,c.position.y,c.position.z-Math.cos(c.rotation.y)*450,c);
  const horizon=Math.max(0,Math.min(h,hz?.[1]??h*.46));
  const g=ctx.createLinearGradient(0,0,0,horizon);g.addColorStop(0,'#6995b7');g.addColorStop(.48,'#a9bacc');g.addColorStop(.81,'#e5c4a4');g.addColorStop(1,'#f1cf9d');ctx.fillStyle=g;ctx.fillRect(0,0,w,horizon+1);
  const sx=w*.24+(c.rotation.y*.87*w),sy=horizon-h*.105;
  for(const [x,y,size] of cloudBands){
    const shift=Math.sin(c.rotation.y)*w*.29;
    for(let i=0;i<9;i++){
      const ux=w*x+shift+w*size*(i/8-.5),uy=horizon*(y+.038*Math.sin(i*1.71));
      const rx=w*size*(.16+.053*Math.cos(i*2.7)),ry=Math.max(2,horizon*(.020+.01*Math.sin(i*2.7)));
      ctx.fillStyle=i%3?'#e7d0bc39':'#ffe6c756';ctx.beginPath();ctx.ellipse(ux,uy,rx,ry,0,0,PI*2);ctx.fill();
    }
  }
  const flare=ctx.createRadialGradient(sx,sy,1,sx,sy,Math.max(30,w*.24));flare.addColorStop(0,'#fff1c8b3');flare.addColorStop(1,'#ffd7a100');ctx.fillStyle=flare;ctx.fillRect(0,0,w,horizon);
  ctx.fillStyle='#ffedbb';ctx.beginPath();ctx.arc(sx,sy,Math.max(4,h*.012),0,Math.PI*2);ctx.fill();
  const sea=ctx.createLinearGradient(0,horizon,0,h);sea.addColorStop(0,'#7c9496');sea.addColorStop(.24,'#478b8c');sea.addColorStop(.59,'#246f78');sea.addColorStop(1,'#113e55');ctx.fillStyle=sea;ctx.fillRect(0,horizon,w,h-horizon);
  for(let i=0;i<220;i++){const f=(i+.5)/220,yo=f*f,sy2=horizon+yo*(h-horizon);const xx=((Math.sin(i*71.37+3.1)*.5+.5)*w+t*(1+i%9)+c.position.z*(.5+yo*2))%w;const span=2+yo*w*.068*(.3+.7*(Math.cos(i*13.9)*.5+.5));const sm=(Math.sin(t*2.7+i*2.1)*.5+.5);ctx.fillStyle='rgba('+ (i%4?'188,224,220':'245,203,144')+','+(.05+sm*.24)+')';ctx.fillRect(xx,sy2,span,1+yo*1.6);if(i%7===0){ctx.fillStyle='rgba(255,215,155,.32)';ctx.fillRect(sx+Math.sin(i*41)*yo*w*.25,sy2,span,1+yo*1.1);}}
  for(const [x,z,r] of ripple){
    const wz=z+c.position.z+13;const a=get(x,.012,wz,c);
    if(!a||a[2]<3||a[0]<-70||a[0]>w+70||a[1]<horizon||a[1]>h)continue;
    const dx=Math.min(34,180/a[2])*(.4+r*.6),light=(.5+.5*Math.sin(t*2.5+x+wz*.37));
    ctx.beginPath();ctx.moveTo(a[0]-dx,a[1]);ctx.quadraticCurveTo(a[0],a[1]+1.8,a[0]+dx,a[1]-.3);
    ctx.strokeStyle='rgba(151,233,218,'+(.055+.18*light)+')';ctx.lineWidth=Math.min(2,20/a[2]);ctx.stroke();
  }
  if(Math.abs(boat.speed)>.12){
    const direction=Math.sign(boat.speed),lateral=Math.cos(boat.a),forward=Math.sin(boat.a);
    for(const side of [-1,1])for(let i=0;i<18;i++){
      const f=(i/18+t*.43)%1,z=(1.74+f*(2.1+Math.abs(boat.speed)*1.5))*direction,x=side*(.42+f*1.36);
      const q=get(boat.x+x*lateral-z*forward,.028,boat.z+x*forward+z*lateral,c);
      if(!q||q[2]<.2)continue;
      ctx.fillStyle='rgba(203,247,237,'+(.48*(1-f)*Math.min(1,Math.abs(boat.speed)))+')';
      ctx.beginPath();ctx.ellipse(q[0],q[1],Math.min(7,22/q[2]),Math.min(2.6,8/q[2]),0,0,PI*2);ctx.fill();
    }
  }
  if(!cached){cached=[];scene.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial&&o.geometry.type==='BoxGeometry'&&!o.parent.userData.player)cached.push(o);});}
  const drift=get(c.position.x,0,c.position.z-4,c);
  if(drift){const thrust=scene.children.find(o=>o.material?.uniforms?.vel)?.material.uniforms.vel.value||0;const energy=Math.min(1,Math.abs(thrust)/3);if(energy>.05){for(const side of [-1,1])for(let i=0;i<20;i++){const f=(i/20+t*.33)%1, x=w*(.5+side*(.04+f*.42)), y=h*(.66+f*.12);ctx.fillStyle='rgba(202,236,230,'+(energy*(1-f)*.45)+')';ctx.fillRect(x,y,4+f*10,1+f);}}}
  for (const [inner,outer,shade] of [[-14.8,-42,'#9b907c'],[15.2,42,'#a49a83']]){
    const near=c.position.z-1.6;
    const quays=[get(inner,.45,near,c),get(inner,.45,-183,c),get(outer,.45,-183,c),get(outer,.45,near,c)];
    poly(quays,shade);
    const line=[get(inner,.47,near,c),get(inner,.47,-183,c)];
    if(line.every(Boolean)){ctx.beginPath();ctx.moveTo(line[0][0],line[0][1]);ctx.lineTo(line[1][0],line[1][1]);ctx.strokeStyle='#e3c9a2';ctx.lineWidth=2;ctx.stroke();}
  }
  const out=[];
  for(const o of cached){
   if(o.parent.userData.sternOnly&&mode!==2||o.parent.userData.frontOnly&&mode===2)continue;
   o.getWorldPosition(vec);const a=get(vec.x,vec.y,vec.z,c);if(!a||a[2]>210||a[0]<-w||a[0]>2*w)continue;
   const cols=o.material.color, r=cols.clone().convertLinearToSRGB();
   for(let j=0;j<8;j++){vec.set(j&1?.5:-.5,j&2?.5:-.5,j&4?.5:-.5).applyMatrix4(o.matrixWorld);points[j]=get(vec.x,vec.y,vec.z,c);}
   if(points.some(q=>!q))continue;
   for(let j=0;j<6;j++){const p=faces[j].map(k=>points[k]);const area=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);if(area>=0)continue;const mix=Math.min(.57,a[2]*.0034),rgb=[r.r,r.g,r.b].map((v,i)=>Math.min(255,Math.round(v*255*K[j]*(1-mix)+[186,189,172][i]*mix)));out.push({p,z:p.reduce((s,q)=>s+q[2],0)/4,fill:'rgb('+rgb.join(',')+')'});}
  }
  out.sort((a,b)=>b.z-a.z);out.forEach(o=>poly(o.p,o.fill));
  for(const side of [-1,1])for(const z of [-17,-44,-63,-103,-129]){
    const q=get(side<0?-18.1:18.3,3.54,z,c);
    if(!q||q[2]>130||q[0]<-20||q[0]>w+20)continue;
    const r=Math.max(2,Math.min(24,240/q[2]));
    const shine=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],r);
    shine.addColorStop(0,'#ffecb6ab');shine.addColorStop(1,'#ffc07900');ctx.fillStyle=shine;ctx.fillRect(q[0]-r,q[1]-r,r*2,r*2);
  }
  if(mode===1){
    const tip=get(6.6,1.15,-29,c);
    stroke([get(6.6,.42,-29,c),tip],'#e7dbc8',2);
    poly([tip,get(4.5,1.18+Math.sin(t*6)*.18,-29.07,c),get(5.2,.92+Math.cos(t*6)*.13,-28.94,c)],'#f3aa60');
  }
  for(const [x,z] of mode===2?sternGuide:[-1.65,3.65].flatMap(x=>[-38.5,-35,-31.5].map(z=>[x,z]))){
    const buoy=get(x,.28,z,c);
    if(!buoy||buoy[2]>85)continue;
    const r=Math.max(2,Math.min(11,125/buoy[2]));
    const shine=ctx.createRadialGradient(buoy[0],buoy[1],0,buoy[0],buoy[1],r*2.9);
    shine.addColorStop(0,'#adffcfb3');shine.addColorStop(1,'#6effba00');
    ctx.fillStyle=shine;ctx.fillRect(buoy[0]-r*3,buoy[1]-r*3,r*6,r*6);
    ctx.fillStyle='#98ffd0';ctx.beginPath();ctx.ellipse(buoy[0],buoy[1],r,r*.61,0,0,PI*2);ctx.fill();
  }
  if(mode===2){
    const path=[get(7.10,.06,stern.z,c),get(14.55,.06,stern.z,c)];
    if(path.every(Boolean)){ctx.beginPath();ctx.setLineDash([6,7]);ctx.moveTo(path[0][0],path[0][1]);ctx.lineTo(path[1][0],path[1][1]);ctx.strokeStyle='#a5ffcebb';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);}
  }
  const tag=mode===2?get(13,1.52,stern.z,c):get(1,2.1,-37,c);
  if(tag&&tag[2]<150){const ww=Math.min(100,Math.max(48,1000/tag[2])),hh=ww*.26;ctx.fillStyle='#123441';ctx.beginPath();ctx.roundRect(tag[0]-ww/2,tag[1]-hh/2,ww,hh,5);ctx.fill();ctx.strokeStyle='#9cf4cf';ctx.stroke();ctx.fillStyle='#abfbda';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 '+Math.max(9,ww*.16)+'px system-ui';ctx.fillText(mode===2?'POSTO 18':'POSTO 12',tag[0],tag[1]);}
  if(external){
    const points=[[-1.28,1.35],[-1.15,-.79],[-.51,-2.36],[0,-3.16],[.51,-2.36],[1.15,-.79],[1.28,1.35]];
    const project=(x,y,z)=>get(boat.x+x*Math.cos(boat.a)-z*Math.sin(boat.a),y,boat.z+x*Math.sin(boat.a)+z*Math.cos(boat.a),c);
    const top=points.map(([x,z])=>project(x,.78,z));
    const lower=points.map(([x,z])=>project(x*.86,.13,z*.98));
    for(let i=0;i<points.length;i++){const j=(i+1)%points.length;poly([top[i],lower[i],lower[j],top[j]],i===6?'#263946':i<3?'#576d76':'#405862');}
    poly(top,'#f1e5d1');
    poly([[-1.03,-.74],[-.44,-2.16],[0,-2.90],[.44,-2.16],[1.03,-.74],[1.10,.99],[-1.10,.99]].map(([x,z])=>project(x,.807,z)),'#d7c8aa');
    const rails=[[-1.15,.85],[-1.05,-.76],[-.47,-2.36],[0,-3.04],[.47,-2.36],[1.05,-.76],[1.15,.85]].map(([x,z])=>project(x,.97,z));
    if(rails.every(Boolean)){ctx.beginPath();ctx.moveTo(rails[0][0],rails[0][1]);for(const q of rails.slice(1))ctx.lineTo(q[0],q[1]);ctx.strokeStyle='#7b979d';ctx.lineWidth=2;ctx.stroke();}
    poly([[-.88,1.25],[-.78,-.31],[.78,-.31],[.88,1.25]].map(([x,z])=>project(x,.83,z)),'#b89468');
    for(let i=0;i<8;i++){const x=-.74+i*.207;stroke([project(x,.84,1.24),project(x,.84,-.30)],'#71553c',.85);}
    poly([[-.73,-.03],[.73,-.03],[.73,.54],[-.73,.54]].map(([x,z])=>project(x,1.02,z)),'#f4e3bb');
    stroke([project(-.73,1.04,.26),project(.73,1.04,.26)],'#9e8a68',1);
    poly([[-.86,-.52],[.86,-.52],[.72,-1.13],[-.72,-1.13]].map(([x,z])=>project(x,1.1,z)),'#274957');
    poly([[-.73,-.67],[.73,-.67],[.63,-1.08],[-.63,-1.08]].map(([x,z])=>project(x,1.28,z)),'#86b5b7');
    stroke([project(-.68,1.30,-1.08),project(.68,1.30,-1.08)],'#dce7dc',1.5);
    stroke([project(0,1.28,-1.04),project(0,1.26,-.66)],'#31555e',1);
    stroke([project(-.91,.785,1.35),project(.91,.785,1.35)],'#f6f1dc',2);
    for(const [x,col] of [[-.94,'#f28578'],[.94,'#81edac']]){const n=project(x,1.0,-.8);if(n){ctx.fillStyle=col;ctx.beginPath();ctx.arc(n[0],n[1],2.1,0,PI*2);ctx.fill();}}
    return;
  }
  const fore=ctx.createLinearGradient(0,h*.53,0,h*.78);fore.addColorStop(0,'#f5eddb');fore.addColorStop(.55,'#c7cdca');fore.addColorStop(1,'#798f9c');poly([[w*.17,h*.77],[w*.32,h*.65],[w*.44,h*.57],[w*.5,h*.55],[w*.56,h*.57],[w*.68,h*.65],[w*.83,h*.77]],fore);
  for(const f of [-1,1]){ctx.beginPath();ctx.moveTo(w*(.5+f*.42),h*.80);ctx.quadraticCurveTo(w*(.5+f*.28),h*.60,w*(.5+f*.018),h*.53);ctx.strokeStyle='#253d48';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle='#bac9c8';ctx.lineWidth=1;ctx.stroke();}
 }};
}
function boot(){
  renderer.setClearColor(0xacc5cd); renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(56,1,.08,600);
  scene.fog=new T.FogExp2(0xc3cbc0,.0048);
  scene.add(new T.HemisphereLight(0xffefd8,0x437083,1.8));
  const gl=new T.DirectionalLight(0xffd6a0,2.1);gl.position.set(-32,24,-65);scene.add(gl);
  const c1=new T.Color('#d09d65'),c2=new T.Color('#82a9c5'),cs=new T.Color('#f8dfaf');
  const sky=new T.Mesh(new T.SphereGeometry(430,32,12),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false, uniforms:{c1:{value:c1},c2:{value:c2},cs:{value:cs}},
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;uniform vec3 c1,c2,cs;
    void main(){vec3 p=normalize(v);float h=max(0.,p.y);vec3 col=mix(c1,c2,smoothstep(0.,.50,h));float f=max(0.,dot(p,normalize(vec3(-.43,.14,-1.))));col=mix(col,cs,.50*pow(f,15.)+.48*pow(f,220.));float n=sin(p.x*53.+sin(p.z*31.+p.y*45.))*sin(p.x*26.+p.y*86.); col+=vec3(.12,.115,.11)*smoothstep(.44,.9,n)*smoothstep(.035,.14,h)*(1.-smoothstep(.2,.52,h));gl_FragColor=vec4(col,1.); #include <colorspace_fragment>
    }`.replace(' #include','\n#include')
  }));sky.renderOrder=-50;scene.add(sky);
  const sun=new T.Mesh(new T.SphereGeometry(3.2,18,12),new T.MeshBasicMaterial({color:0xffe6b1,fog:false}));sun.position.set(-92,28,-217);scene.add(sun);
  const water=new T.Mesh(new T.PlaneGeometry(900,900),new T.ShaderMaterial({
    uniforms:{time:{value:0},pos:{value:new T.Vector2()},vel:{value:0},heading:{value:0}},
    vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec3 w;uniform float time,vel,heading;uniform vec2 pos;
    void main(){vec2 p=w.xz;float d=length(cameraPosition.xz-p);vec3 view=normalize(cameraPosition-w);
    float s=sin(p.x*1.25+p.y*1.77+time*1.5)+.47*sin(p.x*3.93-p.y*1.47-time*2.)+.37*sin(p.x*7.7+p.y*4.8-time*3.);
    float f=pow(1.-clamp(view.y,0.,1.),4.);vec3 color=mix(vec3(.016,.145,.157),vec3(.185,.326,.353),f*.78);
    color+=s*vec3(.026,.054,.056)*(1.-smoothstep(98.,195.,d));
    float path=exp(-abs((p.x-cameraPosition.x)+.39*(cameraPosition.z-p.y))*.065);
    float sparkle=pow(clamp(.5+s*.32,0.,1.),5.);
    color+=vec3(.80,.435,.145)*path*sparkle*(.20+f*.95);
    vec2 local=p-pos;vec2 forward=vec2(sin(heading),-cos(heading));float back=-dot(local,forward);float across=abs(dot(local,vec2(cos(heading),sin(heading))));
    float wake=1.-smoothstep(.11,.75,abs(across-(.67+back*.34)));
    wake*=smoothstep(.0,1.8,back)*(1.-smoothstep(3.,16.,back))*smoothstep(.17,1.8,abs(vel));
    color+=vec3(.35,.52,.52)*wake*(.45+.55*clamp(s,0.,1.));color=mix(color,vec3(.43,.48,.46),smoothstep(125.,440.,d));
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    }`
  })); water.rotation.x=-PI/2;scene.add(water);
  const mats={};function m(c){return mats[c]??=(new T.MeshStandardMaterial({color:c,roughness:.79}));}
  const geom=new T.BoxGeometry(1,1,1);const cyl=new T.CylinderGeometry(1,1,1,10);
  function block(x,y,z,a,b,c,color,group=scene){const mesh=new T.Mesh(geom,m(color));mesh.position.set(x,y,z);mesh.scale.set(a,b,c);group.add(mesh);return mesh;}
  function pole(x,y,z,r,h,color){const mesh=new T.Mesh(cyl,m(color));mesh.position.set(x,y,z);mesh.scale.set(r,h,r);scene.add(mesh);return mesh;}
  let seed=37;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;}
  // The simplified canal deliberately favours a readable first mission over survey precision.
  block(-24,.12,-85,19,1.0,210,0x8c8172);block(25,.12,-85,19,1.0,210,0x95836d);
  block(-15.35,.46,-75,1.25,.25,190,0xc0ad8e);block(15.85,.46,-75,1.25,.25,190,0xc6b093);
  for(let i=0;i<36;i++){const z=11-i*4.8;for(const x of [-14.75,15.2]){
    block(x,-.1,z,.23,.7,.7,0x515e58);
    if(i%2===0){pole(x,.62,z,.10,.41,0x3c4341);block(x,.84,z,.48,.12,.19,0x323d40);}
  }}
  const plaster=[0xf1dfbd,0xb36f58,0xdfa776,0xf0cd91,0xeee8d5,0xb6aea1,0xd18d67];
  for(let i=0;i<38;i++){
    const side=i%2?1:-1,z=-26-Math.floor(i/2)*7.3-rnd()*1.5,x=side*(21.6+rnd()*3),h=3.0+rnd()*4.6,w=4+rnd()*3.2,d=5+rnd()*1.5;
    block(x,h*.5+.58,z,w,h,d,plaster[i%plaster.length]);
    if(i<24){
      const f=x-side*(w*.5+.018),colour=i%4===0?0x597c72:i%4===1?0x56778b:0x73554b;
      block(f,1.26,z,.085,1.48,.72,colour);
      block(f,.63,z,.11,.14,1.09,0xbfb092);
      for(const oz of [-1.40,1.40]){block(f,1.27,z+oz,.07,.63,.53,i%3===0?0xeaca91:0x657980);block(f-side*.032,1.66,z+oz,.105,.10,.64,0xe5cc9e);}
    }
    const roof=new T.Mesh(new T.CylinderGeometry(.02,1,1,4,1),m(i%5===0?0x605850:0x834c3a));roof.rotation.y=PI/4;roof.scale.set(w*.72,1.48,d*.72);roof.position.set(x,h+1.23,z);scene.add(roof);
    for(let row=1;row<=Math.min(3,Math.floor(h/1.5));row++){for(const oz of [-1.6,0,1.6]){
      block(x-side*(w*.5+.013),.66+row*1.48,z+oz,.04,.70,.47,i%4===0?0x5a7063:0x344651);
      block(x-side*(w*.5+.07),.32+row*1.48,z+oz,.12,.08,.56,0xc8b89d);
    }}
  }
  for(const z of [-17,-44,-63,-103,-129]){for(const x of [-18.1,18.3]){
    pole(x,2.15,z,.065,3.2,0x283b3d);block(x,3.68,z,.45,.11,.21,0x495450);block(x,3.61,z,.29,.06,.17,0xf0c07e);
  }}
  const leaf=new T.IcosahedronGeometry(1,1);
  for(let i=0;i<18;i++){
    const x=(i%2?1:-1)*(17+rnd()*1.5),z=-36-i*7;
    pole(x,1.4,z,.15,1.6,0x654e40);
    for(let j=0;j<2;j++){const o=new T.Mesh(leaf,m(j?0x777d53:0x566648));o.scale.set(1.25+ rnd(),.7+rnd(),1.1);o.position.set(x+j*.66,2.8+j*.40,z);scene.add(o);}
  }
  // Art study: a fictionalised canal using the local historic lighthouse as a landmark.
  block(19.2,2.1,-40,4.2,3.8,4.4,0xe8e2cb);
  block(19.1,4.85,-40,2.5,2.6,2.55,0xf2e5c7);
  block(19.1,6.17,-40,2.84,.22,2.84,0xc3a88d);
  block(19.1,6.77,-40,1.43,1.0,1.43,0xcba977);
  block(19.1,7.36,-40,1.52,.23,1.52,0x765548);
  block(17.82,5.02,-40,.06,.64,.31,0x465659);
  block(19.08,7.11,-40,.94,.33,.92,0xffd987);
  function hull(group,colour){const o=new T.Mesh(new T.CylinderGeometry(.99,.52,1,7,1),m(colour));o.scale.set(1.15,.66,3.1);o.rotation.y=PI/7;o.position.y=.23;group.add(o);return o;}
  function yacht(x,z,a,i){
    const g=new T.Group();g.rotation.y=a;g.position.set(x,0,z);scene.add(g);hull(g,i%3===0?0xccb594:0xe9e9de);
    block(0,.61,.10,1.70,.22,4.0,0xeddfc1,g);block(0,.92,-.13,1.12,.42,2.1,0xb4bdaf,g);
    block(0,1.04,-.83,1.05,.29,.16,0x35535b,g);
    block(0,1.17,.03,1.29,.16,1.7,0xffffff,g);
    if(i%2===0){block(0,2.9,.05,.05,3.55,.05,0xcdd1c5,g);const v=new Float32Array([0,4.5,.1,0,1.42,.09,0,1.42,1.76]);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(v,3));geo.computeVertexNormals();const mat=new T.MeshStandardMaterial({color:0xc9bb9a,side:T.DoubleSide});g.add(new T.Mesh(geo,mat));}
  }
  if(renderer.isWebGLRenderer) {
    // The flybridge is 13.29 m: use it moored on the far quay, not as the 8 m player boat.
    new GLTFLoader().load('./flybridge.glb', ({scene: model}) => {
      model.scale.setScalar(.78);
      model.position.set(-11,.06,-40);
      model.rotation.y=-PI/2;
      scene.add(model);
    }, undefined, (e) => console.warn('Yacht asset unavailable; canal remains playable',e));
  }
  for(let i=0;i<14;i++){const side=i%2?1:-1;yacht(side*(10.0+rnd()*1.35),-24-Math.floor(i/2)*14.4+rnd()*3,PI/2*side + .13*(-1+rnd()*2),i);}
  for(const z of [-42,-66,-93,-113]){block(11.9,.29,z,6.9,.32,1,0xa18364);block(-11.2,.30,z-5,6.2,.32,.88,0xa18364);}
  const BX=1,BZ=-35;
  const newDock=new T.Group();newDock.userData.sternOnly=true;scene.add(newDock);
  for(const z of [stern.z-3.1,stern.z+3.1]){
    block(11.25,.27,z,8.5,.32,.72,0xaa906c,newDock);
    for(let i=0;i<15;i++)block(7.26+i*.55,.445,z,.028,.018,.72,0x684d39,newDock);
  }
  block(15.23,.29,stern.z,1.1,.37,7,0xa18b69,newDock);
  for(const [x,z] of sternGuide){const l=block(x,.29,z,.18,.52,.18,0x68ffbb,newDock);l.material=new T.MeshBasicMaterial({color:0x7dffbd});}
  const strip=new T.Mesh(new T.PlaneGeometry(6.7,5.1),new T.MeshBasicMaterial({color:0x78edba,transparent:true,opacity:.19,depthWrite:false}));strip.rotation.x=-PI/2;strip.position.set(10.45,.035,stern.z);newDock.add(strip);
  const oldDock=new T.Group();oldDock.userData.frontOnly=true;scene.add(oldDock);
  block(BX+3.45,.29,BZ,1.0,.32,12.4,0xa78a69,oldDock);
  block(BX-2.95,.29,BZ-4.9,1.0,.32,2.8,0xa78a69,oldDock);
  block(BX+.1,.30,BZ-6.1,7.6,.32,.65,0xaf9070,oldDock);
  for(let i=0;i<13;i++)block(BX+3.45,.463,BZ-5.8+i*.91,1.02,.024,.044,0x685746,oldDock);
  const marks=[];for(let i=0;i<3;i++){for(const xx of [BX-2.65,BX+2.65]){const z=BZ-3.5+i*3.5;
     const o=pole(xx,.195,z,.096,.48,0x68ffbb);o.material=new T.MeshBasicMaterial({color:0x7dffbd});oldDock.add(o);marks.push(o);
  }}
  const buoyGroup=new T.Group();oldDock.add(buoyGroup);buoyGroup.position.set(BX,0,BZ);
  const rg=new T.Mesh(new T.RingGeometry(2.42,2.51,40),new T.MeshBasicMaterial({color:0x86e9ba,transparent:true,opacity:.66,side:T.DoubleSide}));
  rg.rotation.x=-PI/2;rg.position.y=.04;buoyGroup.add(rg);
  const markCanvas=document.createElement('canvas');markCanvas.width=256;markCanvas.height=96;const mark=markCanvas.getContext('2d');
  mark.fillStyle='#153341';mark.beginPath();mark.roundRect(1,1,254,94,18);mark.fill();mark.strokeStyle='#a1f4d0';mark.lineWidth=4;mark.stroke();
  mark.fillStyle='#c2ffdf';mark.textAlign='center';mark.font='bold 37px system-ui';mark.fillText('POSTO 12',128,60);
  const sternCanvas=document.createElement('canvas');sternCanvas.width=256;sternCanvas.height=96;const mark18=sternCanvas.getContext('2d');mark18.drawImage(markCanvas,0,0);mark18.fillStyle='#153341';mark18.fillRect(20,18,216,60);mark18.fillStyle='#c2ffdf';mark18.textAlign='center';mark18.font='bold 37px system-ui';mark18.fillText('POSTO 18',128,60);
  const sternTex=new T.CanvasTexture(sternCanvas);sternTex.colorSpace=T.SRGBColorSpace;
  const sign=new T.Sprite(new T.SpriteMaterial({map:sternTex,transparent:true}));sign.position.set(13,1.52,stern.z);sign.scale.set(3.2,1.2,1);newDock.add(sign);
  const tex=new T.CanvasTexture(markCanvas);tex.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true}));sprite.position.set(BX,2.5,BZ-4.5);sprite.scale.set(3.7,1.39,1);oldDock.add(sprite);
  // Visible foredeck rotates with the camera; its rails help read the angle of approach.
  const bow=new T.Group();bow.userData.player=true;scene.add(bow);
  const shape=new T.Shape();shape.moveTo(-1.43,1.08);shape.lineTo(-1.27,-.67);shape.quadraticCurveTo(-.81,-2.4,0,-3.22);shape.quadraticCurveTo(.81,-2.4,1.27,-.67);shape.lineTo(1.43,1.08);shape.closePath();
  const deck=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshStandardMaterial({color:0xeee9da,side:T.DoubleSide,roughness:.39}));
  deck.rotation.x=PI/2;deck.position.y=.78;bow.add(deck);
  function tube(a,b,r,colour,g){const pa=new T.Vector3(...a),pb=new T.Vector3(...b),v=pb.clone().sub(pa);const o=new T.Mesh(cyl,m(colour));o.position.copy(pa.clone().add(pb).multiplyScalar(.5));o.scale.set(r,v.length(),r);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());g.add(o);}
  for(const s of [-1,1]){const ring=[[s*1.31,1.12,.70],[s*1.15,1.14,-.94],[s*.67,1.15,-2.32],[s*.11,1.15,-3.03]];ring.forEach((v,i)=>{tube([v[0],.78,v[2]],v,.014,0x3c525a,bow);if(i)tube(ring[i-1],v,.029,0x2d4149,bow);});}
  block(0,.79,-1.50,.65,.045,.58,0x8da1a1,bow);

  const extHull=hull(bow,0x24333c);extHull.position.set(0,.35,-.65);extHull.scale.set(1.34,.83,3.83);
  const transom=block(0,.51,1.05,2.52,.47,.12,0xe5dcc4,bow);
  const aft=block(0,.81,.56,1.85,.074,1.12,0xb69771,bow);
  const wind=block(0,1.14,-.84,1.48,.29,.12,0x45717c,bow);wind.rotation.x=-.30;
  const seat=block(0,1.0,.07,1.40,.32,.50,0xe7d9bb,bow);
  for(let i=0;i<8;i++)block(0,.852,.04+i*.154,1.60,.016,.018,0x765540,bow);
  const flagGeo=new T.BufferGeometry();
  flagGeo.setAttribute('position',new T.BufferAttribute(new Float32Array([6.6,1.17,-29,4.5,1.30,-29.05,5.2,.93,-28.94]),3));
  const harborFlag=new T.Mesh(flagGeo,new T.MeshBasicMaterial({color:0xf3aa60,side:T.DoubleSide}));
  const mast=pole(6.6,.78,-29,.036,.87,0xead8b8);scene.add(harborFlag);
  let external=false;
  const cameraButton=$('#camera');
  function setView(next){external=next;document.body.classList.toggle('esterno',next);cameraButton.setAttribute('aria-pressed',String(next));cameraButton.textContent=next?'Vista timone':'Vista esterna';canvas.setAttribute('aria-label',next?'Vista da poppa verso il porto di Cervia':'Vista dal timone verso il porto di Cervia');for(const part of [extHull,transom,aft,wind,seat])part.visible=next;}
  cameraButton.addEventListener('click',()=>setView(!external));setView(false);
  let mission=0, record=loadRecords(()=>window.localStorage);
  const missionButtons=[...document.querySelectorAll('[data-mission]')];
  const nextButton=$('#next'),tour=$('#tour'),tourStart=$('#start-tour');
  const hud=['header','.missions','#hint','#dash'].map($);
  let onTour=false;
  function showTour(flag){
    onTour=flag;tour.hidden=!flag;
    for(const el of hud)el.inert=flag;
    if(flag){
      releaseInput();const done=[0,1,2].filter(i=>record[i]).length;
      $('#tour-progress').textContent=done===3?'Tutte le prove completate':done+' su 3 prove completate';
      tourStart.focus({preventScroll:true});
    }
  }
  function choose(n){mission=n;document.body.classList.toggle('poppa',n===2);$('#stern-map').hidden=n!==2;setView(n===2||external);missionButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));reset();}
  missionButtons.forEach((b,i)=>b.addEventListener('click',()=>choose(i)));
  nextButton.onclick=()=>{const n=Math.min(2,mission+1);choose(n);missionButtons[n].focus();};
  let width=0,height=0, state, last=performance.now(),drag=null, first=false, k={},hitTime=-10, insideAt=0;
  const hint=$('#hint'), wheel=$('#wheel'), dia=$('#dialog'), mapYacht=$('#map-yacht');
  let phase='';
  function reset(){
    releaseInput();const m=missions[mission];state={x:m.x,z:m.z??7.6,a:m.a??-.014,asternEntry:false,speed:0,turn:0,gear:0,bumps:0,t:0,won:false};first=false;k={};drag=null;insideAt=0;hitTime=-10;
    phase='';turn(0);dia.hidden=true; $('#outcome').textContent='Ormeggio riuscito';hint.textContent=m.hint; $('#scene-label').textContent=m.scene; $('#wind').textContent=m.flow?'Vento verso sinistra':''; nextButton.hidden=mission===2;nextButton.textContent=mission===0?'Prova col vento':'Prova di poppa';newDock.visible=mission===2;oldDock.visible=mission!==2;setGear(0,false);
  }
  function setGear(n,touch=true){
    if(state.won)return;
    state.gear=n;document.querySelectorAll('[data-gear]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.gear===n)));
    if(touch){if(n!==0)first=true;hint.textContent=mission===2?missions[2].hint:n===0?(mission?'In folle rallenti, ma il vento continua a spingere.':'Folle: lo yacht rallenta, ma non si ferma di colpo.'):(mission?missions[mission].hint:'Tieni il posto verde davanti a te. Trascina il timone per correggere.');}
  }
  function turn(n){state.turn=clamp(n,-1,1);wheel.style.setProperty('--turn',state.turn*102+'deg');wheel.setAttribute('aria-valuenow',Math.round(state.turn*100));}
  document.querySelectorAll('[data-gear]').forEach(b=>b.addEventListener('click',()=>setGear(+b.dataset.gear)));
  wheel.addEventListener('pointerdown',e=>{if(state.won)return;drag={id:e.pointerId,x:e.clientX,base:state.turn};wheel.setPointerCapture(e.pointerId);});
  wheel.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)turn(drag.base+(e.clientX-drag.x)/78);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])wheel.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
  document.addEventListener('keydown',e=>{if(onTour||e.altKey||e.ctrlKey||e.metaKey||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','r'].includes(e.key))return;
    if((e.key===' '&&e.target instanceof HTMLButtonElement)||(state.won&&e.key!=='r'))return;e.preventDefault();
    k[e.key]=true;if(e.repeat)return;if(e.key==='ArrowUp')setGear(1);if(e.key==='ArrowDown')setGear(-1);if(e.key===' ')setGear(0);if(e.key==='r')reset();});
  document.addEventListener('keyup',e=>{delete k[e.key];});
  function releaseInput(){k={};if(drag){const pointer=drag.id;drag=null;if(wheel.hasPointerCapture(pointer))wheel.releasePointerCapture(pointer);}}
  window.addEventListener('blur',releaseInput);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseInput();});
  $('#restart').onclick=$('#replay').onclick=reset;
  reset();
  $('#open-tour').onclick=()=>{reset();showTour(true);};
  tourStart.onclick=()=>{showTour(false);choose(0);setView(false);$('[data-gear="1"]').focus({preventScroll:true});};
  $('#free-tour').onclick=()=>{showTour(false);missionButtons[mission].focus({preventScroll:true});};
  const directMission=['calmo','vento','poppa'].indexOf(new URLSearchParams(location.search).get('prova'));
  if(directMission<0)showTour(true);
  else{showTour(false);choose(directMission);missionButtons[directMission].focus({preventScroll:true});}
  function contact(x,z){
    if(mission===2){
      if(x<-12.7||x>13.65||z<-28||z>19)return true;
      if(x>6.85&&((z>stern.z+2.55&&z<stern.z+3.75)||(z<stern.z-2.55&&z>stern.z-3.75)))return true;
      return false;
    }
    if(x<-13.5||x>14.1||z>19||z<-44.5)return true;
    if(z<BZ+5.8&&z>BZ-6.2&&x>BX+2.7&&x<BX+4.2)return true;
    if(z<BZ-5.2&&z>BZ-7.1&&x>BX-3.8&&x<BX+4.3)return true;
    if(z<BZ-2.55&&z>BZ-6.2&&x>BX-3.7&&x<BX-2.25)return true;
    if(z<-19&&Math.abs(x)>8.95)return true;
    return false;
  }
  function animate(now){
    const dt=clamp((now-last)/1000,0,.048); last=now; const t=now/1000;
    if(width!==canvas.clientWidth||height!==canvas.clientHeight){
      width=canvas.clientWidth;height=canvas.clientHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.45));renderer.setSize(width,height,false);
      camera.aspect=width/Math.max(1,height);camera.fov=width<height?68:55;camera.updateProjectionMatrix();
    }
    const s=state;
    if(!onTour&&!s.won){
      if(!drag){const key=Number(!!k.ArrowRight)-Number(!!k.ArrowLeft);turn(s.turn+(key-s.turn)*(1-Math.exp(-dt*(key?4.7:2.6))));}
      const target=s.gear>0?(mission===2?2.05:3.2):s.gear<0?-1.35:0;
      s.speed+=(target-s.speed)*(1-Math.exp(-dt*(s.gear===0?.85:.57)));
      s.a+=s.turn*s.speed*(mission===2?.33:.126)*dt;
      const drift=mission&&first?missions[mission].flow*(1+.25*Math.sin(s.t*.66)):0;
      const nx=s.x+(Math.sin(s.a)*s.speed+drift)*dt,nz=s.z-Math.cos(s.a)*s.speed*dt;
      const old=s.speed;
      if(contact(nx,nz)){
        s.speed=-old*.21;s.gear=0;setGear(0,false);
        if(s.t-hitTime>.8){s.bumps++;hitTime=s.t;hint.textContent='Contatto con la banchina. Correggi la rotta e riprova.';}
      }else{
        if(mission===2){
          if(nx<7.7)s.asternEntry=false;
          if(s.x<8.15&&nx>=8.15&&s.gear<0&&s.speed<-.15&&headingError(s.a)<.39&&Math.abs(nz-stern.z)<1.9)s.asternEntry=true;
        }
        s.x=nx;s.z=nz;
      }
      s.t+=first?dt:0;
      const inBerth=mission===2
        ?s.asternEntry&&Math.abs(s.x-stern.x)<1.6&&Math.abs(s.z-stern.z)<1.48&&headingError(s.a)<.30
        :Math.hypot(s.x-BX,s.z-BZ)<(mission?2.85:2.57);
      if(inBerth&&Math.abs(s.speed)<.48&&s.gear===0&&first){
        insideAt+=dt;if(insideAt>.62){s.won=true;
          const meters=mission===2?Math.hypot(s.x-stern.x,s.z-stern.z):Math.hypot(s.x-BX,s.z-BZ);
          const result=makeResult(s,meters,mission===2?headingError(s.a):0);
          $('#result-contacts').textContent=String(result.contacts);
          $('#result-precision').textContent=result.precision+'%';
          $('#result-time').textContent=result.seconds+' s';
          $('#result').textContent=result.contacts?'Ormeggio completato. La prossima volta prova senza contatti.':result.precision>=85?'Manovra pulita e ben centrata.':'Manovra pulita. Prova a fermarti più al centro.';
          const previous=record[mission];const best=better(result,previous);
          if(best)record[mission]=result;
          const saved=best&&saveRecords(()=>window.localStorage,record);
          const high=record[mission];
          const complete=[0,1,2].filter(i=>record[i]).length;
          const summary=$('#tour-outcome');summary.hidden=false;summary.textContent=complete===3?'Patente di Cervia · tre prove completate':complete+' su 3 prove completate';
          $('#personal-best').textContent=best?(saved?'Nuovo record in questo browser':'Miglior risultato di questa sessione'):'Record: '+high.contacts+' contatti · '+high.precision+'% · '+high.seconds+' s';
          dia.hidden=false;$('#replay').focus();}
      }else insideAt=0;
    }
    bow.position.set(s.x,Math.sin(t*1.8)*.047,s.z);bow.rotation.y=-s.a;
    if(onTour){
      bow.position.set(.9,Math.sin(t*1.6)*.045,-16);bow.rotation.y=.27;
      camera.position.set(-6.3+Math.sin(t*.20)*1.5,4.7+Math.sin(t*.26)*.20,1+Math.cos(t*.20)*.50);
      camera.lookAt(3.0,.22,-32);
    }else if(external&&mission===2){
      const widthFactor=width<height?1.14:1;
      const focusX=s.x*.44+stern.x*.56,focusZ=s.z*.56+stern.z*.44;
      camera.position.set(focusX-8.6*widthFactor,11.8*widthFactor,focusZ+12.0*widthFactor);
      camera.lookAt(focusX,0,focusZ);
    }else if(external){
      camera.position.set(s.x-Math.sin(s.a)*9,5.25+Math.sin(t*1.65)*.055,s.z+Math.cos(s.a)*9);
      camera.lookAt(s.x+Math.sin(s.a)*4,0,s.z-Math.cos(s.a)*4);
    }else{
      camera.position.set(s.x,1.85+Math.sin(t*1.65)*.038,s.z+.14);
      camera.rotation.set(-.043+Math.sin(t*1.78)*.009,-s.a,Math.sin(t*1.38)*.008-s.turn*.028,'YXZ');
    }
    sky.position.copy(camera.position);
    water.material.uniforms.time.value=t;water.material.uniforms.pos.value.set(s.x,s.z);water.material.uniforms.vel.value=s.speed;water.material.uniforms.heading.value=s.a;
    mast.visible=harborFlag.visible=mission===1;
    if(mission===1){const f=flagGeo.getAttribute('position');f.setY(1,1.18+Math.sin(t*6)*.18);f.setY(2,.92+Math.cos(t*6)*.13);f.needsUpdate=true;}
    rg.material.opacity=.55+Math.sin(t*2.15)*.15;
    const dist=mission===2?Math.hypot(s.x-stern.x,s.z-stern.z):Math.hypot(s.x-BX,s.z-BZ);
    if(mission===2){
      mapYacht.setAttribute('transform','translate('+clamp(75+(s.x-7.2)*4.65,11,101)+' '+clamp(37.5+(s.z-stern.z)*4.4,11,65)+') rotate('+(s.a*180/PI-90)+')');
      const p=s.won?'Ormeggio riuscito':s.asternEntry?(s.x<9.0?'2/3 · Prosegui piano all’indietro':'3/3 · Metti in folle per fermarti'):(headingError(s.a)<.30?'2/3 · Allineato, innesta indietro':'1/3 · Allinea la poppa al posto');
      if(p!==phase){phase=p;$('#wind').textContent=p; if(s.t-hitTime>1.3||hitTime<0)hint.textContent=phase;}
    }
    $('#speed').textContent=(Math.abs(s.speed)*1.944).toFixed(1).replace('.',',')+' kn';
    $('#distance').textContent='Posto a '+Math.round(dist)+' m';
    renderer.render(scene,camera,onTour||external,onTour?{x:.9,z:-16,a:-.27,speed:0}:s,mission);requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
