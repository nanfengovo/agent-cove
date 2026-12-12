import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

// GitHub Pages serves model files without on-the-fly compression.
// The original GLBs are retained for older browsers and Blender users.
let finished=0
export async function loadModel(key){
 const file='./models/'+key+'.glb'
 const loader=new GLTFLoader()
 let gltf
 if(import.meta.env.PROD && window.DecompressionStream){
   try{
     const response=await fetch(file+'.gz')
     if(!response.ok)throw Error(response.statusText)
     const bytes=await response.arrayBuffer()
     // A host may already have decoded the response.
     const data=new Uint8Array(bytes)[0]===31
       ? await new Response(new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
       : bytes
     gltf=await loader.parseAsync(data,'./models/')
   }catch{ /* A missing or unsupported compressed variant falls back to GLB. */ }
 }
 if(!gltf)gltf=await loader.loadAsync(file)
 const meter=document.querySelector('#loading progress')
 if(meter){
   meter.value=++finished
   document.querySelector('#loading span').textContent='正在点亮天文台 · 模型 '+finished+' / '+meter.max
 }
 return gltf.scene
}
