/*!
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

*/
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
const tau=Math.PI*2
const $=id=>document.getElementById('tw-'+id)
const stages=[
 ['Intake','Air enters through the filter. Density changes with ambient temperature, pressure and humidity, so the same air volume can carry different masses.',[0,1,2,3],-3.6,0x52c7ff],
 ['Compressor','The shaft turns rows of blades. Stationary vanes redirect flow between stages. Pressure rises and the air warms as the compressor consumes shaft work.',[8],-1.95,0x50a9ef],
 ['Combustor','Fuel burns in compressed air, adding heat. The outlet feeds the turbine. The recorded turbine inlet temperature differs from the local flame temperature.',[5],0.42,0xff5a19],
 ['Turbine','Hot gas expands through rows of blades, driving the compressor and generator. The drop between inlet and outlet temperatures helps explain the work available.',[5,6],2.05,0xff972f],
 ['Exhaust','Gas leaves with residual heat. Exhaust measurements help explain emissions. Energy recovery would require additional equipment outside this model.',[4,6],3.6,0xffcd70],
 ['Shaft','The rotating shaft transfers turbine work to the compressor and generator. The recorded electrical energy yield is a plant output. It does not measure shaft torque or speed.',[7],-0.15,0x94a4b0]
]
let selected=2, split=false, cut=true, heat=false, play=false
let controls,engine,canvas,stage,active=false
const append=(parent,obj,x=0,y=0,z=0)=>{obj.position.set(x,y,z);parent.add(obj);return obj}
const aspect=()=>stage.clientWidth/stage.clientHeight
const setActive=(id,value)=>$(id).setAttribute('aria-pressed',String(value))
function select(i){
 selected=i
 for(const [j] of stages.entries())setActive('part'+j,i===j)
 const [name,desc,sensors]=stages[i], readings=d.samples[idx]
 $('detail').innerHTML='<div><div class="kicker">COMPONENT '+String(i+1).padStart(2,'0')+'</div><h2>'+name+'</h2><p>'+desc+'</p></div><div><div class="kicker">RECORDED &nbsp; / &nbsp; CASE '+(idx+1)+'</div>'+sensors.map(j=>'<div class="line"><small>'+names[j]+'</small><b>'+readings[j]+' '+units[j]+'</b></div>').join('')+'</div>'
 if($('probe')) {
 $('probe').textContent=name+'  ·  '+readings[sensors[0]]+' '+units[sensors[0]]
 $('probe').title=names[sensors[0]]
 $('legend').textContent=heat?'Relative heat  ·  blue → amber → orange':'Drag to rotate  ·  Scroll to zoom'
 $('play').textContent=play?'Pause':'Play'
 setActive('heat',heat)
 setActive('split',split)
 setActive('cut',cut)
 }
 engine?.refresh()
}
function build(){
 const view=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power',preserveDrawingBuffer:true})
 view.toneMapping=T.ACESFilmicToneMapping
 view.toneMappingExposure=1.28
 const scene=new T.Scene(),pmrem=new T.PMREMGenerator(view),room=new RoomEnvironment()
 scene.environment=pmrem.fromScene(room,.04).texture
 room.dispose()
 pmrem.dispose()
 const camera=new T.PerspectiveCamera(31,aspect(),.05,130)
 const ctl=controls=new OrbitControls(camera,canvas)
 ctl.enablePan=false
 ctl.minDistance=4
 ctl.maxDistance=36
 ctl.rotateSpeed=.62
 const groups=stages.map(()=>append(scene,new T.Group()))
 const shells=[], rotors=[], metals=[]
 const light=(x,y,z,hue,i)=>append(scene,new T.DirectionalLight(hue,i),x,y,z)
 light(-3,7,4,0xecf6ff,2)
 light(2,4,-3,0xbadfff,3)
 light(-1,-6,2,0x78a2dc,.8)
 append(scene,new T.PointLight(0xff5a0c,6,2.7),.7,.4,1.23)
 const alloy=0xa1b1c3, graphite=0x34495e,chrome=0xdce3ef,black=0x112334,brass=0xbf895c
 function material(i,tone,rough=.36){
   const mat=new T.MeshStandardMaterial({color:tone,roughness:rough,metalness:.82,side:T.DoubleSide})
   metals.push([i,mat,mat.color.clone()])
   return mat
 }
 const mats=groups.map((_,i)=>[alloy,graphite,chrome,black,brass].map(col=>material(i,col)))
 function lathe(parent,pts,mat,start=0,sweep=tau,n=56){
   const g=new T.LatheGeometry(pts.map(([x,r])=>new T.Vector2(r,x)),n,start,sweep)
   g.rotateZ(-Math.PI/2)
   return append(parent,new T.Mesh(g,mat))
 }
 function band(parent,x,w,r,mat,inner=.01){
   const left=x-w/2,right=x+w/2
   return lathe(parent,[[left,inner],[left,r],[right,r],[right,inner],[left,inner]],mat)
 }
 function housing(i,profile,m=0){
   const pts=[...profile,...profile.map(([x,r])=>[x,r-.049]).reverse(),profile[0]]
   lathe(groups[i],pts,mats[i][m],1.23,3.3,34)
   shells.push( lathe(groups[i],pts,mats[i][m],4.53,tau-3.3,34) )
 }
 function repeat(g,mat,parent,x,r,n,half=false,twist=0){
   const mesh=append(parent,new T.InstancedMesh(g,mat,n),x)
   const dummy=new T.Object3D()
   for(let j=0;j<n;j++){
     const a=half?2.88+(j/(n-1)-.5)*3.14:j*tau/n
     dummy.position.set(0,Math.cos(a)*r,Math.sin(a)*r)
     dummy.rotation.set(a,twist,0,'XYZ')
     dummy.updateMatrix()
     mesh.setMatrixAt(j,dummy.matrix)
   }
   return mesh
 }
 function flange(i,x,r){
   housing(i,[[x-.043,r-.1],[x-.042,r],[x+.042,r],[x+.043,r-.1]],2)
   const bolt=new T.CylinderGeometry(.026,.026,.127,6).rotateZ(Math.PI/2)
   repeat(bolt,mats[i][3],groups[i],x,r-.042,21,true)
 }
 // A tapered airfoil with varying stagger along its span. Instancing keeps a full stage to one draw.
 function airfoil(span,chord,stagger){
   const v=[],f=[]
   const n=8,h=6
   for(let j=0;j<=h;j++){
     const u=j/h
     for(let k=0;k<=n;k++){
       const t=k/n,angle=(.3+.86*u)*stagger
       const x=chord*(t-.5)*(1-.13*u)
       const z=.21*chord*Math.sin(Math.PI*t)
       v.push(x*Math.cos(angle)-z*Math.sin(angle)+.04*u*u,span*u,x*Math.sin(angle)+z*Math.cos(angle))
       if(j&&k){const a=j*(n+1)+k; f.push(a-n-2,a-n-1,a,a-n-2,a,a-1)}
     }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
   geo.setIndex(f);geo.computeVertexNormals()
   return geo
 }
 // Shaft, entry lip, supports and tapering spinner.
 band(groups[5],0,9.1,.128,mats[5][2])
 const shaft=append(groups[5],new T.Group())
 rotors.push(shaft)
 for(let x of [-4.37,4.38])repeat(new T.BoxGeometry(.16,.018,.036),mats[5][1],shaft,x,.126,10)
 housing(0,[[-4.25,1.35],[-4.29,1.4],[-4.27,1.48],[-4.15,1.51],[-3.7,1.385],[-3.2,1.36]])
 flange(0,-3.28,1.44)
 lathe(groups[0],[[-4.29,.128],[-4.08,.26],[-3.95,.32],[-3.78,.35],[-3.21,.35]],mats[0][1])
 band(groups[0],-3.87,.043,.344,mats[0][2])
 repeat(airfoil(.98,.235,-.56),mats[0][2],groups[0],-3.6,.35,9)
 // Axial compressor and turbine discs interleaved with stators.
 for(let i of [1,3]){
   const comp=i===1,p=groups[i],m=mats[i],n=comp?8:4,step=comp?.32:.398,orig=comp?-3.2:1.24
   const hub=t=>comp?.35+.365*t:.65-.28*t
   const rim=t=>comp?1.36-.37*t:.965+.29*t
   housing(i,[[orig,rim(0)],[orig+n*step,rim(1)]],1)
   const spool=append(p,new T.Group())
   rotors.push(spool)
   lathe(spool,[[orig,.129],[orig,hub(0)],[orig+n*step,hub(1)],[orig+n*step,.129]],m[3])
   for(let j=0;j<n;j++){
     const x=orig+(j+.25)*step,t=(j+.25)/n,r=hub(t),b=rim(t)
     band(spool,x,step*.4,r+.045,m[0],r-.05)
     repeat(airfoil(b-.105-r,step*.62,1),m[2],spool,x,r+.02,comp?29+j*2:31)
     repeat(airfoil(b-.105-r,step*.48,-.85),m[0],p,x+.5*step,r,comp?27+2*j:26)
     housing(i,[[x-.025,b+.01],[x+.015,b+.035],[x+.055,b+.01]])
   }
   flange(i,orig+.01,rim(0)+.079)
   flange(i,orig+n*step-.015,rim(1)+.1)
 }
 // Annular can arrangement. Emissive parts denote heat, not flame simulation.
 const c=groups[2],m=mats[2]
 housing(2,[[-.64,1],[-.38,1.28],[.8,1.29],[1.24,.965]],1)
 for(let x of [-.34,.72])flange(2,x,1.39)
 band(c,.3,1.875,.225,m[1])
 const amber=new T.MeshBasicMaterial({color:0xff701f})
 function cans(x,w,r,material,end=r){
   repeat(new T.CylinderGeometry(end,r,w,22).rotateZ(-Math.PI/2),material,c,x,.725,10)
 }
 cans(-.445,.38,.106,m[2],.196)
 cans(.326,1.18,.187,amber,.16)
 cans(.994,.476,.197,m[4],.145)
 for(let j=0;j<9;j++)cans(-.282+.119*j,.081,.217-j*.004,j%3?m[4]:m[1])
 for(let j=0;j<10;j++){
   const pipe=new T.CatmullRomCurve3([[-.62,.9],[-.47,1.05],[-.28,1.08],[-.15,.895]].map(([x,y])=>new T.Vector3(x,y,0)))
   const tube=append(c,new T.Mesh(new T.TubeGeometry(pipe,14,.023,7),m[2]))
   tube.rotation.x=tau*j/10
 }
 housing(4,[[2.832,1.255],[3.2,1.28],[3.9,1.39],[4.26,1.47]])
 flange(4,4.19,1.56)
 lathe(groups[4],[[2.832,.375],[3.14,.376],[3.38,.32],[4.1,.13]],mats[4][1])
 repeat(airfoil(1,.27,.26),mats[4][0],groups[4],3.28,.32,8)
 // Colored tracers follow a representative annulus through the section.
 const count=108
 const pos=new Float32Array(count*6),rgb=new Float32Array(count*6)
 const trail=new T.BufferGeometry()
 trail.setAttribute('position',new T.BufferAttribute(pos,3))
 trail.setAttribute('color',new T.BufferAttribute(rgb,3))
 const streams=append(scene,new T.LineSegments(trail,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.83,blending:T.AdditiveBlending,depthWrite:false})))
 streams.frustumCulled=false
 const blue=new T.Color(0x56cfff),hot=new T.Color(0xff9a33)
 function traces(time){
   for(let j=0;j<count;j++){
     const start=((j*.6180339887+time*.135)%1)*10-5
     const a=1.6+.86*Math.sin(2.34*j)+Math.min(4,Math.max(0,start+3.5))*.042
     const r=(.83+.21*Math.sin(j*14.2))*(1+.31*Math.max(0,Math.abs(start)-3))
     for(let k=0;k<2;k++){
       const off=j*6+k*3
       pos[off]=start+.16*k;pos[off+1]=r*Math.cos(a);pos[off+2]=r*Math.sin(a)
       ;(start<0?blue:hot).toArray(rgb,off)
       if(k===0)rgb.fill(0,off,off+3)
     }
   }
   trail.attributes.position.needsUpdate=trail.attributes.color.needsUpdate=true
 }
 let dirty=true,time=0,old=0
 function reset(){
   const z=(split?14:10.4)/Math.min(2,aspect())/.54
   camera.position.set(-.38,.225,1).normalize().multiplyScalar(z)
   ctl.target.set(-.1,0,0);ctl.update();dirty=true
 }
 function resize(){
   if(stage.clientWidth<1)return
   view.setPixelRatio(Math.min(1.55,devicePixelRatio))
   view.setSize(stage.clientWidth,stage.clientHeight,false)
   camera.aspect=aspect();camera.updateProjectionMatrix()
   reset()
 }
 new ResizeObserver(resize).observe(stage)
 resize()
 function refresh(){
   shells.forEach(o=>o.visible=!cut)
   streams.visible=!split
   for(const [i,mat,base] of metals){
      const col=new T.Color(stages[i][4])
      mat.color.copy(base)
      if(heat)mat.color.lerp(col,.75)
      mat.emissive.copy(col).multiplyScalar((heat?.24:0)+(selected===i?.115:0))
   }
   groups.forEach((o,i)=>{o.position.set(split&&i<5?(i-2)*.92:0,split&&i===5?-2.08:0,0)})
   dirty=true
 }
 const ray=new T.Raycaster(),mouse=new T.Vector2(),ptr=new T.Vector2()
 canvas.addEventListener('pointerdown',e=>ptr.set(e.clientX,e.clientY))
 canvas.addEventListener('pointerup',e=>{
   if(Math.hypot(e.clientX-ptr.x,e.clientY-ptr.y)>5)return
   const b=canvas.getBoundingClientRect()
   mouse.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1)
   ray.setFromCamera(mouse,camera)
   const hit=ray.intersectObjects(groups,true).find(h=>h.object.visible)
   if(!hit)return
   let o=hit.object
   while(o.parent!==scene)o=o.parent
   select(groups.indexOf(o))
 })
 ctl.addEventListener('change',()=>{dirty=true})
 const anchor=new T.Vector3()
 function draw(now){
   if(!active||document.hidden)return
   if(now-old<32&&!dirty)return
   const dt=Math.min((now-old)/1000,.08)
   old=now
   if(!play&&!dirty)return
   if(play)time+=dt
   rotors.forEach(o=>o.rotation.x=time*.58)
   traces(time)
   view.render(scene,camera)
   const model=groups[selected]
   anchor.set(stages[selected][3],selected===5?.15:1.1,0).add(model.position).project(camera)
   $('probe').style.left=Math.min(79,Math.max(21,50+50*anchor.x))+'%'
   $('probe').style.top=Math.max(9,Math.min(74,50-50*anchor.y-14))+'%'
   dirty=false
 }
 return {reset,refresh,draw,resize,rewind(){time=0;dirty=true}}
}
function fallback(){
 engine=null
 active=false
 const art=document.querySelector('.hero .art')
 $('viewport').innerHTML='<div class="tw-still">'+(art?'<img alt="Illustration of a turbine cutaway" src="'+art.src+'">':'')+'<p>Static illustration. To rotate the machine, open this page in a browser with WebGL 2 enabled. Select a component below to see recorded values.</p></div>'
 $('tools').hidden=true
}
function fullscreen(){
 const box=$('viewer')
 const expanded=()=>document.fullscreenElement===box||box.classList.contains('tw-max')
 const update=()=>{$('full').textContent=expanded()?'Exit full screen':'Full screen'}
 document.addEventListener('fullscreenchange',update)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){box.classList.remove('tw-max');update()}})
 $('full').onclick=async()=>{
   if(document.fullscreenElement===box){await document.exitFullscreen()}
   else if(box.classList.contains('tw-max'))box.classList.remove('tw-max')
   else try{await box.requestFullscreen()}catch{box.classList.add('tw-max')}
   update()
 }
}
let frame=0
function bindFrames(){
 function wake(){
  if(frame)return
  frame=requestAnimationFrame(function tick(t){
    frame=0
    if(!active||document.hidden||!engine)return
    engine.draw(t)
    if(play)wake()
  })
 }
 new IntersectionObserver(([entry])=>{
   active=entry.isIntersecting&&!!engine
   if(active)wake()
 }).observe(stage)
 controls.addEventListener('change',wake)
 $('viewer').addEventListener('click',wake)
 canvas.addEventListener('pointerup',wake)
 document.addEventListener('visibilitychange',wake)
 new ResizeObserver(wake).observe(stage)
 return wake
}
let wake
window.openTwin=function(){
 const node=document.getElementById('twin')
 if(!node||node.hidden||typeof d==='undefined'||!d)return
 if(stage){engine?.resize();select(selected);wake?.();return}
 node.innerHTML='<div class="pageTitle"><div class="kicker">VIRTUAL ASSEMBLY &nbsp; / &nbsp; EDUCATIONAL MODEL</div><h1>Inside the gas turbine</h1><p>Follow the air from left to right. Select a component to see how it works and which readings relate to it.</p></div>'+
 '<div id="tw-viewer"><div id="tw-viewport"><canvas id="tw-canvas" aria-label="Rotatable gas turbine model. Choose a component below to see its readings."></canvas><div id="tw-probe"></div><small id="tw-legend"></small></div>'+
 '<div id="tw-tools"><button id="tw-play">Pause</button><button id="tw-cut">Cutaway</button><button id="tw-split">Exploded view</button><button id="tw-heat">Heat colours</button><button id="tw-reset">Reset</button><button id="tw-full">Full screen</button></div>'+
 '<div id="tw-rail">'+stages.map(([title],i)=>'<button id="tw-part'+i+'"><span>0'+(i+1)+'</span>'+title+'</button>').join('')+'</div>'+
 '<div id="tw-detail" aria-live="polite"></div></div>'+
 '<p class="note">The readings come from the case selected in Overview. Component locations are approximate. Air paths, rotational speed and heat colours are illustrative. This model does not simulate the plant or predict its temperature field.</p>'
 stage=$('viewport')
 canvas=$('canvas')
 stages.forEach((_,i)=>$('part'+i).onclick=()=>{select(i);wake?.()})
 $('play').onclick=()=>{play=!play;select(selected)}
 $('cut').onclick=()=>{cut=!cut;select(selected)}
 $('split').onclick=()=>{split=!split;select(selected);engine.reset()}
 $('heat').onclick=()=>{heat=!heat;select(selected)}
 $('reset').onclick=()=>{split=heat=play=false;engine.rewind();cut=true;select(2);engine.reset()}
 try{
   if(!canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'}))throw new Error('WebGL 2 unavailable')
   engine=build()
   fullscreen()
   wake=bindFrames()
   canvas.addEventListener('webglcontextlost',fallback)
 }catch(err){console.warn('3D preview unavailable',err);fallback()}
 select(selected)
}
