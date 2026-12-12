import {cast} from './cast.js'
import {addMilestones} from './milestones.js'
import {makeLabels} from './labels.js'
import {stageBounds,fitDesk,projectionGate} from './framing.js'
import './style.css'
import {makeLens} from './effects'
import {startDialogue} from './dialogue.js'
import {portrait} from './avatars.js'
import './atelier.css'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {agents,sample,duration} from './simulation'
import {createStudio,colors} from './studio'

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const ico={
 video:'M3 5h11q2 0 2 2v10q0 2-2 2H3q-1 0-1-2V7q0-2 1-2ZM16 10l6-4v12l-6-4Z',
 spark:'M11 3Q11 11 3 12Q11 12 11 21Q12 12 20 12Q12 11 11 3ZM19 2v6m-3-3h6',
 chat:'M4 4h16q1 0 1 2v11q0 1-2 1H9l-6 4V6Q3 4 4 4ZM7 9h10M7 13h7',
 studio:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',
 coast:'M2 18q3-2 5 0t5 0 5 0 5 0M3 14l7-10 7 10M14 10l3-4 5 8M8 8l2 2 2-2',
 earth:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
 moon:'M21 14a9.5 9.5 0 0 1-11-11A9.5 9.5 0 1 0 21 14Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 5l-1.5 1.5M5 19l1.5-1.5M19 19l-1.5-1.5',
 tag:'M3 3h10l9 9-10 10-9-9z M9 8A1 1 0 1 1 7 8 1 1 0 0 1 9 8',
 expand:'M9 4H4v5M15 4h5v5M4 15v5h5m11-5v5h-5',
 target:'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M6 6l12 12M6 18 18 6',
 team:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 3a4 4 0 0 1 0 8',
 rotate:'M8 5a8 8 0 0 1 12 7M16 19a8 8 0 0 1-12-7M16 11l4 3 3-4M8 13l-4-3-3 4',
 pause:'M8 5v14M16 5v14',play:'M7 4l12 8-12 8z',prev:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',
 bot:'M12 3v3M6 6h12q3 0 3 3v8q0 3-3 3H6q-3 0-3-3V9q0-3 3-3M8 11v3m8-3v3M1 11v4m22-4v4'
}
function icon(name,size=18){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(name==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(name==='pause'?3.4:1.85)+'"><path d="'+ico[name]+'"/></svg>'}
all('[data-ico]').forEach(n=>n.outerHTML=icon(n.dataset.ico))
const app=$('#app'),cv=$('#view'),markers=$('#markers'),panel=$('#panel'),transport=$('#transport'),cities=$('#cities')
const V=(...x)=>new T.Vector3(...x),clock=t=>new Date(Math.floor(t)*1e3).toISOString().slice(14,19)
const places=[
 ['上海',121.47,31.23,'AGV 调度工程师','星浦机器人 · 车队调度 / C# / 路径规划'],
 ['东京',139.69,35.69,'机器人仿真工程师','海岬研究所 · ROS 2 / 数字孪生 / 物理仿真'],
 ['新加坡',103.82,1.35,'仓储系统工程师','远湾物流 · WMS / 设备集成 / SQL'],
 ['慕尼黑',11.58,48.14,'AMR 导航工程师','松林自动化 · SLAM / C++ / 传感器融合'],
 ['西雅图',-122.33,47.6,'机器人平台工程师','栈桥技术 · 云端调度 / Go / 可观测性'],
 ['悉尼',151.21,-33.87,'自动化测试工程师','蓝桉工业 · Python / HIL / 回归测试']
]
const statusText={waiting:'待命',working:'执行中',done:'已完成'}
function chip(i){return '<div class="cast-face"><img alt="" src="'+portrait(i)+'"></div>'}
const setup=async()=>{
 const renderer=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance',alpha:false})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
 const camera=new T.PerspectiveCamera(40,1,.11,300)
 const {scene,world,stations,night,update,deskEarth,globe,look}=await createStudio(renderer,camera)
 const c=new OrbitControls(camera,cv)
 c.enableDamping=true;c.dampingFactor=.09;c.rotateSpeed=.65;c.zoomSpeed=1.06;c.enablePan=true;c.screenSpacePanning=true
 const ray=new T.Raycaster()
 const lens=makeLens(renderer)
 const gates=stations.map(st=>projectionGate(st.operator.screen,camera))
 const caption=$('#caption')
 let director=innerWidth>800&&!matchMedia('(prefers-reduced-motion: reduce)').matches,filmTarget=null
 let pointerT=-30,shotKind=-1,confirmedAt=-12,wasAdopted=false,turntable=null
 function framing(){
  if(!director||view!=='studio'||!panel.hidden)return null
  if(time>=15&&time<19)return 5
  if(time>=19&&time<25)return chat.isAdopted()&&simClock-confirmedAt>1.85?3:2
  if(time>=35.5&&time<40)return 2
  if(time>=44&&time<48)return 3
  if(time>=52&&time<56)return 4
  if(time>=62&&time<66)return 5
  if(time>=25&&time<28.4)return 1
  if(time>=32.6&&time<35.5)return 0
  return null
 }
 function updateGuide(){
   $('#direct').setAttribute('aria-pressed',String(director))
   app.classList.toggle('framed',filmTarget!=null&&panel.hidden&&view==='studio')
   $('#castbar').hidden=view!=='studio'
   for(const b of all('#castbar [data-seat]'))b.setAttribute('aria-pressed',String(+b.dataset.seat===(selected??filmTarget)))
 }
 function takeOver(){
   director=false;filmTarget=null;updateGuide()
 }
 $('#direct').onclick=()=>{
   director=!director;filmTarget=null
   if(director&&(!panel.hidden||view!=='studio'))go('studio')
   else if(view==='studio'&&panel.hidden)aim()
   updateGuide()
 }
 $('#castbar').innerHTML='<b>3D</b>'+agents.map((a,i)=>'<button '+(i===2?'id="slice" ':'')+'title="'+a.name+' · '+a.role+' ('+(i+1)+')" aria-label="查看 '+a.name+' 的三维工位" data-seat="'+i+'"><img alt="" src="'+portrait(i)+'"></button>').join('')
 $('#castbar').onclick=e=>{
  const seat=e.target.closest('[data-seat]')
  if(seat){pause();select(+seat.dataset.seat)}
 }
 const artbook=$('#artbook')
 function showArt(k){
  const a=agents[selected]
  artbook.querySelector('strong').textContent=a.name
  const img=artbook.querySelector('img')
  img.alt=a.name+' · '+(k==='hero'?'角色特写':'模型三视图')
  img.src='./gallery/'+cast[selected].key+'-'+k+'.jpg'
  for(const b of artbook.querySelectorAll('[data-art]'))b.classList.toggle('on',b.dataset.art===k)
  if(!artbook.open)artbook.showModal()
 }
 artbook.onclick=e=>{
  if(e.target.dataset.art)showArt(e.target.dataset.art)
  else if(e.target===artbook||e.target.id==='artclose')artbook.close()
 }

 cv.addEventListener('pointermove',e=>{
  look.x=T.MathUtils.clamp((e.clientX/(w-(fine()?(!panel.hidden?panel.offsetWidth:chat.root.hidden?0:chat.root.offsetWidth):0))-.5)*1.8,-1,1)
  look.y=T.MathUtils.clamp((e.clientY/h-.46)*1.55,-1,1);pointerT=simClock
 })

 let view='studio',selected=null,page='logs',showTags=true,dark=true,city=0,playing=true,speed=1,time=13,state=sample(time),transition=null
 let w=0,h=0,drag=null,detailKey='',previous=0,simClock=0,orbitBefore=null,scrub=false,clockBefore=false
 const fine=()=>w>800||h<=570,moving=()=>time>=duration
 let chatWanted=innerWidth>800
 function pause(){playing=false;syncPlay()}
 const chat=startDialogue({onClose:()=>showChat(false),onSelect:select,onPause:pause,onSeek:t=>{pause();setClock(t)}})
 function syncChat(){
  const active=view==='studio'&&panel.hidden&&chatWanted
  app.classList.toggle('in-chat',active)
  if(active&&chat.root.hidden)chat.show()
  if(!active)chat.hide()
 }
 function showChat(flag){
  chatWanted=flag
  if(flag&&(!panel.hidden||view!=='studio'))go('studio')
  else{syncChat();offset();aim()}
 }
 $('#conversation').onclick=()=>showChat(true)
 const mark=(text,callback)=>{let b=document.createElement('button');b.className='tag';b.innerHTML=text;markers.append(b);b.onclick=callback;return b}
 const names=agents.map((a,i)=>mark('<span class="dot"></span><b>'+a.name+'</b><small>'+a.role+'</small>',()=>select(i)))
 const labelLayout=makeLabels(camera,stations,names,chat.voice,deskEarth)
 names.forEach((tag,i)=>{
   tag.classList.add('station')
   tag.setAttribute('aria-label',agents[i].name+' · '+agents[i].role)
 })
 const points=places.map(([name,lon,lat],i)=>{
  const p=globe.point(lon,lat,1.018)
  const sphere=new T.Mesh(new T.SphereGeometry(.013,12,10),new T.MeshBasicMaterial({color:0xffdc7c}))
  sphere.position.copy(p);world.add(sphere)
  return {p,sphere,tag:mark('<b>'+name+'</b>',()=>goCity(i))}
 })
 function screen(){
  w=innerWidth;h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(w,h,false)
  offset()
 }
 let stage
 function offset(){
  camera.aspect=w/h
  camera.clearViewOffset()
  stage=stageBounds(w,h,!panel.hidden?panel:chat.root,fine(),view==='planet')
  camera.setViewOffset(w,h,stage.dx,stage.dy,w,h)
  camera.updateProjectionMatrix()
 }
 function fly(pos,target,ms=850,instant=false){
  turntable=null
  transition=null
  c.enableDamping=false;c.update();c.enableDamping=true
  if(instant){camera.position.copy(pos);c.target.copy(target);c.update();return}
  const span=target.distanceTo(c.target)
  const lift=view==='studio'&&span>2&&pos.y<5&&camera.position.y<5?Math.min(3.75,.65*span):0
  transition={at:performance.now(),ms,p0:camera.position.clone(),p1:pos.clone(),q0:c.target.clone(),q1:target.clone(),lift}
 }
 function aim(reset=false,angle=null){
  if(view==='planet'){filmTarget=null;updateGuide();goCity(city,reset);return}
  const space=Math.max(150,stage.right-24)
  const fit=Math.max(1,(fine()?1.11:.93)*h/space,.82*h/(stage.bottom-stage.top))
  filmTarget=framing();updateGuide()
  shotKind=angle??(filmTarget===2&&time<23?0:1)
  const framed=selected??filmTarget
  if(framed!==null){
   const st=stations[framed],profile=cast[framed],side=profile.hand?1:-1
   const target=st.g.localToWorld(V(.20*side,1.225,.16))
   const dir=V(profile.turn,.142,1).applyAxisAngle(V(0,1,0),st.g.rotation.y).normalize()
   const d=fitDesk(st,target,dir,camera,w,h,stage)
   if(shotKind===0){
    const tip=st.g.localToWorld(V(0,1.178,.212)),offset=V(2.34*side,1.49,1.71).applyAxisAngle(V(0,1,0),st.g.rotation.y)
    offset.setLength(Math.max(offset.length(),fitDesk(st,tip,offset.clone().normalize(),camera,w,h,stage,true)))
    fly(tip.clone().add(offset),tip,1110,reset)
   }else fly(target.clone().addScaledVector(dir,d),target,filmTarget==null?915:1380,reset)
  }else if(view==='bay'){
   fly(V(15,22,33).multiplyScalar(Math.min(1.49,fit)),V(0,0,0),1250,reset)
  }else{
   const d=18.46*fit
   fly(V(.024,.465,.885).multiplyScalar(d).add(V(0,1.08,.24)),V(0,1.08,.24),910,reset)
  }
 }
 function refreshNavigation(){
  app.classList.toggle('planet',view==='planet')
  cities.hidden=view!=='planet'
  all('[data-place]').forEach(b=>{b.classList.toggle('active',b.dataset.place===view);b.setAttribute('aria-pressed',b.dataset.place===view)})
  const planet=view==='planet'
  c.enablePan=!planet;c.minDistance=planet?1.42:1.13;c.maxDistance=planet?8:Math.max(66,h/w*31)
  c.minPolarAngle=.04;c.maxPolarAngle=planet?Math.PI-.04:1.479
  syncChat();offset();updateGuide()
 }
 function go(viewName,instant=false){
  const prev=view;view=viewName;selected=null;orbitBefore=null;panel.hidden=true;app.classList.remove('open')
  if(view==='planet'&&prev!=='planet'){clockBefore=playing;playing=false;syncPlay()}
  if(prev==='planet'&&view!=='planet'){playing=clockBefore;syncPlay()}
  refreshNavigation()
  if((prev==='planet')!==(view==='planet')){
   cv.animate([{opacity:.35},{opacity:1}],{duration:520,easing:'ease-out'})
   camera.position.set(0,view==='planet'?.6:9,view==='planet'?5.55:13)
   c.target.set(0,0,0);c.update()
  }
  aim(instant)
 }
 function goCity(i,instant=false){
  city=i
  cities.innerHTML='<div class="places">'+places.map((p,j)=>'<button data-city="'+j+'" class="'+(j===i?'active':'')+'">'+p[0]+'</button>').join('')+'</div><p><b>'+places[i][3]+'</b> · '+places[i][4]+'</p><small>示例岗位 · 虚构企业与职位，仅供探索</small>'
  const p=points[i].p.clone().normalize()
  let distance=Math.max(4.12,3.22*h/w,3.16*h/Math.max(260,h-222))
  const pos=p.multiplyScalar(Math.min(7.35,distance))
  const mid=camera.position.clone().normalize().dot(p.clone().normalize())
  fly(pos,V(),900,instant)
  if(transition){transition.round=true;transition.bias=mid<-.66?1:.35}
 }
 function panelOpen(){
  turntable=null
  if(panel.hidden&&view!=='planet')orbitBefore={pos:camera.position.clone(),target:c.target.clone(),view}
  app.classList.add('open');panel.hidden=false;syncChat();offset();detailKey=''
 }
 function close(){
  const didDirect=director
  panel.hidden=true;app.classList.remove('open');selected=null;syncChat();offset()
  if(didDirect){orbitBefore=null;aim()}else if(orbitBefore){view=orbitBefore.view;refreshNavigation();fly(orbitBefore.pos,orbitBefore.target);orbitBefore=null}else aim()
 }
 const closer='<button class="icon" data-cmd="close" aria-label="关闭">'+icon('close')+'</button>'
 function team(){
  panelOpen();selected=null;view='studio';refreshNavigation()
  panel.innerHTML='<div class="hero"><div><h2>协作团队</h2><small>6 位 Agent · 模拟执行</small></div>'+closer+'</div><div class="scroll"></div>'
  fill();aim()
 }
 function select(i){
  if(view==='planet')return
  panelOpen();filmTarget=null;selected=i;page='logs';view='studio';refreshNavigation()
  const a=agents[i]
  panel.innerHTML='<div class="hero">'+chip(i)+'<div><h2>'+a.name+'</h2><small>'+a.role+' Agent</small></div>'+closer+'</div><div class="summary"><div class="status"></div><div class="bars"><div id="bar"></div></div><p>'+a.summary+'</p></div><div class="act">'+cast[i].actions.map((label,n)=>'<button data-act="'+n+'">'+label+'</button>').join('')+'</div>'+'<div class="act submenu"><button data-cmd="orbit">环绕一周</button><button data-cmd="front">回到正面</button><button data-cmd="ref">角色图鉴</button></div><div class="tabs">'+[['logs','执行过程'],['links','协作交接'],['result','阶段成果']].map(([p,l])=>'<button data-tab="'+p+'">'+l+'</button>').join('')+'</div><div class="scroll"></div><div class="foot"><button data-cmd="prev">'+icon('prev',15)+'上一位</button><button data-cmd="team">全部成员</button><button data-cmd="next">下一位'+icon('next',15)+'</button></div>'
  fill();aim()
 }
 function fill(){
  if(panel.hidden)return
  const scroll=panel.querySelector('.scroll')
  if(selected===null){
   const key=state.states.map(s=>s.status+s.logs.length).join('-')
   if(detailKey===key)return;detailKey=key
   scroll.innerHTML=agents.map(({id,name,role})=>'<button data-agent="'+id+'" class="row" data-state="'+state.states[id].status+'">'+chip(id)+'<div><b>'+name+' · '+role+'</b><br><small>'+state.states[id].action+'</small></div><span class="dot"></span></button>').join('')+'<p>本次协作使用虚构的求职资料。选择一位 Agent 查看执行记录。</p>'
   return
  }
  const s=state.states[selected],per=Math.floor(s.progress*100)
  const st=panel.querySelector('.status')
  st.dataset.state=s.status
  const html='<span class="dot"></span>'+statusText[s.status]+' · '+s.action+'<b>'+per+'%</b>'
  if(st.innerHTML!==html)st.innerHTML=html
  $('#bar').style.width=per+'%'
  const key=[selected,page,chat.isAdopted(),s.logs.length,page==='result'?s.logs.at(-1)?.time:0].join('-')
  if(detailKey===key)return
  const was=scroll.scrollTop;detailKey=key
  all('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===page))
  if(page==='result'){
   const correction=chat.isAdopted()&&selected===3?'<div class="output"><h3>你已采用 · 本地草稿</h3><p>24 车仿真中，路口等待时间 P95 从 42 秒降至 27 秒，下降约 35.7%。</p></div>':''
   scroll.innerHTML=correction+'<h3>阶段成果 · '+clock(s.logs.at(-1)?.time||0)+' 更新</h3><div class="output"><p>'+(s.output||'还在等待可交付的内容。')+'</p></div><div class="output"><h3>最新动作</h3><p>'+(s.logs.at(-1)?.detail||'等待任务分派。')+'</p></div><p>演示数据，未读取个人简历或投递岗位。</p>'
  }else{
   let log=s.logs.slice().reverse().filter(l=>page==='logs'||['发送','接收'].includes(l.tool))
   scroll.innerHTML=log.map(l=>{
    const other=agents.find(a=>l.detail.startsWith('交给'+a.name)||l.detail.startsWith('来自'+a.name))
    const action=other?'<button data-agent="'+other.id+'">'+l.tool+' · '+other.name+' ↗</button>':l.tool
    return '<div class="event"><div class="meta"><button data-ts="'+l.time+'" title="定位到这一步">'+clock(l.time)+'</button> '+action+'</div><h3>'+l.title+'</h3><p>'+l.detail+'</p></div>'
   }).join('')||'<p>该时刻暂无记录。播放或拖动时间轴查看后续进展。</p>'
  }
  if(was>16)scroll.scrollTop=was
 }
 function syncPlay(){
  $('#play').innerHTML=icon(playing?'pause':'play',21);$('#play').setAttribute('aria-label',playing?'暂停演示':moving()?'重新播放':'播放演示')
 }
 function toggle(){
  if(view==='planet')return
  if(moving()){chat.restart();setClock(0)}
  playing=!playing;syncPlay()
 }
 function zoom(n){
  if(panel.hidden&&view==='studio')takeOver()
  const dir=camera.position.clone().sub(c.target)
  dir.setLength(T.MathUtils.clamp(dir.length()*n,c.minDistance,c.maxDistance))
  fly(c.target.clone().add(dir),c.target,285)
 }
 function setClock(t){
  if(Math.abs(time-t)>.8)stations.forEach(st=>st.command={n:0,i:0})
  time=t;state=sample(t);chat.tick(t);markTime(t)
  $('#seek').value=t;$('#seek').style.setProperty('--p',t/duration*100+'%')
  const tt=clock(t)+' / 01:30'
  if($('#time').textContent!==tt)$('#time').textContent=tt
  if($('#phase').textContent!==state.phase)$('#phase').textContent=state.phase
  fill()
 }
 function plot(tag,p,visible,depth=0){
  if(visible){
   const projected=p.clone().project(camera),x=(projected.x+1)*w/2,y=(1-projected.y)*h/2
   const width=tag.offsetWidth||(w<=800?52:105)
   visible=projected.z<1&&projected.z>-1&&y>78&&y<h-60&&x>width/2&&x<w-width/2
   if(visible){tag.style.transform='translate('+Math.round(x)+'px,'+Math.round(y-4)+'px) translate(-50%,-100%)';tag.style.zIndex=depth}
  }
  if(tag.hidden===visible)tag.hidden=!visible
 }
 function displayTags(){
  const planet=view==='planet',eye=camera.position.clone().normalize()
  const positions=[]
  const place=(tag,p,ok)=>{
   if(!ok){tag.hidden=true;return}
   const s=p.clone().project(camera),x=(s.x+1)*w/2,y=(1-s.y)*h/2
   const xdist=planet?75:w<=800?52:116
   if(positions.some(([a,b])=>Math.abs(a-x)<xdist&&Math.abs(b-y)<35)){tag.hidden=true;return}
   plot(tag,p,true)
   if(!tag.hidden)positions.push([x,y])
  }
  names.forEach((tag,i)=>{
   tag.classList.toggle('talking',chat.speakers.includes(i))
   const status=state.states[i].status
   if(tag.dataset.state!==status){tag.dataset.state=status;tag.title=agents[i].name+' · '+agents[i].role+' · '+statusText[status]}
   const activeLink=state.links.find(l=>l.from===i)
   const info=activeLink?activeLink.label+' → '+agents[activeLink.to].name:state.states[i].action
   if(tag.dataset.tip!==info)tag.dataset.tip=info
  })
  const labelsVisible=!planet&&filmTarget===null&&showTags&&selected===null&&(view==='studio'||camera.position.distanceTo(c.target)<35)
  if(labelsVisible)labelLayout.draw(w,h,stage,panel.hidden&&view==='studio'?chat.speakers:[])
  else labelLayout.hidden()
  for(let k=0;k<points.length;k++){
   const i=(k+city)%points.length,{p,tag,sphere}=points[i]
   sphere.scale.setScalar(i===city?1.52:1);tag.classList.toggle('selected',i===city)
   place(tag,p,planet&&showTags&&p.dot(eye)>1/camera.position.length()+.035)
  }
 }
 function hit(e){
  if(view==='planet'){
   ray.setFromCamera({x:e.clientX/w*2-1,y:1-e.clientY/h*2},camera)
   let i=points.findIndex(o=>o.p.dot(camera.position)>1&&ray.ray.distanceToPoint(o.p)<.04)
   if(i>=0)goCity(i);return
  }
  ray.setFromCamera({x:e.clientX/w*2-1,y:1-e.clientY/h*2},camera)
  const hit=ray.intersectObjects([...stations.map(s=>s.g),deskEarth],true).find(({object})=>{
   for(let o=object;o;o=o.parent)if(!o.visible||o.userData.passThrough)return false
   return true
  })
  if(!hit)return
  let node=hit.object
  while(node&&node!==deskEarth&&node.userData.id===undefined)node=node.parent
  if(node===deskEarth)go('planet')
  else if(node)select(node.userData.id)
 }
 cv.addEventListener('pointerdown',e=>{drag=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null;transition=null;$('#directions').style.opacity=0})
 cv.addEventListener('pointerup',e=>{if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5)hit(e);drag=null})
 cv.addEventListener('pointercancel',()=>drag=null)
 c.addEventListener('start',()=>{transition=null;turntable=null;if(view==='studio'&&panel.hidden)takeOver()})
 all('[data-place]').forEach(b=>b.onclick=()=>{takeOver();go(b.dataset.place)})
 $('#home').onclick=()=>{takeOver();if(selected!==null||!panel.hidden)go('studio');else aim()}
 $('#plus').onclick=()=>zoom(.73);$('#minus').onclick=()=>zoom(1.37)
 $('#light').onclick=e=>{dark=!dark;night(dark);const b=e.currentTarget;b.innerHTML=icon(dark?'sun':'moon');b.title=dark?'切换日景':'切换夜景';b.setAttribute('aria-label',b.title)}
 $('#tags').onclick=e=>{showTags=!showTags;e.currentTarget.classList.toggle('off',!showTags);e.currentTarget.setAttribute('aria-pressed',showTags)}
 $('#full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.()}
 $('#team').onclick=()=>panel.hidden||selected!==null?team():close()
 $('#play').onclick=toggle
 $('#speed').onclick=()=>{speed=speed===1?2:speed===2?.5:1;$('#speed').textContent=speed+'×'}
 const bar=$('#seek')
 const markTime=addMilestones(bar,duration,clock,(t,actor)=>{
   pause()
   stations.forEach(st=>st.command={n:0,i:0})
   setClock(t)
   if(actor==null){
     chatWanted=true
     go('studio')
     chat.inspect()
   }else{
     select(actor)
     panel.querySelector('.scroll').scrollTop=0
   }
 })
 bar.addEventListener('pointerdown',()=>{scrub=true})
 window.addEventListener('pointerup',()=>scrub=false)
 window.addEventListener('pointercancel',()=>scrub=false)
 bar.oninput=()=>{setClock(+bar.value);if(moving()){playing=false;syncPlay()}}
 cities.onclick=e=>{const b=e.target.closest('[data-city]');if(b)goCity(+b.dataset.city)}
 panel.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const {ts,cmd,agent,tab}=b.dataset
  if(cmd==='ref'){pause();showArt('turns');return}
  if(cmd==='front'){aim();return}
  if(cmd==='orbit'&&selected!==null){
   pause()
   if(transition)aim(true)
   transition=null
   const st=stations[selected],target=st.g.localToWorld(V(0,(!fine()||h<600)?1.258:1.06,.15))
   turntable={start:simClock,target,initial:camera.position.clone(),original:c.target.clone(),rotation:Math.atan2(camera.position.x-target.x,camera.position.z-target.z)}
   return
  }
  if(b.dataset.act!==undefined&&selected!==null){
    pause();aim(false,b.dataset.act==='0'?0:1)
    const st=stations[selected];st.command={n:st.command.n+1,i:+b.dataset.act}
    panel.querySelectorAll('[data-act]').forEach(btn=>btn.classList.toggle('engaged',btn===b))
    setTimeout(()=>b.classList.remove('engaged'),2100)
    return
  }
  if(cmd==='close')close()
  if(cmd==='prev')select((selected+5)%6)
  if(cmd==='next')select((selected+1)%6)
  if(cmd==='team')team()
  if(agent!==undefined)select(+agent)
  if(tab){page=tab;panel.querySelector('.scroll').scrollTop=0;fill()}
  if(ts!==undefined){playing=false;syncPlay();setClock(+ts)}
 }
 window.addEventListener('keydown',e=>{
  if(artbook.open)return
  if(e.key==='Escape'){if(!panel.hidden)close();else if(view!=='studio')go('studio');else if(!chat.root.hidden)showChat(false)}
  if(e.target.matches('input,button')||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='Space'){toggle();e.preventDefault()}
  if(/^[1-6]$/.test(e.key))view==='planet'?goCity(+e.key-1):select(+e.key-1)
  if(e.key==='+'||e.key==='=')zoom(.8)
  if(e.key==='-')zoom(1.25)
 })
 window.addEventListener('resize',()=>{screen();refreshNavigation();aim(true);chat.resize()})
 document.addEventListener('visibilitychange',()=>{previous=0})
 const motion=new T.Vector3()
 function render(ts){
  const dt=previous?Math.min(.38,Math.max(0,(ts-previous)/1000)):0;previous=ts
  if(!scrub&&playing){
   let next=Math.min(duration,time+dt*speed)
   if(time<23&&next>=23&&!chat.isAdopted()&&!chat.root.hidden){next=23;pause()}
   setClock(next)
   if(moving()){playing=false;syncPlay()}
  }
  simClock+=dt
  if(simClock-pointerT>2.05){look.x*=.87;look.y*=.87}
  if(chat.isAdopted()&&!wasAdopted)confirmedAt=simClock
  wasAdopted=chat.isAdopted()
  if(view==='studio'&&panel.hidden&&(framing()!==filmTarget||filmTarget===2&&shotKind!==(time<23?0:1)))aim()
  const showCaption=filmTarget!=null&&view==='studio'&&panel.hidden
  // A second handoff can begin while the featured speaker is finishing a sentence.
  const line=showCaption?chat.lineFor(filmTarget):null
  caption.hidden=!showCaption
  if(showCaption){
    const text=filmTarget===2&&time<25&&chat.isAdopted()?'收到，已确认这组数据。':filmTarget===2&&time<23?'我再对一遍两份报告…':line?.text||state.states[filmTarget].action
    const key=filmTarget+text
    if(caption.dataset.key!==key){caption.dataset.key=key;caption.innerHTML='<b>'+agents[filmTarget].name+'</b><span></span>';caption.lastElementChild.textContent=text}
  }
  if(view!=='planet')scene.fog.density=.0136*Math.min(1,22/camera.position.distanceTo(c.target))
  if(turntable){
   const {start,target,initial,original,rotation}=turntable
   const a=Math.min(1,(simClock-start)/8.4)
   const mix=T.MathUtils.smoothstep(Math.min(a,1-a),0,.142),rad=rotation+a*a*(3-2*a)*2*Math.PI
   // Rise over the adjacent desks and the orrery in the inner half of an orbit.
   const inner=T.MathUtils.smoothstep(-(Math.sin(rad)*target.x+Math.cos(rad)*target.z)/Math.hypot(target.x,target.z),.3,.79)
   const d=fine()?Math.max(4.72-inner*1.38,2.52*h/stage.right):Math.max(7.9,3.4*h/w,3.17*h/Math.max(100,stage.bottom-stage.top))
   c.target.lerpVectors(original,target,mix)
   camera.position.lerpVectors(initial,target.clone().add(V(d*Math.sin(rad),.84+inner*(fine()?2.6:6.25)+.19*Math.sin(a*6.28),d*Math.cos(rad))),mix)
   if(a>=1)turntable=null
  }
  if(transition){
   const a=transition,f=Math.max(0,Math.min(1,(ts-a.at)/a.ms)),q=f*f*(3-2*f)
   c.target.lerpVectors(a.q0,a.q1,q)
   camera.position.lerpVectors(a.p0,a.p1,q)
   camera.position.y+=a.lift*Math.sin(Math.PI*q)
   if(a.round){const len=T.MathUtils.lerp(a.p0.length(),a.p1.length(),q);camera.position.y+=Math.sin(q*Math.PI)*a.bias;camera.position.setLength(len)}
   if(f>=1)transition=null
  }
  c.update()
  if(view!=='planet'){
   motion.copy(c.target);c.target.clamp(V(-11,0,-11),V(11,4,11))
   camera.position.add(c.target.clone().sub(motion))
  }
  motion.copy(camera.position)
  if(!transition&&director&&panel.hidden&&view==='studio'){
    const d=camera.position.distanceTo(c.target)
    const swing=(.0065*Math.sin(simClock*.58)+look.x*.014)*d
    camera.position.x+=swing;camera.position.y+=d*.003*Math.sin(simClock*.87)
    camera.lookAt(c.target)
    camera.updateMatrixWorld()

  }else camera.updateMatrixWorld()
  update(simClock,state,selected,view==='planet',selected===null&&view==='studio',playing&&!scrub,chat.speakers,chat.voice.dataset.id,filmTarget,chat.isAdopted(),c.target,line)
  if(view==='studio'&&(selected??filmTarget)!=null)gates[selected??filmTarget](w,h,stage)
  const distance=camera.position.distanceTo(c.target)
  if(view==='studio'&&distance<9.8)lens(scene,camera,distance)
  else renderer.render(view==='planet'?world:scene,camera)
  displayTags();camera.position.copy(motion)
  requestAnimationFrame(render)
 }
 screen();go('studio',true);setClock(time);syncPlay()
 render(performance.now())
 $('#loading').hidden=true
 setTimeout(()=>$('#directions').style.opacity=0,9200)
}
setup().catch(e=>{console.error(e);$('#loading span').textContent='场景加载失败，请使用支持 WebGL 2 的新版浏览器。'+e.message})
