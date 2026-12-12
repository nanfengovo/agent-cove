import * as T from 'three'

const V=(...x)=>new T.Vector3(...x)
const up=V(0,1,0)

// A tilted, rounded contour follows the copper band of the actual tabletop.
// Both the route endpoints and the edge illumination use desk-local space.
const edgeY=.757, rx=1.035, rz=.414, zMid=.96, corner=.061
function perimeter(){
  const path=[]
  for(let i=0;i<4;i++){
    const x=(i===0||i===3?1:-1)*(rx-corner)
    const z=zMid+(i<2?1:-1)*(rz-corner)
    for(let j=0;j<=6;j++){
      const a=(i+j/6)*Math.PI*.5
      path.push(V(x+corner*Math.cos(a),edgeY,z+corner*Math.sin(a)))
    }
  }
  return path
}

// Pick one of the side ports at either end. Score a few cubic arches against
// the real station positions, including the taller avatars and the astrolabe.
function itinerary(a,b,centres) {
  const cross=V().subVectors(b.centre,a.centre)
  cross.y=0
  const length=cross.length(),normal=V().crossVectors(up,cross).normalize()
  const candidate=V(), globe=V(0,1.85,0)
  let best,lowest=Infinity
  for (const start of a.ports) for(const end of b.ports){
    const delta=V().subVectors(end,start)
    const span=delta.length()
    if(span<1.1)continue
    // A crossing on the near side of the globe needs extra altitude in
    // the elevated overview as well as physical clearance in world space.
    const midpoint=start.clone().lerp(end,.5)
    const crosses=Math.hypot(midpoint.x,midpoint.z)<2.72
    const peak=Math.max(2.32,1.66+length*.25,
      crosses?4.03+.52*Math.max(-.8,midpoint.z):0)
    for(const bend of [.46,-.46,1.42,-1.42]){
      const p=start.clone().addScaledVector(delta,.16).addScaledVector(normal,bend)
      const q=end.clone().addScaledVector(delta,-.16).addScaledVector(normal,bend)
      p.y=q.y=(peak-(start.y+end.y)*.125)/.75
      const curve=new T.CubicBezierCurve3(start,p,q,end)
      let score=span+Math.abs(bend)*.36
      if(crosses)score+=.7*bend*normal.z
      for(let i=1;i<28;i++){
        curve.getPoint(i/28,candidate)
        const radial=Math.hypot(candidate.x,candidate.z)
        const margin=candidate.distanceTo(globe)-1.63
        if(margin<0)score-=120*margin
        if(radial<1.5 && candidate.y<3.23)score+=90*(3.23-candidate.y)
        for(const station of centres){
          const separation=Math.hypot(candidate.x-station.x,candidate.z-station.z)
          if(candidate.y<station.y+.72 && separation<1.01)score+=45*(1.01-separation)
        }
        if(score>=lowest)break
      }
      if(score<lowest){best=curve;lowest=score}
    }
  }
  return best
}

// A camera-facing strip keeps one antialiased filament and a soft coloured
// falloff in the same draw, including when the camera is almost edge-on.
function strip(points,closed) {
  const positions=[],tangents=[],uv=[],indices=[],n=points.length
  let length=0
  for(let i=0;i<(closed?n+1:n);i++){
    const a=points[i%n],prev=points[(i+n-1)%n],next=points[(i+1)%n]
    if(i) length+=a.distanceTo(prev)
    const tangent=V().subVectors(!closed&&i===n-1?a:next,!closed&&!i?a:prev).normalize()
    for(const sign of [-1,1]){
      positions.push(a.x,a.y,a.z)
      tangents.push(tangent.x,tangent.y,tangent.z)
      uv.push(length,sign)
    }
    const j=i*2
    if(j)indices.push(j-2,j-1,j,j,j-1,j+1)
  }
  for(let i=0;i<uv.length;i+=2)uv[i]/=length
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('along',new T.Float32BufferAttribute(tangents,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  return geo
}

const shaderHeader=`
  uniform float clock,night,level,progress,pulse,span;
  varying vec2 coords;
  varying float clearance;
`
// Physical separation avoids collisions in 3D. The second test limits glare
// if the orbit camera projects an otherwise valid arc onto a face.
const vertex=shaderHeader+`
  uniform vec3 faces[6];
  #ifndef STAR
    attribute vec3 along;
  #endif
  void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    clearance=1.;
    coords=uv;
    #ifdef STAR
      coords=uv*2.-1.;
      view=modelViewMatrix[3];
    #endif
    #ifndef EDGE
      vec3 line=normalize(view.xyz);
      for(int i=0;i<6;i++){
        vec3 face=(viewMatrix*vec4(faces[i],1.)).xyz;
        float dist=length(face-line*dot(face,line));
        if(face.z<view.z+.32)clearance=min(clearance,smoothstep(.36,.72,dist));
      }
    #endif
    #ifdef STAR
      view.xy+=coords*.42;
    #else
      vec3 tangent=mat3(modelViewMatrix)*along;
      vec3 lateral=cross(view.xyz,tangent);
      float spread=clamp(-view.z*.05,.5,1.55);
      #ifdef EDGE
        float radius=.10*spread;
      #else
        float radius=.165*spread;
      #endif
      view.xyz+=lateral*inversesqrt(max(1.e-10,dot(lateral,lateral)))*uv.y*radius;
    #endif
    gl_Position=projectionMatrix*view;
  }
`

const fragment=shaderHeader+`
  void main(){
    float x=coords.x, d=abs(coords.y);
    vec3 mint=mix(vec3(.0,.53,.43),vec3(.018,.93,.74),night);
    vec3 white=mix(vec3(.68,1.,.94),vec3(.97,1.,1.),night);
    float alpha;
    vec3 colour;
    #ifdef EDGE
      float core=1.-smoothstep(.105,.34,d);
      float aura=exp(-5.5*d*d);
      colour=mix(mint,white,.42*core);
      alpha=(.75*core+.52*aura)*(.68+.32*pulse);
    #elif defined(STAR)
      float r=length(coords);
      float core=1.-smoothstep(.093,.186,r);
      float aura=.93*exp(-14.*r*r)+.25*exp(-4.8*r*r);
      float rays=exp(-min(abs(coords.x),abs(coords.y))*68.)*max(0.,1.-r*1.65);
      colour=mix(mint,white,min(1.,core+.59*rays));
      alpha=core+aura+.82*rays;
    #else
      float behind=progress-x;
      float wake=pow(max(0.,1.-abs(behind)/.27),1.46)*smoothstep(-.009,.001,behind);
      // Only this fine travelling wave uses ambient time. At a paused
      // handoff the data packet stays in place while its signal still flows.
      float wave=fract(clock*.385-x);
      float sweep=exp(-wave*15.)*smoothstep(.0,.018,wave);
      float ridge=min(wave,1.-wave)*span;
      float beacon=exp(-ridge*ridge*410.-d*d*14.);
      float spark=exp(-abs(behind-.037)*335.)+.55*exp(-abs(behind-.067)*285.);
      float power=wake+.66*sweep;
      float aa=max(fwidth(coords.y)*.55,.033);
      float width=.086+.18*power+.12*spark;
      float core=1.-smoothstep(max(.0,width-aa),width+aa,d);
      float glow=exp(-d*d*(15.-8.*min(1.,power)));
      float glint=clamp(core*(.36+.58*power+.52*spark)+beacon,0.,1.);
      colour=mix(mint,white,glint);
      alpha=core*(.81+.3*power)+glow*(.28+.46*power)+beacon;
    #endif
    gl_FragColor=vec4(colour,min(1.,alpha)*level*clearance);
    #include <colorspace_fragment>
  }
`

function visual(parent,name,geometry,uniforms,defines={}){
  const material=new T.ShaderMaterial({
    uniforms,defines,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,
  })
  const o=new T.Mesh(geometry,material)
  o.name=name
  o.raycast=()=>{}
  // The illustrated characters write depth in their transparent pass.
  // Draw afterwards so a foreground signal remains visible, except at faces.
  o.renderOrder=defines.STAR?112:111
  parent.add(o)
  return o
}

export function makeRelay(scene,stations) {
  const layer=new T.Group()
  layer.name='星信 · 协作'
  scene.add(layer)
  const centres=stations.map(st=>st.p?.clone()??st.g.localToWorld(V(0,st.operator.faceY,0)))
  const shared={clock:{value:0},night:{value:1},pulse:{value:0},faces:{value:centres}}
  const uniforms=()=>({...shared,progress:{value:0},level:{value:0},span:{value:1}})
  const edgeGeo=strip(perimeter(),true),starGeo=new T.PlaneGeometry(1,1)
  const desks=stations.map(st=>{
    const table=st.deskGroup??st.g
    const edge=visual(table,'协作 · 琥珀铜边',edgeGeo,uniforms(),{EDGE:1})
    edge.visible=false
    const centre=table.localToWorld(V(0,edgeY,zMid))
    const ports=[]
    for(const x of [-rx,rx])for(const z of [.621,1.299])ports.push(table.localToWorld(V(x,edgeY,z)))
    return {edge,centre,ports,strength:0}
  })
  const paths=new Map()
  function build(link){
    const curve=itinerary(desks[link.from],desks[link.to],centres)
    const node=new T.Group(),u=uniforms()
    u.span.value=curve.getLength()
    node.name='协作 '+link.from+' → '+link.to
    layer.add(node)
    visual(node,'流光',strip(curve.getSpacedPoints(112),false),u)
    const star=visual(node,'彗星',starGeo,u,{STAR:1})
    return {node,star,curve,u}
  }
  return function updateRelay(time,state,showLinks,night){
    layer.visible=!!showLinks
    for(let i=0;i<centres.length;i++)centres[i].copy(stations[i].p)
    shared.clock.value=time
    shared.night.value=night?1:0
    shared.pulse.value=.5-.5*Math.cos(time*4.15)
    for(const p of paths.values())p.node.visible=false
    for(const d of desks)d.strength=0
    if(showLinks&&state.links.length){
      const links=state.links
      // The metric challenge and answer are one conversation. Keep that
      // thread prominent while concurrent independent work continues.
      const primary=links.find(l=>l.label==='指标更正'||l.label==='指标疑问')??links[links.length-1]
      for(const link of links){
        const key=link.from*desks.length+link.to
        if(!paths.has(key))paths.set(key,build(link))
        const {node,star,curve,u}=paths.get(key)
        const level=link===primary?1:links.length===2?.59:links.length===3?.45:.35
        node.visible=true
        u.level.value=level
        // Show the packet clear of its port at the first frame. No integrated
        // position or wall-clock state: seeking reproduces the same location.
        u.progress.value=.084+.916*link.progress
        curve.getPointAt(u.progress.value,star.position)
        for(const i of [link.from,link.to])desks[i].strength=Math.max(desks[i].strength,level)
      }
    }
    for(const d of desks){
      d.edge.visible=d.strength>0
      d.edge.material.uniforms.level.value=d.strength
    }
  }
}
