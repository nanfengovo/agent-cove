"""Six observatory uniforms. Metric Y-up assembly, Blender 5.3.1.
Built by crew.py.
The arm chain and waist have unrotated bind pivots in exported glTF.
"""
import bpy,bmesh,json,struct
from mathutils import Vector,Matrix
from pathlib import Path
from math import pi,tau,cos,sin,sqrt,copysign
from collections import defaultdict

root=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
V=Vector
X,Y,Z=V((1,0,0)), V((0,1,0)), V((0,0,1))

def blender(p): return (p[0],-p[2],p[1])
def lerp(a,b,t): return V(a).lerp(V(b),t)
def sp(a,p):return copysign(abs(a)**p,a)
nodes={}
def pivot(name,p,parent=None):
    global node
    node=name
    obj=bpy.data.objects.new(name,None)
    scene.collection.objects.link(obj)
    obj.empty_display_type='PLAIN_AXES'
    obj.empty_display_size=.037
    nodes[name]=(obj,V(p))
    if parent:
        obj.parent=nodes[parent][0]
        obj.location=blender(V(p)-nodes[parent][1])
    else: obj.location=blender(p)
    return obj

def finish(name,hexvalue,rough=.59,metal=0,glow=0):
    mat=bpy.data.materials.new(name)
    rgb=[int(hexvalue[i:i+2],16)/255 for i in (0,2,4)]
    color=[x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4 for x in rgb]+[1.]
    mat.diffuse_color=color
    if not mat.node_tree: mat.use_nodes=True
    p=mat.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value=color
    p['Metallic'].default_value=metal
    p['Roughness'].default_value=rough
    if glow:
        p['Emission Color'].default_value=color
        p['Emission Strength'].default_value=glow
    return mat
hair0,hair1,hair2,outline,coat,dark,edge,shirt,brass,signal,iris_hex=palette_hex
ink=finish('Shadow gabardine',dark,.75)
navy=finish('Outer twill',coat,.72)
indigo=finish('Piping sateen',edge,.41)
ice=finish('Shoe facing',edge,.59)
ivory=finish('Pearl poplin',shirt,.68)
gold=finish('Polished brass',brass,.27,.51)
blue=finish('Signal enamel',signal,.21,.13,.17)
skin=finish('Porcelain','ffe0d1',.7)
blush=finish('Rose petal','f4c5b6',.7)
leather=finish('Nappa leather','22283f',.38)
sole=finish('Rubber','101927',.72)
stocking=finish('Hosiery','414461',.86)
base=finish('Gunmetal','253647',.32,.46)
enamel=finish('Lagoon enamel',dark,.38,.17)
seat=finish('Slate upholstery',coat,.81)
foam=finish('Piping',signal,.43)
data=defaultdict(lambda:[[],[]])

def mesh(mat,vs,fs):
    points,faces=data[(node,mat)]
    off=len(points)
    points.extend(blender(V(p)-nodes[node][1]) for p in vs)
    faces.extend(tuple(off+i for i in f) for f in fs)

def loft(mat,rings,loop=False,smoothcap=True):
    rows=len(rings);n=len(rings[0])
    vs=[p for ring in rings for p in ring]
    fs=[]
    for j in range(rows if loop else rows-1):
        a=j*n;b=((j+1)%rows)*n
        for i in range(n):
            k=(i+1)%n
            fs.append((a+i,a+k,b+k,b+i))
    if not loop:
        for offset in (0,n*(rows-1)):
            if smoothcap:
                center=sum((V(p) for p in vs[offset:offset+n]),V((0,0,0)))/n
                m=len(vs);vs.append(center)
                fs.extend((m,offset+i,offset+(i+1)%n) for i in range(n))
            else:
                fs.append(tuple(offset+i for i in range(n)))
    mesh(mat,vs,fs)

def oval(p,r,d,n=24,pow=1,angle=0,axis=(X,Z)):
    return [V(p)+axis[0]*(r*sp(sin(i*tau/n+angle),pow))+axis[1]*(d*sp(cos(i*tau/n+angle),pow)) for i in range(n)]
def body(mat,rows,n=32,pow=1):
    loft(mat,[oval((x,y,z),r,d,n,pow) for y,x,z,r,d in rows])
def ball(mat,p,r,d=None,h=None,n=16,m=9,rot=0,pow=1):
    d=d or r;h=h or r
    rings=[]
    for j in range(m+1):
        phi=(j/m-.5)*(pi-.22)
        rr=sp(cos(phi),pow)
        y=h*sp(sin(phi),pow)
        a=V((cos(rot),sin(rot),0));b=V((-sin(rot),cos(rot),0))
        rings.append(oval(V(p)+b*y,r*rr,d*rr,n,pow,axis=(a,Z)))
    loft(mat,rings)
def axes(normal):
    u=V(normal).normalized()
    a=(Y if abs(u.x)>.92 else X)
    a=(a-u.dot(a)*u).normalized()
    return a,a.cross(u)
def hose(mat,path,r,n=9,loop=False,taper=None,guide=None):
    pts=[V(p) for p in path];rings=[]
    for i,p in enumerate(pts):
        tang=(pts[(i+1)%len(pts)] if loop else pts[min(i+1,len(pts)-1)])-(pts[i-1] if loop else pts[max(0,i-1)])
        tang.normalize()
        if i==0: guide=guide or axes(tang)[0]
        u=(guide-tang*guide.dot(tang)).normalized();w=u.cross(tang)
        guide=u
        scale=taper[i] if taper else 1
        rx,rz=(scale,scale) if isinstance(scale,(float,int)) else scale
        rings.append(oval(p,r*rx,r*rz,n,axis=(u,w)))
    loft(mat,rings,loop)
def shaft(mat,a,b,r,n=14,tip=None):
    ab=V(b)-V(a);tip=r if tip is None else tip
    e=min(.14,.23*r/ab.length)
    hose(mat,[a,lerp(a,b,e),lerp(a,b,1-e),b],1,n,taper=[r*.89,r,tip,tip*.89])
def rim(mat,p,rx,rz,r=.003,normal=Y,n=32):
    hose(mat,oval(p,rx,rz,n,axis=axes(normal)),r,6,True)
def plaque(mat,vs,depth=.004):
    vs=list(map(V,vs));avg=sum(vs,V((0,0,0)))/len(vs)
    back=[p-Z*depth for p in vs]
    top=[p.lerp(avg,.065)+Z*.0015 for p in vs]
    loft(mat,[back,vs,top],smoothcap=False)
def bead(mat,p,r,flat=.5):
    ball(mat,p,r,r*flat,r,12,6)
def mark(mat,p,size):
    x,y,z=p
    plaque(mat,[(x+sin(i*pi/4)*size*(.33 if i%2 else .8),y+cos(i*pi/4)*size*(.33 if i%2 else 1),z) for i in range(8)],.002)

# Five independent caster forks, spun seat column and sculpted shell.
pivot('BodyRoot',(0,0,0))
pivot('Chair',(0,0,0),'BodyRoot')
for k in range(5):
    a=tau*k/5+pi
    out=V((sin(a),0,cos(a)));side=V((cos(a),0,-sin(a)))
    def leg(r,y=0):return out*r*(.685 if out.z>.5 else 1)+Y*y
    path=[leg(r,y) for r,y in [(.03,.167),(.1,.164),(.27,.119),(.338,.094),(.358,.09)]]
    hose(base,path,1,12,taper=[(.039,.033),(.038,.024),(.027,.018),(.022,.017),(.015,.013)],guide=side)
    hose(gold,[p+Y*h for p,h in zip(path,[.03,.023,.018,.016,.011])],.0035,6)
    shaft(base,leg(.338,.092),leg(.338,.046),.018)
    for s in [-1,1]:
        c=leg(.338,.042)+side*(s*.016)
        shaft(sole,c-side*.011,c+side*.011,.042,20)
        shaft(enamel,c+side*s*.010,c+side*s*.013,.028,16)
        shaft(gold,c+side*s*.012,c+side*s*.015,.013,12)
body(base,[(y,0,0,r,r) for y,r in [(.104,.047),(.12,.069),(.18,.069),(.19,.054),(.269,.054),(.275,.043),(.354,.043),(.389,.11),(.414,.115)]],24)
for y,r in [(.18,.069),(.267,.055),(.349,.046),(.391,.107)]:rim(gold,(0,y,0),r,r,.006)
body(enamel,[(.384,0,-.04,.218,.219),(.399,0,-.038,.302,.284),(.426,0,-.036,.324,.3),(.441,0,-.036,.326,.299)],36,.55)
body(seat,[(.427,0,-.034,.305,.289),(.448,0,-.034,.329,.311),(.476,0,-.034,.322,.303),(.496,0,-.034,.294,.281),(.502,0,-.034,.259,.255)],44,.59)
hose(foam,oval((0,.45,-.034),.329,.311,48,.59),.005,6,True)
# Back shell stays aft of the long hair. Lumbar wings are outside its silhouette.
body(enamel,[(.418,0,-.27,.235,.042),(.47,0,-.309,.287,.052),(.535,0,-.329,.31,.051),(.59,0,-.332,.328,.062),(.62,0,-.33,.311,.054),(.635,0,-.326,.284,.05)],44,.56)
ball(seat,(0,.569,-.248),.298,.087,.071,30,10,pow=.62)
ball(seat,(0,.502,-.041),.28,.282,.024,32,8,pow=.56)
for s in (-1,1):
    hose(gold,[(s*x,y,z) for x,y,z in [(.268,.46,-.271),(.31,.544,-.345),(.327,.59,-.332),(.302,.62,-.33),(.281,.629,-.316)]],.007)
    hose(base,[(s*.124,.382,-.077),(s*.169,.427,-.318),(s*.194,.485,-.351),(s*.157,.544,-.372),(s*.086,.586,-.391)],.021)
    hose(base,[(s*.212,.4,-.034),(s*.314,.447,-.077),(s*.361,.572,-.059),(s*.363,.668,.008)],.021)
    ball(seat,(s*.361,.679,.014),.043,.19,.025,18,7,pow=.57)
    ball(gold,(s*.361,.656,.014),.04,.174,.007,16,6,pow=.56)
rim(gold,(0,.54,-.395),.071,.071,.005,Z)
shaft(navy,(0,.54,-.367),(0,.54,-.397),.069,32)
for i in range(4):
    a=i*pi/2
    shaft(gold,(.008*sin(a),.54+.008*cos(a),-.397),(.055*sin(a),.54+.055*cos(a),-.399),.011,6,.001)
ball(blue,(0,.54,-.403),.013)

# A seated lap flares forward over the knees. Pleat phase is shared between
# lining, braid and wool panels so the ridges meet right through the hem.
pivot('LowerBody',(0,.63,0),'BodyRoot')
for s in [-1,1]:
    x=s*.094
    hose(skin,[(x,.583,.013),(x,.582,.169),(x,.576,.288),(x,.561,.36),(x,.525,.37),(x,.455,.364),(x,.37,.341),(x,.295,.322),(x,.21,.309),(x,.11,.319)],1,22,
         taper=[(.091,.092),(.091,.09),(.083,.073),(.073,.07),(.071,.067),(.07,.066),(.075,.069),(.063,.06),(.05,.053),(.046,.045)],guide=X)
    z=.315
    body(ivory,[(y,x,c,w,d) for y,c,w,d in [(.046,.358,.076,.128),(.063,.357,.079,.131),(.084,.353,.077,.128),(.1,.34,.069,.106),(.122,.314,.062,.073),(.155,.313,.063,.064),(.178,.31,.067,.063),(.204,.31,.063,.059),(.229,.311,.064,.062),(.24,.311,.059,.059)]],24,.75)
    body(ice,[(.018,x,.357,.074,.131),(.025,x,.357,.081,.136),(.044,x,.357,.081,.136),(.05,x,.357,.077,.132)],26,.7)
    body(sole,[(.003,x,.273,.072,.053),(.024,x,.273,.075,.054)],18,.63)
    body(sole,[(.006,x,.429,.071,.056),(.021,x,.42,.076,.068)],18,.69)
    for y,r,d,m in [(.046,.081,.135,ivory),(.155,.068,.068,ink),(.209,.067,.065,ice),(.22,.066,.062,ivory)]:
        hose(m,oval((x,y,.357 if y<.05 else .311),r,d,30,.73),.0034,6,True)
    for k in range(3):
        y=.128+.021*k;z=.387-.007*k
        for a in [-1,1]:
            bead(gold,(x+a*.026,y,z),.006)
            hose(indigo,[(x+a*.026,y,z),(x,y+.007,z+.004),(x-a*.026,y+.016,z-.004)],.003,6)
    hose(navy,[(x+s*.058,.077,.435),(x+s*.076,.063,.353),(x+s*.064,.123,.293),(x+s*.061,.121,.256)],.011)
    mark(gold,(x,.194,.375),.015)

def skirt(y,r,front,back,amp,bend,hem=0):
    ring=[]
    for i in range(120):
        a=tau*i/120
        p=sp(sin(a),.77);q=sp(cos(a),.56)
        pleat=.78*cos((10+style*2)*a)+.22*cos((20+style*4)*a)
        z=q*(front if q>0 else back)
        ring.append((p*(r+amp*pleat),y+bend*max(0,q)+hem*sin((10+style*2)*a),z+q*amp*pleat))
    return ring
loft(navy,[skirt(*row) for row in [
    (.492-[.064,0,.094,.032,.044,.116][style],.249,.484,.175,.012,-.008,.004),(.514,.257,.488,.181,.012,-.006,.004),
    (.586,.263,.478,.182,.012,.022,.004),(.622,.261,.445,.183,.012,.041),
    (.644,.238,.359,.185,.014,.05),(.659,.22,.248,.181,.01,.052),
    (.70,.196,.177,.166,.006,.038),(.761,.167,.151,.143,.002,.012),(.81,.153,.139,.13,0,0)]])
for y,r,f,a,b,c,mat,t in [(.492-[.064,0,.094,.032,.044,.116][style],.25,.485,.012,-.008,.004,ink,.004),(.516,.258,.489,.012,-.005,.004,blue,.0028)]:
    hose(mat,skirt(y,r,f,.184,a,b,c),t,6,True)

pivot('Waist',(0,.71,0),'BodyRoot')
# Silk blouse and open-cut cropped jacket, with curved princess seams.
rows=[(.785,.159,.138,.007),(.828,.154,.134,.009),(.86,.155,.131,.012),(.891,.16,.14,.012),(.932,.17,.151,.015),(.977,.186,.163,.019),(1.014,.194,.166,.021),(1.061,.2,.152,.018),(1.104,.207,.132,.012),(1.142,.221,.113,.008),(1.169,.201,.098,.006),(1.19,.145,.088,.001),(1.206,.074,.071,.001)]
def blouse(row,a,padding=0):
    y,r,d,z=row
    pleats=.004*cos(a*31+y*3)*max(0,cos(a))**6
    gather=.0024*cos(y*105+sin(a)*4)*max(0,1-abs(y-.86)*6)
    return ((r+padding+gather)*sin(a),y,z+(d+padding+pleats+gather)*cos(a))
loft(ivory,[[blouse(row,i*tau/64) for i in range(64)] for row in rows])
body(blush,[(1.157,0,.008,.082,.076),(1.205,0,.008,.066,.067),(1.264,0,.004,.061,.058),(1.337,0,.002,.069,.07)],32)
# Separate tailored fronts. The lapels, piping, leather cinch and chains
# share the same sampling grid to avoid gaps on the curved chest.
def inset(j):
    progress=j/12
    return [.093+.48*progress**3,.03+.91*progress**2,.046+.64*progress**4,
           .54-.41*sin(progress*pi),.25+.42*progress,.05+.88*progress**3][style]
def shell(j,s,u,pad=.015):
    return V(blouse(rows[j],s*(inset(j)*(1-u)+pi*u),pad))
for s in [-1,1]:
    outer=[[shell(j,s,k/32) for k in range(33)] for j in range(13)]
    lining=[[shell(j,s,k/32,.006) for k in range(32,-1,-1)] for j in range(13)]
    loft(navy,[o+l for o,l in zip(outer,lining)])
    for u,r,mat in [(0,.004,gold),(.026,.006,indigo),(.044,.0018,ivory),(.225,.002,ink)]:
        hose(mat,[shell(j,s,u,.017) for j in range(13)],r,7)
    for j in range(2,9,2):
        bead(gold,shell(j,s,.078,.019),.009)
    if style in (0,3,5):
        # Epaulettes and individual fine chains.
        ball(ink,(s*.185,1.163,.013),.097,.102,.029,22,11,rot=-s*.23)
        for k in range(5):
            x=.173+k*.017
            shaft(gold,(s*x,1.166-.004*k,.106),(s*x,1.123-.007*k,.114),.004)
        for k in range(2):
            hose(gold,[shell(9,s,.205*j/17,.027)+Y*(-(.029+k*.017)*sin(j*pi/17)) for j in range(18)],.0021,6)
    elif style in (1,4):
        # Light bolero with contrasting cuffs and stitched gathers.
        for j in range(2):
            hose(indigo if j else gold,[shell(7,s,.31*i/20,.027)+Y*(.024*j-.086*sin(i*pi/20)) for i in range(21)],.0042,6)
        for i in range(4):
            bead(blue,shell(7,s,.31*i/20,.029)+Y*(-.086*sin(i*pi/20)),.006)
    else:
        # Chest pockets with snap tabs.
        pocket=[shell(j,s,u,.032) for j,u in [(5,.093),(5,.238),(7,.238),(7,.093)]]
        plaque(ink,pocket,.009)
        hose(gold,pocket,.003,6,True)
        bead(blue,shell(7,s,.166,.041),.009)
    for j in range(2):
        hose(gold if not j else indigo,[shell(j,s,k/29,.019) for k in range(30)],.003,7)
# Navy belt and stepped buckle at the waist.
body(ink,[(.861,0,.012,.181,.159),(.89,0,.012,.183,.165),(.917,0,.013,.19,.167)],40)
for y,r,d in [(.865,.181,.161),(.914,.19,.168)]:rim(gold,(0,y,.012),r,d,.0026)
for j in [-1,1]:
    hose(gold,[(j*.04,.866,.181),(j*.04,.911,.181),(0,.911,.181),(0,.866,.181)],.003,7,True)
bead(blue,(0,.889,.182),.013)
# Sailor collar, ascot and two high collar silhouettes.
if style in (0,2,4):
    for s in [-1,1]:
        points=[(.016,1.085,.193),(.041,1.164,.169),(.073,1.215,.088),(.186,1.172,.112),(.105,1.08,.186)]
        collar=[(s*x,y,z) for x,y,z in points]
        plaque(indigo if style!=4 else ivory,collar,.009)
        hose(gold,collar,.0038,8,True)
    if style==2:
        for k in range(3):
            rim(indigo,(0,1.171+.022*k,.029),.138-.012*k,.107-.008*k,.023,Y,28)
else:
    body(indigo,[(1.151,0,.009,.121,.11),(1.187,0,.016,.114,.101),(1.237,0,.007,.083,.086)],28)
    rim(gold,(0,1.234,.007),.086,.088,.0035)
for s in [-1,1]:
    end=[.972,.948,1.004,1.017,.981,.939][style]
    tail=[(.006,1.114,.191),(.037,1.111,.196),(.079,end,.218),(.047,end+.013,.219),(.029,end-.014,.215)]
    strip=[(s*x,y,z) for x,y,z in tail]
    plaque(ink if style%2==0 else indigo,strip,.009)
    hose(gold,strip,.0022,6,True)
    if style in (1,4):
        ball(indigo if style==1 else navy,(s*.064,1.122,.187),.067,.028,.042,18,8,rot=.24*s,pow=.64)
        for k in [-1,1]:
            hose(gold,[(s*.015,1.114,.212),(s*.084,1.118+.023*k,.216),(s*.121,1.129+.031*k,.196)],.0023,6)
        for k in range(5):
            bead(blue,(s*(.022+.013*k),1.08-.029*k,.22),.006)
# Constellation insignia. Facet count identifies the seat.
rim(gold,(0,1.114,.21),.035,.035,.005,Z,32)
ball(ink,(0,1.114,.207),.034,.014,.034)
for k in range(style+4):
    a=tau*k/(style+4)
    shaft(gold,(.009*sin(a),1.114+.009*cos(a),.223),(.033*sin(a),1.114+.033*cos(a),.218),.004,8,.001)
bead(blue,(0,1.114,.225),.015)
# Tapered knit sleeves with elliptical cross-sections and diagonal bunching
# around the bends. The overlapping elbow and cuff hide the hinge cuts.
for s,side in [(-1,'R'),(1,'L')]:
    shoulder=(s*.216,1.14,.005)
    elbow=(s*.253,.837,.117)
    wrist=(s*.151,.868,.364)
    knuckle=(s*.123,.862,.438)
    pivot('Shoulder'+side,shoulder,'Waist')
    rows=[
        (1.192,.201,.003,.026,.028),(1.183,.213,.006,.052,.055),
        (1.161,.222,.007,.068,.078),(1.126,.232,.013,.08,.087),
        (1.088,.238,.026,.079,.082),(1.057,.241,.035,.073,.079),
        (1.019,.246,.043,.076,.078),(.992,.248,.059,.069,.077),
        (.964,.251,.073,.074,.078),(.942,.252,.08,.072,.075),
        (.916,.252,.092,.069,.072),(.894,.255,.099,.078,.077),
        (.875,.255,.109,.075,.078),(.851,.254,.115,.079,.079),
        (.817,.253,.117,.071,.072),(.791,.253,.116,.056,.056),(.776,.25,.116,.028,.028)]
    cloth=[]
    for j,(y,x,z,w,d) in enumerate(rows):
        ring=[]
        for i in range(28):
            a=i*tau/28
            fade=min(1,j/4,(len(rows)-j-1)/4)
            f=fade*(.003*sin(5*a+.7*j)+.002*cos(7*a-.5*j))
            ring.append((s*(x+(w+f)*sin(a)),y+fade*.014*sin(a+j*.58),z+(d+f)*cos(a)))
        cloth.append(ring)
    loft(navy,cloth)
    hose(indigo,[row[7] for row in cloth[1:13]],.0017,6)
    pivot('Elbow'+side,elbow,'Shoulder'+side)
    v=(V(wrist)-V(elbow)).normalized()
    a=Y.cross(v).normalized()
    b=v.cross(a).normalized()
    def sleeve(t,r,wrinkle=0):
        ring=[]
        for i in range(26):
            angle=tau*i/26
            rr=r+wrinkle*(.004*cos(5*angle+t*7)+.006*cos(3*angle-t*11))
            ring.append(lerp(elbow,wrist,t)+a*(rr*cos(angle))+b*(rr*.96*sin(angle))+v*(.016*wrinkle*sin(angle*2+t*8)))
        return ring
    loft(navy,[sleeve(t,r,f) for t,r,f in [
        (-.21,.035,0),(-.1,.063,0),(0,.076,.19),(.08,.079,.42),(.16,.072,.7),
        (.224,.08,.82),(.278,.081,.84),(.334,.075,.79),(.38,.08,.73),(.5,.075,.7),
        (.589,.069,.6),(.653,.067,.72),(.708,.063,.4),(.728,.067,.43),(.779,.064,.13),(.802,.049,0)]])
    loft(ink,[sleeve(.774,.053),sleeve(.799,.057),sleeve(.985,.048),sleeve(1.015,.046)])
    for i in range(26):
        shaft(navy,sleeve(.8,.057)[i],sleeve(1.006,.046)[i],.00155,5)
    for t,r in [(.827,.057),(.891,.054)]:
        loft(ivory,[sleeve(t,r+.0027),sleeve(t+.027,r+.0018)])
    pivot('Wrist'+side,wrist,'Elbow'+side)
    hose(skin,[(s*x,y,z) for x,y,z in [(.161,.864,.336),(.152,.868,.364),(.143,.866,.387),(.13,.865,.412),(.123,.862,.436),(.12,.855,.449)]],1,22,guide=X,
        taper=[(.029,.024),(.03,.022),(.036,.023),(.043,.024),(.043,.019),(.034,.014)])
    hose(skin,[(s*.136,.86,.389),(s*.098,.855,.406),(s*.077,.845,.427),(s*.064,.837,.45),(s*.061,.837,.454)],1,12,
        taper=[.018,.016,.012,.01,.006])
    ball(blush,(s*.067,.843,.447),.006,.008,.003,10,6)
    pivot('Fingers'+side,knuckle,'Wrist'+side)
    for j in range(4):
        x=.091+j*.0205
        shift=[-.015,-.011,-.007,-.003][j]
        dz=[.068,.076,.069,.053][j]
        r=[.0095,.0097,.0092,.0085][j]
        path=[(s*(x+shift*t),y,.438+t*dz) for t,y in [(-.13,.861),(.08,.861),(.45,.855),(.77,.844),(.943,.831),(1,.828),(1.045,.828)]]
        hose(skin,path,r,12,taper=[1.06,1.02,.976,.892,.841,.64,.31])
        ball(blush,(s*(x+shift*.9),.84,.438+.91*dz),.006,.008,.003,10,6)
        ball(skin,(s*x,.864,.438),r,.012,.012,10,6)

for (part,mat),(vs,fs) in data.items():
    label=part+'_'+mat.name.replace(' ','')
    geo=bpy.data.meshes.new(label)
    geo.from_pydata(vs,[],fs)
    bm=bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for edge in bm.edges:
        if edge.is_manifold and edge.calc_face_angle(0)>1.06: edge.smooth=False
    for face in bm.faces:face.smooth=True
    bm.to_mesh(geo);bm.free()
    geo.update()
    obj=bpy.data.objects.new(label,geo)
    geo.materials.append(mat)
    scene.collection.objects.link(obj)
    obj.parent=nodes[part][0]
    if geo.validate(): raise RuntimeError(label)
scene['character']=title
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animations=False,export_yup=True,export_lights=False,export_cameras=False)
with glb.open('rb') as f:
    f.seek(12);length=struct.unpack('<I',f.read(4))[0];f.seek(20);doc=json.loads(f.read(length))
prims=[p for m in doc['meshes'] for p in m['primitives']]
print('BODY',len(prims),'draws',sum(doc['accessors'][p['indices']]['count']//3 for p in prims),'tris',glb.stat().st_size)

