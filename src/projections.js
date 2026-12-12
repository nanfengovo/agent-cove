import * as T from 'three'
import {cast} from './cast.js'
import {agents,routes} from './simulation.js'

const assignments=agents.slice(1).map(({id})=>Math.min(...routes.filter(r=>r.to===id).map(r=>r.end)))
function panelInk(ctx,id,state,accepted,seconds,accent){
 const {action,logs,progress}=state
 const entry=logs.at(-1)
 const color='#'+new T.Color(accent).getHexString()
 const font=(s,n,x,y,w,c='#edf8ff',weight=600)=>{
  ctx.font=weight+' '+n+'px "PingFang SC",sans-serif'
  ctx.fillStyle=c;ctx.fillText(s,x,y,w)
 }
 const line=(x,y,u,v,thickness,stroke)=>{
  ctx.beginPath();ctx.lineWidth=thickness;ctx.strokeStyle=stroke
  ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
 }
 const mark=(x,y,size,fill)=>{
  ctx.beginPath();ctx.moveTo(x-size,y);ctx.lineTo(x,y-size);ctx.lineTo(x+size,y);ctx.lineTo(x,y+size)
  ctx.fillStyle=fill;ctx.fill()
 }
 const round=(x,y,w,h,r,c)=>{
  ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
 }
 ctx.clearRect(0,0,640,340)
 const gradient=ctx.createLinearGradient(10,0,540,360)
 gradient.addColorStop(0,'#173865ff');gradient.addColorStop(1,'#081831ff')
 round(6,6,628,328,28,gradient);ctx.strokeStyle=color;ctx.lineWidth=3.5;ctx.stroke()
 ctx.lineCap='round'
 line(39,86,601,86,2,color+'70')
 mark(49,51,9,color)
 font(cast[id].card,32,74,63,330,color)
 font(agents[id].name,29,594-ctxMeasure(agents[id].name),62,187,'#fff2cb')
 function ctxMeasure(str){ctx.font='600 29px "PingFang SC",sans-serif';return Math.min(187,ctx.measureText(str).width)}
 font(action,43,43,153,548)
 const route=entry?.tool==='发送'||entry?.tool==='接收'
 const sub=id===0?'团队任务签收进度':route?entry.detail.split('。')[1]:state.output?.split('·').at(-1).trim()||agents[id].summary
 const detail=sub.length>18?sub.slice(0,17)+'…':sub
 font(detail,29,44,203,548,'#d2e6f6',500)
 switch(id){
 case 0:{
  const count=assignments.filter(time=>time<=seconds).length
  for(let k=0;k<5;k++){
    const x=61+k*105,c=k<count?color:'#718ba6'
    if(k)line(x-93,268,x-14,268,4,c)
    mark(x,268,14,c)
   }
  font(count+' / 5',31,518,278,87,color);break
 }
 case 1:{
  const labels=['C#','多车调度','冲突处理']
  labels.forEach((label,i)=>{
   const x=[42,174,391][i],width=[116,200,203][i]
   round(x,237,width,61,15,color+'22');ctx.textAlign='center'
   font(label,29,x+width*.5,278,width-18,color);ctx.textAlign='left'
  })
  break
 }
 case 3:{
  for(let i=0;i<3;i++){
   const y=241+i*25
   line(48,y,440,y,9,'#263e5c')
   line(48,y,48+[.9,.61,.75][i]*(150+240*progress),y,9,i===1?color:'#95bedc')
  }
  font(seconds>=67?'已定稿':accepted?'已更正':'草稿',31,489,277,111,color);break
 }
 case 4:{
  for(let i=0;i<40;i++){
   const x=51+13.6*i,h=3+22*Math.abs(Math.sin(i*.45)*(1+.5*Math.cos(i*.8)))
   line(x,268-h,x,268+h,6,i<6+34*progress?color:'#54769a')
  }break
 }
 case 5:{
  const done=seconds>=75
  round(43,237,551,63,14,color+'22')
  font(done?'已核对  ·  24 车仿真条件':seconds>=58?'核对实验条件与任务序列':accepted?'已采纳数值更正':seconds>=15?'核对口径  ·  等待时间 P95':'核对职责与依据',30,63,279,450,color)
  if(done){line(529,267,540,279,6,color);line(540,279,566,251,6,color)}
  else font('?',39,540,280,39,'#ffeaa1')
  break
 }
 }
}

export function projection(root,id){
 const canvas=document.createElement('canvas');canvas.width=960;canvas.height=510
 const ctx=canvas.getContext('2d');ctx.scale(1.5,1.5)
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const material=new T.MeshBasicMaterial({map:texture,transparent:true,side:T.DoubleSide,depthWrite:true,alphaTest:.04,toneMapped:false})
 const holo=new T.Mesh(new T.PlaneGeometry(.72,.382),material)
 const side=cast[id].hand?1:-1
 holo.name=id===2?'P95':'Brief'
 holo.position.set(side*.71,1.527,.36);holo.rotation.y=-side*.25;root.add(holo)
 let prev
 return {screen:holo,update(t,open,cue){
   holo.visible=open
   if(!open)return
   material.opacity=1
   holo.position.y=1.527+.012*Math.sin(t*2.35+id)
   const stamp=[cue.state.logs.length,cue.accepted,Math.floor(cue.state.progress*100),Math.floor(cue.seconds)].join('-')
   if(prev===stamp)return
   prev=stamp
   if(id===2)drawReports(ctx,cue.accepted)
   else panelInk(ctx,id,cue.state,cue.accepted,cue.seconds,cast[id].accent)
   texture.needsUpdate=true
 }}
}
function drawReports(ctx,done){
   ctx.clearRect(0,0,640,340)
   const gradient=ctx.createLinearGradient(0,0,640,340)
   gradient.addColorStop(0,'#0f3974e6');gradient.addColorStop(1,'#0a2a55cd')
   ctx.fillStyle=gradient;ctx.strokeStyle='#83e8ff';ctx.lineWidth=4
   ctx.beginPath();ctx.roundRect(7,7,626,326,32);ctx.fill();ctx.stroke()
   ctx.fillStyle='#91eeff';ctx.font='bold 28px sans-serif';ctx.fillText('P95    /    24  AGV',38,63)
   ctx.fillStyle='#fff6dd';ctx.font='bold 29px sans-serif';ctx.fillText(done?'已确认':'仿真对照',463,63)
   ctx.font='bold 70px sans-serif';ctx.fillStyle='#e8fcff';ctx.fillText('42s  →  27s',35,156,377)
   ctx.fillStyle='#64f7d521'
   ctx.beginPath();ctx.roundRect(444,99,155,62,16);ctx.fill()
   ctx.fillStyle='#8effde';ctx.font='bold 34px sans-serif';ctx.fillText('−35.7%',460,142,122)
   // Two measurements, on the same scale. The report does not contain
   // an intermediate time series.
   for(const [label,value,color,y] of [['原方案',42,'#74c4ff',216],['新方案',27,'#78ffdc',273]]){
    ctx.fillStyle='#d5f2ff';ctx.font='600 27px sans-serif';ctx.fillText(label,38,y+10)
    for(const [width,fill] of [[450,'#65c4ed38'],[450*value/42,color]]){
     ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(149,y-10,width,20,8);ctx.fill()
    }
   }
}
