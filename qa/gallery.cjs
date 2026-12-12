const {chromium}=require('playwright-core'),fs=require('node:fs')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1200,height:800}})
 p.on('pageerror',e=>console.error('ERROR',e.message))
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,380))})
 await p.goto('http://127.0.0.1:5199/qa/gallery.html')
 await p.waitForFunction(()=>!!window.renderSheet,null,{timeout:45000})
 async function save(i,k,file){
   const img=await p.evaluate(pair=>window.renderSheet(...pair),[i,k])
   fs.writeFileSync(file,Buffer.from(img,'base64'))
   console.log(file)
 }
 fs.mkdirSync('public/gallery',{recursive:true})
 await save(0,'all','public/gallery/Ensemble.jpg')
 for(const [i,name] of ['codex','gemini','deepseek','claude','kimi','qwen'].entries()){
   await save(i,'turns','public/gallery/'+name+'-turns.jpg')
   await save(i,'face','public/gallery/'+name+'-face.jpg')
   await save(i,'hero','public/gallery/'+name+'-hero.jpg')
 }
}finally{await b.close()}
})()
