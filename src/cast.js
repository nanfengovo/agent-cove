// Character order follows the six agents in simulation.js. The two swatches
// on each eye control the dark upper iris and the refracted lower crescent.
export const cast=[
 {key:'codex',accent:0x7ce7cd,eye:[0x168b87,0x86ffe4],ink:0x103a41,tempo:.94,hand:0,turn:.085,tilt:-.042,
  actions:['敲键盘','分派任务','点头批准'],card:'任务分派',icon:'network'},
 {key:'gemini',accent:0xd6acff,eye:[0x31858d,0xadf9f4],ink:0x7e4254,tempo:1.18,hand:1,turn:-.11,tilt:.11,
  actions:['敲键盘','分析岗位','欣然回应'],card:'岗位匹配',icon:'stars'},
 {key:'deepseek',accent:0x59ceff,eye:[0xbe6322,0xffdd68],ink:0x556386,tempo:1,hand:0,turn:.125,tilt:.068,
  actions:['敲键盘','讲解数据','点头确认'],card:'仿真对照',icon:'chart'},
 {key:'claude',accent:0xffb786,eye:[0xbb416f,0xffb1bb],ink:0x45214b,tempo:.88,hand:1,turn:-.09,tilt:-.07,
  actions:['敲键盘','讲解改写','轻声确认'],card:'项目改写',icon:'paper'},
 {key:'kimi',accent:0xf7bccf,eye:[0x48894c,0xbdf69a],ink:0x623541,tempo:1.08,hand:0,turn:.088,tilt:.13,
  actions:['敲键盘','模拟追问','微笑鼓励'],card:'面试训练',icon:'voice'},
 {key:'qwen',accent:0xabbaff,eye:[0x905ac9,0xe9bdf9],ink:0x4a203b,tempo:.97,hand:1,turn:-.1,tilt:-.094,
  actions:['敲键盘','交叉质询','复核通过'],card:'交叉复核',icon:'check'}
]
export function partKey(id,kind){return id===2?kind:cast[id].key+'-'+kind}
