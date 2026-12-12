import {Vector3,MathUtils} from 'three'
const clamp=MathUtils.clamp
const rect=(x,y,w,h)=>({left:x,top:y,right:x+w,bottom:y+h})
function overlap(a,b){
 return a.left<b.right+4&&a.right>b.left-4&&a.top<b.bottom+4&&a.bottom>b.top-4
}

// Reserve the animated head silhouette before placing any labels.
export function makeLabels(camera,stations,names,voice,globe){
 const pieces=[...document.querySelectorAll('header>* ,#castbar,#camera,#transport,#conversation')]
 const hidden=()=>{for(const n of names)n.hidden=true;voice.hidden=true}
 const dimensions=new Map()
 function measure(node,key){
  const old=dimensions.get(node)
  if(old?.key===key)return old
  node.hidden=false
  node.classList.remove('compact')
  const d={key,w:node.offsetWidth,h:node.offsetHeight}
  dimensions.set(node,d)
  return d
 }
 const active=n=>n.matches(':hover,:focus-visible')
 function draw(w,h,stage,speaking){
  const hud=pieces.map(n=>n.getBoundingClientRect()).filter(b=>b.width)
  const blocked=[...hud]
  const proj=v=>{
   const depth=-v.applyMatrix4(camera.matrixWorldInverse).z
   v.applyMatrix4(camera.projectionMatrix)
   return {x:(1+v.x)*w/2,y:(1-v.y)*h/2,d:depth}
  }
  const focal=h*camera.projectionMatrix.elements[5]/2
  const earth=proj(globe.position.clone()),radius=focal*1.09/earth.d
  if(earth.d>0)blocked.push(rect(earth.x-radius,earth.y-radius,2*radius,2*radius))
  const items=stations.map(({operator:op,p,opacity},id)=>{
   const node=names[id]
   const face=proj(p.clone())
   const feet=proj(op.group.getWorldPosition(new Vector3()))
   const unit=focal/Math.max(.1,face.d)
   const r=Math.max(9,unit*Math.max(.56,(op.height-op.faceY)*1.31))
   const {x,y,d}=face
   const peak=y-r-9
   if(d>.1&&opacity.value>.08){
     blocked.push(rect(x-r,y-r,r*2,2*r))
     const body=unit*.61
     blocked.push(rect(Math.min(x,feet.x)-body,y+r*.64,Math.abs(x-feet.x)+2*body,Math.max(0,feet.y-y-.64*r)))
   }
   return {id,node,x,y,d,r,peak,priority:active(node)?3:speaking.includes(id)?2:0,opacity:opacity.value}
  })
  const fit=(b,mask=blocked)=>b.top>9&&b.bottom<stage.bottom-6&&b.left>=8&&b.right<=stage.right-6&&!mask.some(a=>overlap(a,b))
  function put(node,b){
   node.hidden=false
   node.style.transform='translate('+Math.round(b.left)+'px,'+Math.round(b.top)+'px)'
   blocked.push(b)
  }
  const key=w+'-'+h
  const lead=items[speaking.at(-1)]
  let merged=false
  if(lead&&lead.d>.5&&lead.x>0&&lead.x<stage.right&&lead.y<stage.bottom&&lead.opacity>.7){
   const {w:bw,h:bh}=measure(voice,key+voice.dataset.id)
   for(const shift of [.5,.72,.28,.91,.09]){
    const left=clamp(lead.x-bw*shift,9,stage.right-bw-8)
    const candidate=rect(left,lead.peak-bh,bw,bh)
    if(!fit(candidate))continue
    put(voice,candidate)
    voice.dataset.edge='bottom'
    voice.style.setProperty('--tip',clamp(lead.x-left,16,bw-16)+'px')
    merged=true
    break
   }
   // When the space overhead is occupied (the globe, nav or another
   // actor), point the tail sideways towards the speaker's temple.
   if(!merged){
    const sign=lead.x<stage.right*.5?1:-1
    outer: for(const side of [sign,-sign]){
     const gap=lead.r+17
     const left=side===1?lead.x+gap:lead.x-gap-bw
     for(const bias of [.73,.94,.48,.22]){
      const top=clamp(lead.y-bh*bias,10,stage.bottom-bh-8)
      const candidate=rect(left,top,bw,bh)
      if(!fit(candidate))continue
      voice.dataset.edge=side===1?'left':'right'
      voice.style.setProperty('--tip',clamp(lead.y-top,16,bh-16)+'px')
      put(voice,candidate)
      merged=true
      break outer
     }
    }
   }
   // Above a crowded row, use a free subtitle slot rather than point a
   // tail at an unrelated character. The speaker's name stays in the card.
   if(!merged){
    let free,best=Infinity
    for(const top of [88,142,stage.bottom-bh-118]){
     for(const left of [16,stage.right-bw-16,(stage.right-bw)*.5]){
      const candidate=rect(left,top,bw,bh)
      const distance=Math.hypot(left+bw/2-lead.x,top+bh/2-lead.y)
      if(distance<best&&fit(candidate)){best=distance;free=candidate}
     }
    }
    if(free){voice.dataset.edge='free';put(voice,free);merged=true}
   }
  }
  voice.hidden=!merged
  const average=items.reduce((a,b)=>a+b.d,0)/items.length
  for(const item of items.sort((a,b)=>b.priority-a.priority||a.d-b.d)){
   const {node,x,y,d,peak,r,priority,opacity}=item
   if(item===lead&&merged||d<=.8||x<0||x>stage.right||y<12||y>stage.bottom||opacity<.6){
    node.hidden=true
    continue
   }
   const size=measure(node,key)
   const full=rect(x-size.w/2,peak-size.h,size.w,size.h)
   const back=!priority&&d>average+1.38
   const preferFull=!back&&fit(full)
   if(preferFull){
    node.classList.remove('compact')
    put(node,full)
    continue
   }
   let placed=false
   // A marker is only expanded if its new bounds remain clear. Keep its
   // centre within the expanded hitbox to prevent hover oscillation.
   for(const [cx,cy] of [[x,peak-12],[x+r+18,peak],[x-r-18,peak],[x+r+18,y],[x-r-18,y]]){
    const dot=rect(cx-11,cy-11,22,22)
    if(!fit(dot))continue
    const expanded=priority===3&&[.5,.2,.8].map(shift=>
     rect(clamp(cx-size.w*shift,9,stage.right-size.w-8),cy-size.h/2,size.w,size.h)
    ).find(b=>fit(b))
    node.classList.toggle('compact',!expanded)
    put(node,expanded||dot)
    placed=true
    break
   }
   if(!placed)node.hidden=true
  }
 }
 return {draw,hidden}
}
