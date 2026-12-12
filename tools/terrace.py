"""Astrolabe terrace, in metres. Rebuild in a separate Blender 5.3 process:
blender --background --factory-startup --python-exit-code 1 --python tools/terrace.py
Coordinates below are Three.js +Y up, +Z front. All bitmap textures are generated here.
"""
from pathlib import Path
from math import cos,sin,pi,tau,sqrt
from collections import defaultdict
from mathutils import Vector,Matrix
import random,struct,zlib,json
import bpy
import numpy as np

ROOT=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
random.seed(948)
rng=np.random.default_rng(8282)

# Tileable, packed-in-file mineral and timber colour maps. No sidecars.
def image(name,wood):
    n=512
    y,x=np.mgrid[:n,:n]/n
    def noise(s,t):
        grid=rng.normal(0,1,(t,s))
        a,b=(x*s).astype(int),(y*t).astype(int)
        u,v=x*s-a,y*t-b
        u=u*u*(3-2*u);v=v*v*(3-2*v)
        return ((1-u)*grid[b,a]+u*grid[b,(a+1)%s])*(1-v)+((1-u)*grid[(b+1)%t,a]+u*grid[(b+1)%t,(a+1)%s])*v
    field=sum(noise(i,i)*(.54**j) for j,i in enumerate([4,8,16,32,64,128]))
    if wood:
        f=y+.024*noise(2,6)+.004*field
        vein=np.sin(tau*35*f+2*np.cos(tau*7*f))
        value=177+noise(6,65)*10+noise(12,270)*7+noise(3,12)*12+vein*6-np.clip(vein-.8,0,1)*70
        pixels=np.stack([value,value*.70-5,value*.43-5],axis=-1)
    else:
        vein=np.exp(-abs(field+.18*np.sin(tau*4*x))*27)
        k=field*5+noise(90,90)*2.8+noise(240,240)*3+vein*23
        pixels=np.stack([33+k*.9,67+k*1.12,87+k],axis=-1)
    rgb=np.clip(pixels,0,255).astype('uint8')
    def chunk(key,data):
        return struct.pack('>I',len(data))+key+data+struct.pack('>I',zlib.crc32(key+data))
    raw=b''.join(b'\0'+row.tobytes() for row in rgb)
    png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,7))+chunk(b'IEND',b'')
    im=bpy.data.images.new(name+'.png',width=n,height=n,alpha=False)
    im.source='FILE';im.filepath_raw='//'+name+'.png';im.pack(data=png,data_len=len(png))
    return im
timber=image('QuarterSawn',True)
stone=image('Labradorite',False)
materials={}
def material(name,tone,rough=.4,metal=.0,em=0,tex=None):
    mat=bpy.data.materials.new(name)
    rgb=[int(tone[i:i+2],16)/255 for i in (0,2,4)]
    rgb=[v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4 for v in rgb]+[1]
    mat.diffuse_color=rgb
    if not mat.node_tree:mat.use_nodes=True
    tree=mat.node_tree;bsdf=tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=rgb
    bsdf.inputs['Metallic'].default_value=metal
    bsdf.inputs['Roughness'].default_value=rough
    if tex:
        nd=tree.nodes.new('ShaderNodeTexImage');nd.image=tex;nd.location=(-650,240)
        tree.links.new(nd.outputs['Color'],bsdf.inputs['Base Color'])
    if em:
        bsdf.inputs['Emission Color'].default_value=rgb
        bsdf.inputs['Emission Strength'].default_value=em
    materials[name]=mat
    return name
lapis=material('BluePearl','214357',.39,.07,tex=stone)
wood=material('WalnutMarquetry','a66c47',.48,.015,tex=timber)
mid=material('Slate','254058',.41,.19)
ink=material('InkEnamel','122638',.28,.24)
cliff=material('DuskBasalt','3a5062',.72)
cream=material('FossilIvory','e3d2aa',.47,.08)
gold=material('ChampagneGold','edbc71',.27,.73)
old=material('BronzePatina','91542c',.36,.58)
teal=material('Verdigris','217373',.32,.36)
sun=material('MeridianGlow','ffd38b',.35,.32,.64)
blue=material('TideGlow','68e5e4',.27,.22,1.03)
bulb=material('LanternAmber','ffcf75',.26,.07,3.2)
# Each architectural system is batched by finish. Surface continuity and bevel
# silhouette are built into the turnings rather than applied to the whole scene.
parts=defaultdict(lambda:[[],[],[],[]])
system='Promenade'
def mesh(m,points,faces,smooth=False,uv=None):
    vertices,polys,shade,coords=parts[(system,m)]
    offset=len(vertices)
    vertices.extend((x,-z,y) for x,y,z in points)
    if m in (lapis,wood):
        coords.extend(uv if uv else [(x*.33,z*.33+y*.38) for x,y,z in points])
    for face in faces:
        polys.append(tuple(offset+k for k in face));shade.append(smooth)
def plane(m,*v):
    mesh(m,v,[list(range(len(v)))])
def point(a,r,y=0,x=0,z=0):return (x+cos(a)*r,y,z+sin(a)*r)
def turn(m,profile,n=128,x=0,z=0,*,a=0,b=tau,smooth=True,transform=None):
    closed=b-a>=tau-1e-7
    count=n if closed else n+1
    pts=[];faces=[]
    for j,(r,h) in enumerate(profile):
        for k in range(count):
            p=point(a+k*(b-a)/n,r,h,x,z)
            pts.append(transform(p) if transform else p)
            if j:
                if k>=n:continue
                cur=j*count+k;nx=j*count+(k+1)%count
                faces.append((cur-count,cur,nx,nx-count))
    mesh(m,pts,faces,smooth)
def band(m,ri,ro,h,n=160,x=0,z=0,**kw):
    turn(m,[(ro,h),(ri,h)],n,x,z,**kw)
def disk(m,r,y,n=96,x=0,z=0):
    plane(m,*[point(-i*tau/n,r,y,x,z) for i in range(n)])
def shaft(m,r,y0,y1,n=128,x=0,z=0):
    turn(m,[(r,y0),(r,y1)],n,x,z)
def bead(m,r,y,w,n=144,x=0,z=0):
    turn(m,[(r+cos(k*pi/4)*w,y+sin(k*pi/4)*w) for k in range(9)],n,x,z)
def wedge(m,r0,r1,y,a,d,sections=2):
    band(m,r0,r1,y,sections,a=a-d/2,b=a+d/2)
def diamond(m,a,r,w,h,y):
    plane(m,point(a,r-h,y),point(a+w/r,r,y),point(a,r+h,y),point(a-w/r,r,y))
def star(m,x,z,size,y,rays=4,phase=0):
    for i in range(rays*2):
        def v(k):
            rad=.27 if k%2 else (.67 if k%4 and rays==8 else 1)
            return point(phase-k*pi/rays,size*rad,y,x,z)
        plane(m,(x,y,z),v(i),v(i+1))
def path(m,points,diam,n=7):
    rings=[];faces=[];last=None
    for i,p in enumerate(points):
        d=(Vector(points[min(i+1,len(points)-1)])-Vector(points[max(0,i-1)])).normalized()
        axis=last if last is not None else (Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0)))
        e=d.cross(axis).normalized();last=e.cross(d).normalized()
        for j in range(n):
            rings.append(Vector(p)+(last*cos(j*tau/n)+e*sin(j*tau/n))*diam*.5)
            if i:
                l=i*n+j;k=i*n+(j+1)%n
                faces.append((l-n,k-n,k,l))
    mesh(m,rings,faces,True)

# Promenade drum, stone courses with a recessed arcade below the waterline.
shaft(ink,6.64,-2.06,-.03,192)
disk(ink,6.64,-.03,192)
for y,rad,hh in [(-1.92,6.96,.42),(-1.5,6.84,.15),(-1.35,6.74,.21),(-.72,6.76,.11),(-.61,6.84,.095),(-.51,6.78,.23)]:
    turn(cliff if y<-.76 else mid,[(rad-.09,y),(rad,y+.024),(rad,y+hh-.026),(rad-.042,y+hh),(rad-.19,y+hh)],192)
for j in range(48):
    a=j*tau/48;b=a+tau/48
    turn(ink if j%2 else mid,[(6.7,-1.155),(6.7,-.726)],4,a=a+.004,b=b-.004)
    turn(old,[(6.68,-1.16),(6.74,-1.12),(6.76,-.76),(6.71,-.70)],2,a=a-.013,b=a+.013)
    if j%2==0:
        theta=(a+b)/2
        plane(gold,point(theta,6.713,-1.085),point(theta+.022,6.717,-.935),point(theta,6.713,-.785),point(theta-.022,6.717,-.935))
        plane(sun,point(theta,6.721,-1.028),point(theta+.014,6.724,-.935),point(theta,6.721,-.842),point(theta-.014,6.724,-.935))
for y,rad in [(-1.16,6.776),(-.724,6.76),(-.49,6.78),(-.296,6.775)]:
    bead(gold,rad,y,.025,176)
shaft(blue,6.777,-.468,-.444,192)
turn(cream,[(6.65,-.32),(6.75,-.257),(6.78,-.216),(6.78,-.095),(6.73,-.045),(6.54,-.045)],192)
bead(old,6.781,-.159,.027,192)
bead(gold,6.752,-.059,.035,192)
shaft(gold,6.706,-.09,-.014,192)
# Six wide radial stairs, landing to sea.
for i in range(8):
    y=-.18*(i+1);rad=6.77+.206*i;d=.159+.008*i
    lo=pi/2-d;hi=pi/2+d
    turn(mid,[(rad,-1.72),(rad,y-.053),(rad-.026,y-.013),(rad-.052,y),(rad-.27,y)],24,a=lo,b=hi)
    turn(gold,[(rad+.004,y-.053),(rad+.004,y-.029),(rad-.028,y-.006)],24,a=lo,b=hi)
    band(cream,rad-.205,rad-.073,y+.003,24,a=lo+.012,b=hi-.012)
    for side,t in enumerate([lo,hi]):
        corners=[point(t,r,h) for r,h in [(rad,-1.72),(rad,y-.025),(rad-.245,y-.025),(rad-.245,-1.72)]]
        plane(mid,*(corners if side else corners[::-1]))

# Inner stone compass. Two-tone convergent petals, paired rays and time marks.
disk(lapis,3.32,0,192)
for r,w,mat in [(1.26,.034,gold),(1.34,.009,sun),(1.58,.013,gold),(2.67,.009,old),(2.897,.017,gold),(3.187,.022,gold),(3.251,.009,sun),(3.311,.031,gold)]:
    band(mat,r-w/2,r+w/2,.005,192)
for j in range(16):
    a=j*tau/16
    tip=2.824 if j%4==0 else 2.576 if j%2==0 else 2.216
    scale=.103 if not j%2 else .065
    for s in [-1,1]:
        base=point(a,1.351,.008)
        outer=point(a,tip,.008)
        edge=point(a+s*scale,1.789,.008)
        tri=(base,edge,outer)
        plane(gold if s==1 else old,*(tri if s==1 else tri[::-1]))
    diamond(blue if j%4==0 else cream,a,1.816,.032,.153,.01)
    t=a+pi/16
    x,_,z=point(t,2.382)
    star(sun,x,z,.128 if j%2 else .091,.006,4,t)
    for s in [-1,1]:
        points=[point(a+s*(scale+.018),1.795,.006),point(a+s*.16,2.048,.006),point(a+s*pi/16,2.22,.006)]
        path(gold,points,.011,4)
for j in range(144):
    a=j*tau/144
    h=.219 if j%12==0 else .137 if not j%3 else .061
    wedge(sun if j%12==0 else gold,3.16-h,3.16,.006,a,.011 if not j%3 else .005,1)
    if not j%12:diamond(cream,a,2.937,.046,.057,.009)

# Precisely fitted radial parquet with wandering grain and a chevron weave.
for j in range(7):
    r0=3.315+.327*j;r1=r0+.319
    count=24 if j<3 else 32
    for k in range(count):
        a=(k+(j%2)*.5)*tau/count
        pts=[];uv=[];indices=[]
        base=random.random();phase=random.random()
        for i in range(7):
            b=a+.0012+(tau/count-.0024)*i/6
            for t,r in enumerate([r0,r1]):
                pts.append(point(b,r,0))
                uv.append((phase+i*.115+.077*t,base+t*.169+i*(1 if j%2 else -1)*.029))
            if i:indices.append((2*i-2,2*i,2*i+1,2*i-1))
        mesh(wood,pts,indices,False,uv)
for r in [3.341,4.29,5.55]:
    band(old,r-.023,r+.023,.002,192)
    band(gold,r-.009,r+.009,.004,192)
for j in range(12):
    a=j*tau/12
    wedge(old,3.32,5.575,.003,a,.012,1)
    wedge(gold,3.32,5.575,.005,a,.004,1)
    diamond(gold,a,4.285,.121,.217,.006)
    diamond(ink,a,4.285,.082,.159,.007)
    diamond(sun,a,4.285,.038,.095,.008)

# Outer zodiac belt with diamond settings, minute scale and fluted marble rim.
band(lapis,5.59,6.695,0,192)
for r,w,mat in [(5.608,.047,gold),(5.683,.011,sun),(5.79,.019,old),(6.017,.017,gold),(6.101,.036,gold),(6.532,.018,blue),(6.584,.024,gold),(6.682,.048,gold)]:
    band(mat,r-w/2,r+w/2,.004,192)
for i in range(192):
    a=tau*i/192
    wedge(gold,5.99-(.131 if i%4==0 else .064),5.99,.006,a,.005,1)
    if i%4==0:
        wedge(mid if i%8 else ink,6.125,6.51,.004,a,tau/48-.003,5)
        wedge(gold,6.126,6.51,.006,a+pi/48,.0025,1)
        if i%8==0:
            x,_,z=point(a,6.314)
            star(sun,x,z,.148,.007,8,a)
        else:
            diamond(gold,a,6.31,.115,.093,.007)
            diamond(teal,a,6.31,.072,.053,.009)

# Champagne bronze optical table. Enamel core with fluted ribs and jewelled bezel.
system='Orrery'
shaft(ink,1.161,-.024,.135)
turn(gold,[(1.178,-.01),(1.195,.03),(1.19,.065),(1.166,.087),(1.108,.091)])
turn(mid,[(1.126,.062),(1.127,.128),(1.096,.163),(1.042,.168),(.973,.172)])
bead(gold,1.109,.15,.019,112)
turn(old,[(1.02,.14),(1.023,.18),(.995,.207),(.924,.222),(.873,.28)])
bead(sun,.943,.22,.02,112)
turn(teal,[(.929,.211),(.854,.308),(.873,.467),(.963,.5)])
for j in range(40):
    a=tau*j/40
    turn(gold if not j%5 else cream,[(.958,.22),(.895,.275),(.901,.416),(.943,.49)],4,a=a-.021,b=a+.021)
    if not j%5:
        a+=pi/40
        plane(blue,point(a,.89,.259),point(a+.042,.89,.35),point(a,.89,.442),point(a-.042,.89,.35))
turn(gold,[(.907,.449),(.954,.471),(.99,.49),(.999,.515),(.991,.536),(.926,.55)])
turn(ink,[(.946,.51),(.972,.571),(.978,.643),(.949,.68),(.76,.694)])
bead(sun,.969,.579,.014,128)
bead(gold,.955,.671,.023,128)
turn(cream,[(.842,.666),(.828,.698),(.771,.722),(.665,.724)])
turn(gold,[(.673,.7),(.644,.738),(.577,.762),(.481,.768)])
disk(ink,.491,.751)
for j,r in enumerate([.393,.291,.185]):
    band(blue,r-.013,r+.013,.752,96)
star(sun,0,0,.13,.756,8)
for i in range(64):
    a=tau*i/64
    wedge(gold,.852 if i%4 else .822,.935,.698,a,.022,1)

# Two inclined orbital collars, elliptical sight guides and precision graduations.
def orbit(roll,yaw,tilt):
    mat=Matrix.Rotation(yaw,3,'Y') @ Matrix.Rotation(roll,3,'Z') @ Matrix.Rotation(tilt,3,'X')
    return lambda p:mat @ Vector(p)+Vector((0,1.85,0))
meridian=orbit(-.347,-.184,pi/2)
ecliptic=orbit(.24,.116,-.35)
tropic=orbit(-.347,-.184,0)
for f,r,w,ht in [(meridian,1.094,.051,.084),(ecliptic,1.378,.028,.042),(tropic,1.206,.022,.027)]:
    h=ht/2
    turn(gold,[(r-w,-h+.005),(r-w,-h),(r-.007,-h),(r,-h+.007),(r,h-.007),(r-.007,h),(r-w,h),(r-w,-h+.005)],144,transform=f)
    turn(sun if f!=tropic else blue,[(r+.001,-h*.21),(r+.001,h*.21)],144,transform=f)
    if f==meridian:
        for i in range(120):
            a=i*tau/120
            turn(old,[(r+.0015,-h*.95),(r+.0015,h*.95 if not i%5 else h*.13)],1,a=a-.004,b=a+.004,transform=f)
    if f==ecliptic:
        for k in range(12):
            a=tau*k/12
            x,h0,z=point(a,r-.012)
            turn(gold,[(.037,-.048),(.058,-.028),(.058,.018),(.046,.032),(.015,.034)],14,x,z,transform=f)
            turn(blue if k%3 else sun,[(.03,.033),(.026,.05),(.006,.061)],14,x,z,transform=f)
# Axle caps line up with the tilted polar meridian and the pedestal pivots.
for sign in [-1,1]:
    y=sign*1.088
    turn(gold,[(.059,y-.106),(.075,y-.074),(.075,y+.074),(.059,y+.106)],28,transform=tropic)
    turn(sun,[(.068,y-.019),(.083,y-.016),(.083,y+.016),(.068,y+.019)],28,transform=tropic)
    for s in (-1,1):
        band(old,.001,.06,y+s*.107,28,transform=tropic)
    a=0 if sign==1 else pi
    base=meridian(point(a,1.06))
    pts=[Vector((base.x*.685,.66,base.z*.685)),Vector((base.x,.787,base.z)),Vector((base.x*1.11,.993,base.z*1.11)),base+Vector((sign*.092,0,0)),base]
    path(gold,pts,.058,12)
    for ox,oy in [(.032,.03),(-.032,-.03)]:
        path(old,[p+Vector((0,oy,ox)) for p in pts],.018,8)
    turn(gold,[(.068,base.y-.032),(.078,base.y),(.068,base.y+.032)],16,base.x,base.z)

# Lanterns: eight hand-turned brass bezels, crown ribs and layered enamel roof.
system='Lanterns'
lamp_positions=[]
for j in range(8):
    a=(j+.5)*pi/4
    x,_,z=point(a,6.32)
    lamp_positions.append([round(x,5),.685,round(z,5)])
    def lat(m,prof,n=32):turn(m,prof,n,x,z)
    lat(ink,[(.259,0),(.268,.028),(.248,.075),(.202,.099),(.181,.102)])
    lat(gold,[(.224,.077),(.23,.093),(.224,.112),(.195,.13),(.145,.137),(.109,.173),(.082,.214),(.073,.287),(.095,.331),(.149,.388)])
    lat(teal,[(.077,.186),(.098,.245),(.083,.337),(.128,.36)])
    for r,y in [(.219,.115),(.102,.254),(.132,.368),(.161,.398)]:
        bead(gold,r,y,.013,24,x,z)
    lat(ink,[(.124,.357),(.141,.378),(.184,.412),(.182,.454),(.141,.485)])
    lat(gold,[(.177,.411),(.189,.42),(.189,.448),(.143,.483),(.104,.49)])
    lat(bulb,[(.082,.474),(.127,.521),(.159,.637),(.162,.717),(.131,.806),(.098,.83)],16)
    for k in range(8):
        b=k*tau/8+a
        path(old,[point(b,r,y,x,z) for r,y in [(.112,.466),(.155,.534),(.18,.634),(.177,.749),(.141,.837)]],.017,6)
    bead(gold,.177,.621,.008,24,x,z)
    lat(gold,[(.122,.814),(.184,.833),(.207,.85),(.211,.864),(.182,.886),(.141,.896)])
    lat(teal,[(.183,.877),(.154,.92),(.101,.964),(.065,.978),(.015,.994)])
    for k in range(8):
        b=k*tau/8+a
        path(gold,[point(b,r,y,x,z) for r,y in [(.182,.883),(.154,.92),(.101,.964),(.019,1.003)]],.012,5)
    lat(gold,[(.061,.973),(.055,.992),(.022,1.009),(.045,1.049),(.026,1.071),(.001,1.107)],16)
# Swept stone stringers, flared at the water. The raised gold edge is
# continuous with each nosing so there are no isolated posts over the treads.
system='Promenade'
for side in [-1,1]:
    def verge(k,dx=0,dy=0):
        r=6.66+.206*k
        a=pi/2+side*(.169+.008*k+dx/r)
        y=.097-.18*k+.028*cos(pi*(k+.4)/8.28)
        return point(a,r,y+dy)
    def section(k,dx,dy):
        x,y,z=verge(k,dx,dy)
        return x,(-1.82 if dy < -3 else y),z
    ks=[-.4+j*8.28/36 for j in range(37)]
    prof=[(-.155,-5),(-.155,-.103),(-.177,-.081),(-.177,-.047),(-.143,-.016),(-.135,0),
          (.136,0),(.148,-.013),(.177,-.045),(.177,-.079),(.151,-.105),(.151,-.153),(.151,-.201),
          (.151,-.292),(.128,-.325),(.128,-.368),(.162,-.41),(.162,-5)]
    mats=[mid,old,gold,mid,gold,lapis,gold,mid,gold,old,mid,teal,mid,gold,ink,old,mid]
    for j,mat in enumerate(mats):
        verts=[section(k,*p) for k in ks for p in prof[j:j+2]]
        faces=[(n,n+1,n+3,n+2) for n in range(0,len(verts)-2,2)]
        mesh(mat,verts,[face if side>0 else face[::-1] for face in faces],True)
    for k in [ks[0],ks[-1]]:
        pts=[section(k,*p) for p in prof]
        plane(ink,*(pts if (k==ks[0])==(side<0) else pts[::-1]))
    for d in (-.099,.099):
        path(gold,[verge(k,d,.004) for k in ks],.017,7)
    for j in range(9):
        k=.09+.918*j
        for mat,w,h,ht in [(gold,.072,.236,.007),(blue if j%2==0 else sun,.039,.157,.011)]:
            pts=[verge(k-h,0,ht),verge(k,w,ht),verge(k+h,0,ht),verge(k,-w,ht)]
            plane(mat,*(pts if side>0 else pts[::-1]))

# Export a single primitive per material/system, with smooth lathe strips and
# independent normals at each hard trim break. No baked-in lights or camera.
scene=bpy.context.scene
for (kit,mat),(vs,fs,sh,uv) in parts.items():
    label=kit+'_'+mat
    geo=bpy.data.meshes.new(label)
    geo.from_pydata(vs,[],fs)
    geo.polygons.foreach_set('use_smooth',np.array(sh,dtype=bool))
    if uv:
        channel=geo.uv_layers.new(name='Map')
        idx=np.empty(len(geo.loops),dtype=np.int32)
        geo.loops.foreach_get('vertex_index',idx)
        channel.data.foreach_set('uv',np.array(uv,dtype=np.float32)[idx].ravel())
    geo.update()
    obj=bpy.data.objects.new(label,geo);geo.materials.append(materials[mat])
    scene.collection.objects.link(obj)
    if geo.validate(verbose=True):raise ValueError(label+' geometry validation modified mesh')
scene['lamp_positions_y_up']=json.dumps(lamp_positions)
blend=ROOT/'art'/'Atelier.blend'
glb=ROOT/'public'/'models'/'atelier.glb'
bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animations=False,export_yup=True,export_image_format='AUTO',export_lights=False,export_cameras=False)
with open(glb,'rb') as f:
    f.seek(12);length=struct.unpack('<I',f.read(4))[0];f.seek(20);doc=json.loads(f.read(length))
prims=[p for mesh in doc['meshes'] for p in mesh['primitives']]
tris=sum(doc['accessors'][p['indices']]['count']//3 for p in prims)
print('ATELIER',len(prims),'draws',tris,'triangles',glb.stat().st_size,'bytes',doc.get('images'),lamp_positions,flush=True)
assert tris<=180000 and len(prims)<=55 and len(doc.get('images',[]))==2
