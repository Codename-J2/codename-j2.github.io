import { System, planets, initial } from './scene.js?v=2'
const el=s=>document.querySelector(s)
const canvas=el('canvas'), system=new System(canvas)
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const state=initial(), pointers=new Map()
let running=!reduced, rate=1, zoom=1, spinX=0, spinY=0, previous=0, tap=null, pending=0
const limit=(n,a,b)=>Math.min(b,Math.max(a,n))
function render(){if(!pending)pending=requestAnimationFrame(frame)}
function frame(ms){
 pending=0
 const dt=Math.min((ms-previous)/1000,.05);previous=ms
 if(running)state.time+=dt*rate
 if(!pointers.size){
  state.yaw+=spinX*dt;state.pitch+=spinY*dt
  spinX*=Math.exp(-6*dt);spinY*=Math.exp(-6*dt)
 }
 state.zoom=reduced?zoom:state.zoom+(zoom-state.zoom)*(1-Math.exp(-10*dt))
 system.draw(state)
 if(running||Math.abs(state.zoom-zoom)>.001||Math.abs(spinX)+Math.abs(spinY)>.005)render()
}
function resize(){
 system.resize(innerWidth,innerHeight,Math.min(devicePixelRatio||1,2,Math.max(1,2000/innerWidth)))
 if(state.focus>=0)zoom=focusScale(state.focus)
 render()
}
function changeZoom(k){
 zoom=limit(zoom*k,.45,14);render()
}
function toggle(){
 const play=el('#play')
 play.title=running?'Pause (Space)':'Play (Space)'
 play.setAttribute('aria-label',running?'Pause':'Play')
 play.querySelector('path').setAttribute('d',running?'M6 4h4v16H6zm8 0h4v16h-4z':'M6 3v18l15-9z')
 render()
}
function toggleNames(){
 state.names=!state.names
 el('#names').setAttribute('aria-pressed',String(state.names));render()
}
function focusScale(id){
 const r=planets[id].r
 return Math.min(system.w*.22,system.h*.195)*(id===7?.8:1)/(r*system.scale)
}
let savedView
function focus(id){
 if(id<0){
  if(savedView)Object.assign(state,savedView)
  savedView=null;zoom=state.zoom;state.focus=-1
 }else{
  if(state.focus===-1)savedView={yaw:state.yaw,pitch:state.pitch,zoom:state.zoom}
  state.focus=id
  const p=planets[id]
  el('h2').textContent=p.name;el('.details p').textContent=p.about
  zoom=focusScale(id)
 }
 spinX=spinY=0
 el('.details').hidden=id<0
 el('#hint').style.visibility=id<0?'visible':'hidden'
 render()
}
function reset(){
 focus(-1);Object.assign(state,initial())
 zoom=rate=1;el('#speed').textContent='1×'
 el('#names').setAttribute('aria-pressed','true');render()
}
function hit(x,y){
 for(let i=system.hit.length-1;i>=0;i--){
  const b=system.hit[i]
  if(!b.hidden&&Math.hypot(b.x-x,b.y-y)<Math.max(17,b.r*1.14))return b.p.id
 }
 return -1
}
function distance(){
 const [a,b]=pointers.values()
 return Math.hypot(a.x-b.x,a.y-b.y)
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0)return
 canvas.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,t:e.timeStamp})
 spinX=spinY=0
 tap=pointers.size===1?{x:e.clientX,y:e.clientY,id:hit(e.clientX,e.clientY)}:null
})
canvas.addEventListener('pointermove',e=>{
 const last=pointers.get(e.pointerId)
 if(!last){canvas.style.cursor=hit(e.clientX,e.clientY)>=0?'pointer':'grab';return}
 const before=pointers.size===2?distance():0
 const x=e.clientX,y=e.clientY
 pointers.set(e.pointerId,{x,y,t:e.timeStamp})
 if(pointers.size>1){
  if(before>2)changeZoom(distance()/before);return
 }
 if(tap&&Math.hypot(x-tap.x,y-tap.y)<4)return
 tap=null
 canvas.style.cursor='grabbing'
 const dx=(x-last.x)*Math.PI*2/Math.max(430,innerWidth)
 const dy=(y-last.y)*Math.PI*2/Math.max(440,innerHeight)
 state.yaw+=dx;state.pitch+=dy
 if(!reduced){
  const f=500/Math.max(12,e.timeStamp-last.t)
  spinX=limit(dx*f,-2.7,2.7);spinY=limit(dy*f,-2.7,2.7)
 }
 render()
})
function release(e){
 if(!pointers.has(e.pointerId))return
 const last=pointers.get(e.pointerId)
 if(e.timeStamp-last.t>85)spinX=spinY=0
 pointers.delete(e.pointerId);canvas.style.cursor='grab'
 if(e.type==='pointerup'&&tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<6){
  if(tap.id>=0)focus(tap.id===state.focus?-1:tap.id)
  else if(state.focus>=0)focus(-1)
 }
 tap=null;render()
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release)
canvas.addEventListener('wheel',e=>{
 e.preventDefault();changeZoom(Math.exp(-limit(e.deltaY*(e.deltaMode===1?18:1),-280,280)*.00155))
},{passive:false})
el('#play').onclick=()=>{running=!running;toggle()}
el('#speed').onclick=()=>{
 rate=rate===1?2:rate===2?4:rate===4?.5:1
 el('#speed').textContent=rate+'×';running=true;toggle()
}
el('#in').onclick=()=>changeZoom(1.3)
el('#out').onclick=()=>changeZoom(1/1.3)
el('#names').onclick=toggleNames
el('#reset').onclick=reset
el('#back').onclick=()=>focus(-1)
for(const p of planets){
 const button=document.createElement('button');button.textContent=p.name
 button.onclick=()=>{focus(p.id);canvas.focus()};el('nav').append(button)
}
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 switch(e.key){
  case 'ArrowLeft':state.yaw-=.13;break
  case 'ArrowRight':state.yaw+=.13;break
  case 'ArrowUp':state.pitch-=.13;break
  case 'ArrowDown':state.pitch+=.13;break
  case '+': case '=':changeZoom(1.2);break
  case '-':changeZoom(1/1.2);break
  case 'Home':reset();break
  case 'Escape':focus(-1);break
  case ' ':if(e.target.closest('button,a'))return;running=!running;toggle();break
  default:return
 }
 e.preventDefault();render()
})
window.addEventListener('resize',resize)
resize();toggle()
