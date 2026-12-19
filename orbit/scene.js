import {marks} from './marks.js'
const {sin,cos,PI,sqrt,abs,min,max,floor,pow}=Math,T=PI*2
export const planets=[
 // name, short description, orbital radius, body radius, starting phase, atmospheric colour, inclination
 ['Claude','AI assistant · Writing and reasoning',2.63,.55,3.32,[244,109,56],.076],
 ['ChatGPT','AI assistant · Coding and exploration',3.86,.69,.82,[52,180,148],-.035],
 ['VS Code','Code editor · Development and debugging',5.12,.75,5.74,[39,138,252],.052],
 ['Python','Programming · Machine learning and automation',6.47,.81,2.36,[237,182,84],-.045],
 ['Git','Version control · Branches and collaboration',7.78,.59,4.32,[230,78,38],.015],
 ['TypeScript','Programming · Typed web applications',9.12,.82,3.09,[73,112,237],-.028],
 ['Flutter','Mobile development · Cross-platform apps',10.43,.87,.16,[59,192,243],.036],
 ['React','Web development · User interfaces',11.9,1.02,1.09,[104,206,237],-.025]
].map(([name,about,orbit,r,phase,color,tilt],id)=>({name,about,orbit,r,phase,color,tilt,id}))
function random(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
const rand=random(547)
const hash=Float32Array.from({length:65536},rand)
const smooth=x=>x*x*(3-2*x)
function noise(x,y){
 let i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j)
 const n=(i&255)+((j&255)<<8),k=((i+1)&255)+((j&255)<<8)
 return (1-b)*(hash[n]*(1-a)+hash[k]*a)+b*(hash[(n+256)&65535]*(1-a)+hash[(k+256)&65535]*a)
}
function clouds(x,y){
 let v=0
 for(let f=.52;f>.009;f*=.51){v+=f*noise(x,y);const u=x;x=1.73*x+1.03*y+43;y=-1.03*u+1.73*y}
 return v
}
const clamp=x=>max(0,min(1,x))
function layer(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function glow(c,x,y,r,stops){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 for(const [p,col] of stops) g.addColorStop(p,col)
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
// Generate longitude maps for rocky, oceanic and banded worlds from seeded noise.
function surface(id){
 const data=new Float32Array(512*256)
 for(let y=0;y<256;y++)for(let x=0;x<512;x++){
  const u=x/512,v=y/256
  function sample(u){
   const f=clouds(11*u+33*id,7*v+id),w=clouds(u*22+f,v*17+f)
   if(id===2||id===6||id===1)return .22+.39*f+.36*smooth(clamp((f-.47)*26))+.34*smooth(clamp((w-.55)*12))
   if(id===4||id===0)return .39+.70*f+.35*(w-.45)+.12*sin(f*45)
   const t=v+.035*(f-.5)+.01*sin(u*30)
   return .66+.13*sin(61*t)+.095*sin(152*t)+.38*(w-.5)+.1*noise(8*u,t*116)
  }
  const k=smooth(clamp((u-.85)/.15))
  data[y*512+x]=(1-k)*sample(u)+(k?k*sample(u-1):0)
 }
 return data
}
const normals=new Map()
function spherePixels(n){
 if(normals.has(n))return normals.get(n)
 const pixels=[]
 for(let j=0;j<n;j++) for(let i=0;i<n;i++){
  const x=2*(i+.5)/n-1,y=2*(j+.5)/n-1,z2=1-x*x-y*y
  if(z2<0)continue
  const z=sqrt(z2)
  pixels.push((j*n+i)*4,x,y,z,512*Math.atan2(x,z)/T+256,floor(255*(Math.asin(y)/PI+.5))*512,pow(1-z,2.6))
 }
 const buffer=new Float32Array(pixels);normals.set(n,buffer);return buffer
}
function lightSphere(p,lx,ly,lz,time,n){
 if(!p.map)p.map=surface(p.id)
 if(p.canvas?.width!==n){
  p.canvas=layer(n);p.ctx=p.canvas.getContext('2d')
  p.frame=p.ctx.createImageData(n,n)
 }
 const data=p.frame.data,normal=spherePixels(n),m=p.map,color=p.color
 const offset=time*(6+p.id*.79)+59*p.id
 for(let j=0;j<normal.length;j+=7){
  const i=normal[j],x=normal[j+1],y=normal[j+2],z=normal[j+3]
  const u=normal[j+4]+offset,row=normal[j+5],a=u-floor(u)
  const albedo=m[row+(u&511)]*(1-a)+m[row+((u+1)&511)]*a
  const solar=x*lx+y*ly+z*lz
  const diffuse=sqrt(clamp(solar+.065))
  const ambient=.17+.18*z+.12*max(0,-y)
  const brightness=albedo*(ambient+.96*diffuse)
  const rim=normal[j+6],haze=(.4+diffuse)*rim
  const light=clamp((albedo-.71)*3)*diffuse*85+rim*(25+diffuse*140)
  data[i]=color[0]*(brightness+.42*haze)+light+diffuse*12
  data[i+1]=color[1]*(brightness+.51*haze)+light*.95
  data[i+2]=color[2]*(brightness+.6*haze)+light*.89+9
  data[i+3]=255
 }
 p.ctx.putImageData(p.frame,0,0)
 return p.canvas
}
function sun(){
 const n=640,c=layer(n),ctx=c.getContext('2d'),f=ctx.createImageData(n,n)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=2*x/n-1,v=2*y/n-1,r=sqrt(u*u+v*v),a=Math.atan2(v,u)
  if(r>.993)continue
  const z=clamp(1-r*1.48),edge=clamp((r-.57)*9.5)
  const w=clouds(u*12,v*12),cloud=clouds(45*u+4*w,45*v+5*w)
  const k=clouds(u*100+3*cloud,v*100-2*w)*.47+cloud*.48+w*.27
  const jet=clouds(38*u+5*w,38*v+3*w)
  const spike=noise(cos(a)*46,sin(a)*46)*.046+jet*.057
  const rad=r-spike*.28
  const hot=clamp(.83*z+.12+k*1.32-.5+.23*sin(12*w)*cloud)
  const i=(y*n+x)*4
  f.data[i]=255
  f.data[i+1]=rad<.66?90+hot*160+edge*11:70+jet*103
  f.data[i+2]=rad<.66?14+hot*hot*139:18
  f.data[i+3]=rad<.66?255:255*clamp((.662+spike*2-r)*5)*clamp((jet-.36)*3)*clamp(1-(r-.67)*4.8)
 }
 ctx.putImageData(f,0,0);return c
}
const stars=Array.from({length:4300},()=>[rand(),rand(),rand(),rand()])
const rocks=Array.from({length:860},()=>[rand()*T,8.42+(rand()+rand()-1)*.34,(rand()-.5)*.2,rand()])
function space(w,h){
 const c=layer(w,h),ctx=c.getContext('2d')
 ctx.fillStyle='#03050c';ctx.fillRect(0,0,w,h)
 glow(ctx,w*.72,h*.35,w*.65,[[0,'#101c32'],[.56,'#080e1d'],[1,'#06091100']])
 const dust=layer(460,260),dc=dust.getContext('2d'),frame=dc.createImageData(460,260)
 for(let i=0;i<460*260;i++){
  const x=i%460,y=floor(i/460),d=y+x*.47-241
  const q=clouds(x*.021,d*.027)
  const v=pow(q,3)*clamp(1-abs(d+q*64-30)/85)*.75
  frame.data.set([53,84,127,255*v],4*i)
 }
 dc.putImageData(frame,0,0);ctx.drawImage(dust,0,0,w,h)
 for(const [u,v,size,k] of stars){
  const x=u*w,y=v*h
  const r=.32+size**8*1.13
  ctx.globalAlpha=.11+.69*k;ctx.fillStyle=k>.9?'#ffddb1':'#cddffb'
  ctx.beginPath();ctx.arc(x,y,r,0,T);ctx.fill()
  if(size>.988)glow(ctx,x,y,7,[[0,'#c5ddff9a'],[.25,'#85abed44'],[1,'#7699fc00']])
 }
 return c
}
export function position(p,a){return [p.orbit*cos(a),p.orbit*sin(a)*sin(p.tilt),p.orbit*sin(a)*cos(p.tilt)]}
const startPitch=.55
export function initial(){return {yaw:0,pitch:startPitch,zoom:1,focus:-1,names:true,time:0}}
export class System{
 constructor(canvas){
  this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false})
  this.solar=sun();this.hit=[]
 }
 resize(w,h,dpr){
  this.w=w;this.h=h;this.pixel=dpr
  this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr)
  this.ctx.setTransform(dpr,0,0,dpr,0,0)
  this.stars=space(min(this.canvas.width+180,2600),min(this.canvas.height+180,1650))
 }
 draw(state){
  const {yaw,pitch,zoom,time,focus,names}=state
  const {w,h,ctx:c}=this,portrait=w/h<.95
  const mobile=w<=760,small=h<=550
  const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch)
  const roll=portrait?-1.445:-.155,cr=cos(roll),sr=sin(roll)
  const centerX=w*(focus<0||mobile&&!small?.5:.64),centerY=h*(focus>=0&&!small&&mobile?.55:.484)
  const extent=portrait?min(w*.568,h*.354):min(w*.44,h*.555)
  // Keep the entire orbital plane visible at normal zoom, even from the poles.
  const dist=52, perspective=1-11.9*abs(cp)/dist
  const vertical=Math.hypot(sr,sp*cr)/perspective
  const horizontal=Math.hypot(cr,sp*sr)/perspective
  const frame=portrait?min(extent,w*.48/(horizontal+.24)):min(extent,w*.4,(h*.50-(small?44:70))/(vertical+.112))
  this.scale=extent/11.9
  const base=(focus<0?max(1,frame):extent)*zoom/11.9
  const locations=planets.map(p=>position(p,p.phase+time*.37*pow(2.63/p.orbit,1.19)))
  const origin=focus<0?[0,0,0]:locations[focus]
  function view([x,y,z]){
   const a=x*cy+z*sy,b=z*cy-x*sy,d=b*sp-y*cp
   return [a*cr-d*sr,d*cr+a*sr,b*cp+y*sp]
  }
  function project([X,Y,Z]){
   const [x,y,z]=view([X-origin[0],Y-origin[1],Z-origin[2]])
   const s=base*dist/(dist-z)
   return {x:centerX+x*s,y:centerY+y*s,z,s}
  }
  c.drawImage(this.stars,-48-35*sy,-48-35*sp,w+96,h+96)
  const sunPos=project([0,0,0]),radius=sunPos.s*1.24
  const objects=planets.map((p,i)=>({...project(locations[i]),p,light:view(locations[i].map(n=>-n/p.orbit))}))
  objects.push({...sunPos,p:null})
  objects.sort((a,b)=>a.p?.id===focus?1:b.p?.id===focus?-1:a.z-b.z)
  const tracks=objects.map(()=>[]);tracks.push([])
  // Split each orbital path at the camera depths of the planets for correct occlusion.
  for(const planet of planets){
   if(planet.id===focus)continue;const own=objects.findIndex(obj=>obj.p===planet)
   let prev=project(position(planet,0)),bucket=-1,seg
   for(let j=1;j<=220;j++){
    const pt=project(position(planet,T*j/220))
    let b=0;while(b<objects.length&&objects[b].p?.id!==focus&&objects[b].z<pt.z)b++
    b=min(b,own)
    if(b!==bucket){bucket=b;seg=[prev];tracks[b].push(seg)}
    seg.push(pt);prev=pt
   }
  }
  const belt=tracks.map(()=>[])
  for(const [a,r,y,k] of rocks){
   const t=a+time*.092,pt=project([cos(t)*r,y,sin(t)*r])
   let b=0;while(b<objects.length&&objects[b].p?.id!==focus&&objects[b].z<pt.z)b++
   belt[b].push([pt,k])
  }
  c.save();c.globalCompositeOperation='lighter'
  glow(c,sunPos.x,sunPos.y,radius*6,[[0,'#ffcb79d9'],[.14,'#ff8b31ac'],[.24,'#f9772f65'],[.43,'#f86a1b24'],[.72,'#f37a3410'],[1,'#ff8f3700']])
  c.restore()
  this.hit=[]
  for(let i=0;i<tracks.length;i++){
   c.beginPath()
   for(const line of tracks[i]){c.moveTo(line[0].x,line[0].y);for(let j=1;j<line.length;j++)c.lineTo(line[j].x,line[j].y)}
   c.strokeStyle=focus>=0?'#a9cae733':'#adc7e54a';c.lineWidth=.92;c.stroke()
   c.fillStyle='#e0d4be'
   for(const [t,k] of belt[i]){
    const size=min(3,.28+k*k*t.s*.029);c.globalAlpha=.2+k*.53;c.fillRect(t.x,t.y,size,size)
   }
   c.globalAlpha=1
   if(i===objects.length)break
   const {x,y,s,p,light,z}=objects[i]
   if(!p){
    c.save();c.translate(x,y);c.rotate(time*.027)
    glow(c,0,0,radius*2,[[0,'#fff8bc'],[.45,'#ffae28'],[.56,'#ff841cb4'],[.71,'#ff591c40'],[1,'#ff460000']])
    c.drawImage(this.solar,-radius*1.5,-radius*1.5,radius*3,radius*3);c.restore()
    continue
   }
   const r=p.r*s
   if(p.id===focus){c.fillStyle="rgba(0,3,11,.54)";c.fillRect(0,0,w,h)}
   if(x<-2*r||x>w+2*r||y<-2*r||y>h+2*r)continue
   const color=p.color.join(',')
   c.save();c.translate(x,y)
   glow(c,0,0,1.55*r,[[0,'rgba('+color+',.35)'],[.59,'rgba('+color+',.24)'],[1,'rgba('+color+',0)']])
   const ring=(front)=>{
    const slant=cos(yaw)*.3+pitch
    c.save();c.rotate(-.35+.12*sin(yaw));c.scale(1,max(.016,abs(sin(slant))*.68))
    for(let n=0;n<37;n++){
     if(n===10||n===11||n===27)continue
     c.strokeStyle='rgba('+color+','+(.16+.48*abs(sin(n*.33)))+')'
     c.lineWidth=max(.45,r*.024);c.beginPath();c.arc(0,0,r*(1.24+.024*n),front?0:PI,front?PI:T);c.stroke()
    }
    c.restore()
   }
   if(p.id===7)ring(false)
   const tex=lightSphere(p,...light,time,r*this.pixel>99?320:r*this.pixel>42?160:96)
   c.drawImage(tex,-r,-r,r*2,r*2)
   // Tangent-space vector insignia stay readable as the camera crosses the orbital plane.
   c.save();const dim=p.id<2?24:128,sz=r*(p.id===5?.93:1.06)
   c.rotate(.085*sin(time*.36+p.id));c.scale(sz/dim,sz/dim);c.translate(-dim/2,-dim/2)
   c.shadowColor='#030611ca';c.shadowBlur=max(1,r*.13*this.pixel);c.shadowOffsetY=1.2
   c.fillStyle='#fff';c.fill(marks[p.id],'evenodd');c.restore()
   if(p.id===7)ring(true)
   c.restore()
   this.hit.push({x,y,r,p,z})
  }
  const labels=[],obstacles=[...this.hit,{x:sunPos.x,y:sunPos.y,r:radius}]
  c.font='500 '+(mobile?11:13)+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle'
  for(const pt of [...this.hit].reverse()){
   const {x,y,r,p}=pt
   if(pt.p.id!==focus&&objects.some(o=>o.p?.id!==focus&&o.z>pt.z&&Math.hypot(o.x-x,o.y-y)<o.s*(o.p?.r??1.24)*.94)){pt.hidden=true;continue}
   if(!names||focus>=0)continue
   const tw=c.measureText(p.name).width/2+4
   for(const dir of [1,-1]){
    const ly=y+dir*(r*(p.id===7?1.21:1)+14)
    if(ly>h-18||ly<17||x<tw||x>w-tw)continue
    if(ly>h-(small?60:118)&&abs(x-w/2)<210+tw)continue
    if(labels.some(l=>abs(l.x-x)<tw+l.tw&&abs(l.y-ly)<18))continue
    if(obstacles.some(l=>l!==pt&&abs(x-l.x)<tw+l.r&&abs(ly-l.y)<l.r+6))continue
    c.shadowColor='#010205';c.shadowBlur=6;c.fillStyle='#ebf2ff';c.fillText(p.name,x,ly);c.shadowBlur=0
    labels.push({x,y:ly,tw});break
   }
  }
 }
}
