const beats=[
 [15,'通义千问 · 指标疑问'],
 [23,'A2UI · 核对证据'],
 [36,'DeepSeek · 发送核实记录',2],
 [46,'Claude · 改写量化结果',3],
 [64,'通义千问 · 发送提纲确认',5],
 [86,'Codex · 汇总求职材料',0]
]

export function addMilestones(input,duration,clock,jump){
 const rail=document.createElement('div')
 rail.className='rail'
 input.replaceWith(rail)
 rail.append(input)
 const marks=document.createElement('div')
 marks.className='marks'
 rail.append(marks)
 const buttons=beats.map(([second,title,actor])=>{
  const mark=document.createElement('button')
  mark.dataset.mark=second
  mark.setAttribute('aria-label',clock(second)+' '+title)
  mark.style.left=100*second/duration+'%'
  marks.append(mark)
  let start=null,drag=false
  mark.onpointerdown=e=>{
   if(e.button!==0)return
   start=e.clientX;drag=false
   mark.setPointerCapture(e.pointerId)
  }
  mark.onpointermove=e=>{
   if(start==null||(!drag&&Math.abs(start-e.clientX)<4))return
   if(!drag)input.dispatchEvent(new Event('pointerdown'))
   drag=true
   const box=marks.getBoundingClientRect()
   input.value=duration*(e.clientX-box.left)/box.width
   input.dispatchEvent(new Event('input'))
  }
  mark.onpointerup=mark.onpointercancel=()=>{start=null}
  mark.onclick=e=>{
   if(e.detail===0||!drag)jump(second,actor)
   drag=false
  }
  return mark
 })
 let current=null
 return t=>{
  const next=beats.findIndex(([s])=>Math.abs(t-s)<.5)
  if(next===current)return
  buttons[current]?.removeAttribute('aria-current')
  buttons[next]?.setAttribute('aria-current','step')
  current=next
 }
}
