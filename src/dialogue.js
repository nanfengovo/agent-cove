import {agents} from './simulation.js'
import {events,transcript,cardEvents,interactionEvents} from './traces.js'
import {evidenceMessages,mountEvidence} from './evidence.js'
import {portrait} from './avatars.js'
import './dialogue.css'

const clock=t=>new Date(Math.floor(t)*1000).toISOString().slice(14,19)
const say=i=>i==='user'?'你':agents[i].name
const surface=cardEvents(evidenceMessages)
const selector=s=>document.querySelector(s)
const photo=i=>'<img alt="" src="'+portrait(i)+'">'
const face=i=>'<button class="avatar" data-agent="'+i+'" aria-label="查看 '+say(i)+' 工位">'+photo(i)+'</button>'
const bubble=msg=>'<article class="message" data-from="'+msg.from+'">'+face(msg.from)+'<div class="words"><div><b>'+say(msg.from)+'</b><span> → '+say(msg.to)+'</span><button data-time="'+msg.time+'" aria-label="定位 '+clock(msg.time)+'">'+clock(msg.time)+'</button></div><p>'+msg.text+'</p></div></article>'
export function startDialogue({onClose,onSelect,onSeek,onPause}){
 const root=selector('#dialogue')
 root.innerHTML='<div class="d-head"><strong>协作对话</strong><small>6 位 Agent · 模拟</small><button id="d-close" aria-label="收起对话">×</button></div><div class="d-tabs"><button data-mode="chat">对话</button><button data-mode="events">AG-UI 事件</button><button data-mode="surface">A2UI 卡片</button></div><div class="d-scroll"></div><div class="d-footer"><button data-time="15">回看疑问</button><button data-time="23">核对证据</button><button id="d-credit">角色署名</button></div>'
 const scroll=root.querySelector('.d-scroll')
 const shade=()=>{
  const scrolled=scroll.scrollTop>2
  scroll.classList.toggle('scrolled',scrolled)
  if(!scrolled)return
  // If only a short fragment of the previous message remains, blend it
  // out entirely at the live edge. Manual reading retains the soft lip.
  let lip=4
  if(scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<2){
   const edge=scroll.getBoundingClientRect().top
   for(const row of scroll.querySelectorAll('.message')){
    const box=row.getBoundingClientRect()
    if(box.top>=edge)break
    if(box.bottom>edge&&box.bottom-edge<54)lip=box.bottom-edge
   }
  }
  scroll.style.setProperty('--lip',lip+'px')
 }
 scroll.addEventListener('scroll',shade,{passive:true})
 new ResizeObserver(shade).observe(scroll)
 let local=[],acceptedAt=null,mode='chat',rows=[],second=-1,now=0,dispose=null,past=[],viewKey=''
 const accepted=()=>acceptedAt!==null&&now>=acceptedAt
 const voice=document.createElement('button')
 voice.className='voice';voice.hidden=true
 selector('#markers').append(voice)
 voice.onclick=()=>{if(rows.length)onSelect(rows.at(-1).from)}
 function render(force=false){
  if(root.hidden)return
  const first=scroll.children.length===0
  const isBottom=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<60
  const key=[mode,rows.length,now>=23,accepted(),past.length,mode==='events'?Math.floor(now):'',now===90].join('/')
  if(!force&&key===viewKey)return
  viewKey=key
  const prev=scroll.scrollTop
  if(dispose){dispose();dispose=null}
  root.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode))
  if(mode==='credit'){
   scroll.innerHTML='<div class="credit"><h3>角色与素材</h3><p>以下名称对应本地角色。当前回放未调用这些模型。</p>'+agents.map((a,i)=>'<div>'+face(i)+'<b>'+a.name+'</b><span>'+a.role+'</span></div>').join('')+'<p>公开版角色和天文台由 Blender 脚本建模，头像来自模型渲染。海岸线数据来自 Natural Earth。</p><p><a style="color:#8bf4dc" target="_blank" rel="noopener noreferrer" href="https://github.com/nanfengovo/agent-cove">GitHub · Agent Cove ↗</a></p></div>'
   scroll.scrollTop=0;return
  }
  if(mode==='events'){
   const visible=[...events,...surface,...local].filter(e=>e.timestamp<=now*1000).sort((a,b)=>a.timestamp-b.timestamp||Number(a.type==='RUN_FINISHED')-Number(b.type==='RUN_FINISHED')).reverse()
   scroll.innerHTML=visible.map(e=>{
    const meta=e.rawEvent
    const action=meta?say(meta.from)+(meta.to!==null?' → '+say(meta.to):'')+' · '+meta.label:'演示会话'
    return '<details class="trace"><summary><small>'+clock(e.timestamp/1000)+' · '+action+'</small><b>'+e.type+'</b></summary><pre></pre></details>'
   }).join('')
   scroll.querySelectorAll('pre').forEach((pre,i)=>{pre.textContent=JSON.stringify(visible[i],null,2)})
   scroll.scrollTop=0;return
  }
  const card='<div class="inset" id="evidence24"></div>'
  const receipt=accepted()?'<article class="receipt"><b>你</b>　采用更正，更新模拟草稿。</article>':''
  if(mode==='chat'){
   scroll.innerHTML='<div class="d-topic">AGV 调度工程师 · 求职准备</div>'+rows.map(m=>(m.to==='user'?receipt:'')+bubble(m)+(m.time===23&&m.from===2?card:'')).join('')+(now===90?'<div class="d-topic">协作完成 · 已生成模拟交付材料</div>':'')
   if(!rows.length)scroll.insertAdjacentHTML('beforeend','<div class="d-topic">Codex 正在分派任务…</div>')
  }else{
   scroll.innerHTML=now<23?'<div class="credit"><p>00:23 出现第一张证据卡。</p><button data-time="23">跳到证据核对 →</button></div>':card+receipt+'<div class="credit"><p>A2UI 1.0 · 本地动作记录</p><div id="actions"></div></div>'
   if(now>=23){
    const logs=root.querySelector('#actions')
    const stack=[...past.filter(e=>e.time<=now).map(x=>x.msg).reverse(),...surface.map(e=>e.value)]
    for(const ev of stack){
     const item=document.createElement('details');item.className='trace'
     const sum=document.createElement('summary');sum.textContent=ev.action?'action · '+ev.action.name:Object.keys(ev).find(k=>k!=='version')
     const raw=document.createElement('pre');raw.textContent=JSON.stringify(ev,null,2)
     item.append(sum,raw);logs.append(item)
    }
   }
  }
  const slot=selector('#evidence24')
  if(slot){
   dispose=mountEvidence(slot,{
    accepted:accepted(),messages:surface.map(e=>e.value),
    onEvent(msg){
     // An edit after a rewind branches the local timeline at the current second.
     if(msg.action.name==='acceptCorrection')past=past.filter(e=>e.time<=now)
     past.push({time:Math.floor(now),msg})
     local=interactionEvents(past)
     if(msg.action.name==='toggleEvidence'){
      onPause()
      requestAnimationFrame(()=>{if(!slot.isConnected)return;slot.scrollIntoView({block:'nearest'});if(mode==='surface'){
       const item=document.createElement('details');item.className='trace';item.innerHTML='<summary>action · toggleEvidence</summary><pre></pre>'
       item.querySelector('pre').textContent=JSON.stringify(msg,null,2);selector('#actions').prepend(item)
      }})
     }
    },
    onAccept(){
     acceptedAt=Math.floor(now);onPause();queueMicrotask(()=>{mode='chat';tick(now,true)})
    }
   })
  }
  if(mode==='chat')scroll.scrollTop=force||first||isBottom?scroll.scrollHeight:prev
  else scroll.scrollTop=0
  shade()
 }
 function setTab(m){mode=m;render(true)}
 root.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.id==='d-close'){onClose();return}
  if(b.id==='d-credit'){onPause();setTab('credit')}
  if(b.dataset.agent!==undefined)onSelect(Number(b.dataset.agent))
  if(b.dataset.mode){if(b.dataset.mode!=='chat')onPause();setTab(b.dataset.mode)}
  if(b.dataset.time!==undefined){onSeek(Number(b.dataset.time));setTab('chat')}
 }
 const speakers=[]
 function tick(t,force=false){
  now=t
  if(second===Math.floor(t)&&!force)return
  second=Math.floor(t);rows=transcript(t,local)
  const m=rows.at(-1)
  speakers.splice(0)
  if(m&&now-m.time<6.5){
   speakers.push(...rows.filter(r=>r.time===m.time).map(r=>r.from))
   if(voice.dataset.id!==m.id){
    voice.dataset.id=m.id
    voice.innerHTML='<b>'+say(m.from)+'</b><span>'+m.text+'</span>'
   }
  }
  render(force)
 }
 return {tick,root,speakers,voice,
  lineFor(id){return rows.findLast(m=>m.from===id&&now-m.time<4.4)},
  resize(){if(!root.hidden&&mode==='chat')scroll.scrollTop=scroll.scrollHeight},
  restart(){acceptedAt=null;past=[];local=[];viewKey='';mode='chat'},
  isAdopted:accepted,
  show(){root.hidden=false;tick(now,true)},
  hide(){root.hidden=true},
  inspect(){mode='chat';render(true)}
 }
}
