"""Blender 5.3 | Portrait and swept tresses for the studio maquette.
Built by crew.py.
All control points are authored in glTF coordinates, metres. +Z faces the lens.
"""
from pathlib import Path
from math import pi,tau,sin,cos,sqrt,exp,atan2
from functools import lru_cache
from collections import defaultdict
import json,struct,random
import bpy
from mathutils import Vector,Matrix

root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
random.seed(49+style)
shade0,shade1,shade2,ink,coat,night,edge,white,brass,signal,iris_hex=palette_hex
V=Vector
@lru_cache(None)
def col(s):
    return tuple(int(s[i:i+2],16) for i in [0,2,4])
def rgb(c):return col(c) if isinstance(c,str) else c
def mix(c,d,t):
    a,b=rgb(c),rgb(d);t=max(0,min(1,t))
    return tuple(a[j]+t*(b[j]-a[j]) for j in range(3))
def ramp(keys,t):
    for i,(k,c) in enumerate(keys[1:]):
        a,b=keys[i]
        if t<=k:return mix(b,c,(t-a)/(k-a))
    return rgb(keys[-1][1])
def sample(keys,t):
    n=len(keys)-1;t=max(0,min(t,n));i=min(n-1,int(t));u=t-i
    A,B,C,D=keys[max(0,i-1)],keys[i],keys[i+1],keys[min(i+2,n)]
    return tuple(.5*(2*b+u*((c-a)+u*((2*a-5*b+4*c-d)+u*(-a+3*b-3*c+d)))) for a,b,c,d in zip(A,B,C,D))
def spline(keys,n):
    return [sample(keys,i*(len(keys)-1)/n) for i in range(n+1)]
# All parts belonging to a single movable control share a mesh and its colour layer.
parts=defaultdict(lambda:[[],[],[]])
def grid(name,rows,closed=False,flip=False):
    points,faces,colors=parts[name]
    n=len(rows[0]);start=len(points)
    for j,row in enumerate(rows):
        for i,(p,c) in enumerate(row):
            points.append(tuple(p));colors.append(rgb(c))
            if j==0 or (i+1==n and not closed):continue
            a=start+(j-1)*n+i;b=start+(j-1)*n+(i+1)%n
            f=(a,b,b+n,a+n)
            faces.append(f[::-1] if flip else f)

def oval(name,p,r,c,n=24,m=14,rotation=None):
    rows=[]
    for j in range(m+1):
        v=(j/m-.5)*(pi-.001)
        def vert(a):
            local=V((r[0]*cos(v)*sin(a),r[1]*sin(v),r[2]*cos(v)*cos(a)))
            return (V(p)+(rotation@local if rotation else local), c if not callable(c) else c(a,v))
        rows.append([vert(i*tau/n) for i in range(n)])
    grid(name,rows,True)

def line(name,ctrl,c,n=18,m=8):
    pts=spline(ctrl,n);rows=[];basis=None
    for i,p in enumerate(pts):
        d=(V(pts[min(n,i+1)][:3])-V(pts[max(0,i-1)][:3])).normalized()
        if basis is None:basis=V((0,0,1)) if abs(d.z)<.9 else V((0,1,0))
        side=d.cross(basis).normalized();basis=side.cross(d)
        rows.append([(V(p[:3])+max(.00004,p[3])*(cos(j*tau/m)*basis+sin(j*tau/m)*side),c) for j in range(m)])
    grid(name,rows,True)

# Chin, cheek, brow and cranium profiles. z=0 is the rigid head pivot.
profile=[
 (-.268,.002,.147,.143),(-.263,.034,.157,.095),(-.247,.073,.167,.029),(-.22,.125,.178,-.052),
 (-.181,.172,.189,-.121),(-.14,.202,.199,-.156),(-.097,.224,.204,-.184),
 (-.051,.233,.202,-.207),(.003,.237,.206,-.226),(.052,.241,.215,-.232),
 (.108,.24,.217,-.229),(.171,.217,.195,-.214),(.224,.178,.163,-.176),(.26,.123,.104,-.135),
 (.29,.073,.058,-.088),(.3,.001,-.003,-.009)]
def at(y):
    i=next((j for j in range(len(profile)-1) if y<=profile[j+1][0]),len(profile)-2)
    f=(y-profile[i][0])/(profile[i+1][0]-profile[i][0])
    return sample(profile,i+f)[1:]
def bump(x,y):
    # Broad, delicate bridge, a softened animated nose and philtrum.
    return (.021*exp(-(x/.022)**2-((y+.113)/.021)**2)
            +.007*exp(-(x/.026)**2-((y+.077)/.055)**2)
            +.0028*exp(-(x/.058)**2-((y+.165)/.025)**2)
            +.004*exp(-((abs(x)-.128)/.064)**2-((y+.12)/.034)**2))
def depth(x,y):
    r,z,b=at(y)
    return b*.5+z*.5+(z-b)*.5*max(.0001,1-abs(x/r)**2.62)**.51 + bump(x,y)
def blush(x,y):
    x=abs(x)
    c=mix('ffe2d3','e8a897',.15*(x/.225)**2+.17*exp(-((y+.24)/.025)**2))
    c=mix(c,'ff8797',.39*exp(-((x-.138)/.061)**2-((y+.117)/.034)**2))
    c=mix(c,'ed9486',.31*exp(-(x/.025)**2-((y+.115)/.02)**2))
    c=mix(c,'ab555e',.36*exp(-((x-.12)/.08)**2-((y+.009)/.033)**2))
    c=mix(c,'f59b96',.21*exp(-(x/.047)**2-((y+.17)/.019)**2))
    return c
rows=[]
for j in range(91):
    y=sample(profile,j*(len(profile)-1)/90)[0]
    r,z,b=at(y);row=[]
    for k in range(128):
        a=tau*k/128;x=r*sin(a)
        f=depth(x,y) if cos(a)>=0 else (z+b)*.5+(z-b)*.5*cos(a)
        row.append(((x,y,f),blush(x,y)))
    rows.append(row)
grid('Porcelain',rows,True)
for s in (-1,1):
    oval('Porcelain',(s*.218,-.091,-.012),(.036,.065,.04),'ffcebb')
    oval('Porcelain',(s*.232,-.09,.006),(.021,.046,.023),'df988f')
# Face motifs are independent shells following the double curvature of the face.
def patch(name,side,ctrl,colr,z,n=30,rows=2,calc=depth):
    data=spline(ctrl,n)
    grid(name,[[((side*x,y+abs(r)*q,calc(x,y+abs(r)*q)+z),
         colr if not callable(colr) else colr(x,y+abs(r)*q,q)) for x,y,r in data]
         for q in [2*j/rows-1 for j in range(rows+1)]],flip=side<0)
def disc(name,s,x0,y0,w,h,c,z,calc=depth,n=36,m=6):
    grid(name,[[((s*x,y,calc(x,y)+z),c if not callable(c) else c(x,y,r))
         for i in range(n) for a in [tau*i/n] for x,y in [(x0+cos(a)*r*w,y0+sin(a)*r*h)]]
         for r in [.001+.999*j/m for j in range(m+1)]],True,flip=s>0)
def eyeZ(x,y):
    d=((x-.107)/.072)**2+((y+.055)/.047)**2
    return depth(x,y)+.002+.0072*(1-d*.67)
plum='391e36'
for s,suffix in [(-1,'L'),(1,'R')]:
    pupil='Pupil'+suffix
    patch('Brow',s,[(.043,.024,.0001),(.076,.041,.0032),(.115,.052,.0049),(.151,.049,.003),(.176,.041,.0001)],'50304b',.0032)
    patch('Brow',s,[(.046,-.025,.0001),(.071,-.007,.0012),(.107,.000,.0013),(.145,-.006,.0001)],'ba767b',.002)
    patch('EyeOpen',s,[(.043,-.066,.0001),(.057,-.057,.02),(.078,-.052,.034),(.11,-.05,.041),(.142,-.049,.033),(.162,-.048,.02),(.176,-.04,.0001)],
        lambda x,y,t:mix('fffaf2','b6a1bb',max(0,t-.32)*.93),.0004,46,14,eyeZ)
    def iris(x,y,r):
        g=ramp([(-.09,'fffabb'),(-.079,mix(iris_hex,'ffffff',.57)),(-.064,iris_hex),(-.045,mix(iris_hex,ink,.38)),(-.017,ink)],y)
        g=mix(g,'c4f9ff',exp(-((y+.076)/.009)**2)*.41)
        return mix(g,'202044',max(0,(r-.83)*7.3))
    disc(pupil,s,.104,-.051,.034,.038,iris,.0014,eyeZ,50,24)
    disc(pupil,s,.104,-.043,.015,.026,lambda x,y,r:mix('121334','3275ba',max(0,-y-.051)*41),.0025,eyeZ)
    disc(pupil,s,.104,-.044,.0065,.013,'120f2a',.003,eyeZ)
    for dx,y,r,c in [(-.014*s,-.032,.0089,'ffffff'),(.014*s,-.063,.0038,'deffff'),(-.008*s,-.075,.0031,'bdffff'),(.002,-.077,.002,'f5ffff')]:
        disc(pupil,s,.104+dx,y,r,r*1.1,c,.004,eyeZ,16,3)
    for i in range(6):
        a=i*.44+.49
        x=.104+cos(a)*.027;y=-.05-sin(a)*.031
        disc(pupil,s,x,y,.00155,.00175,'9be2ff',.0032,eyeZ,10,2)
    patch('EyeOpen',s,[(.041,-.066,.0001),(.056,-.039,.0028),(.08,-.019,.0058),(.114,-.01,.0078),(.147,-.014,.0078),(.174,-.033,.0078),(.196,-.021,.0001)],plum,.0048,48,3,eyeZ)
    patch('EyeOpen',s,[(.142,-.016,.004),(.168,-.025,.007),(.191,-.012,.0001)],plum,.0052,18,2,eyeZ)
    patch('EyeOpen',s,[(.158,-.023,.003),(.165,-.045,.0065),(.161,-.071,.0001)],plum,.0047,17,2,eyeZ)
    patch('EyeOpen',s,[(.123,-.092,.0001),(.149,-.081,.0016),(.165,-.065,.0028),(.173,-.041,.0026),(.175,-.034,.0002)],'713549',.0041,24,2,eyeZ)
    patch('EyeOpen',s,[(.13,-.009,.0001),(.145,-.007,.0025),(.153,.005,.0001)],plum,.006,16,2,eyeZ)
    patch('EyeClosed',s,[(.04,-.062,.0001),(.073,-.05,.0034),(.116,-.044,.0053),(.158,-.049,.006),(.179,-.042,.0001)],plum,.0037)
    patch('EyeClosed',s,[(.133,-.046,.003),(.158,-.054,.004),(.173,-.056,.0001)],plum,.0032)
    for j in range(3):
        x=.118+j*.014;y=-.109+j*.001
        patch('Brow',s,[(x,y-.005,.0001),(x+.004,y+.001,.0009),(x+.008,y+.006,.0001)],'ed9297',.0012,8)
disc('Brow',1,-.003,-.108,.003,.004,'fff8db',.001,depth,14,3)
patch('Brow',1,[(-.005,-.126,.0001),(.001,-.127,.0011),(.006,-.125,.0001)],'d88480',.001,12)
patch('MouthClosed',1,[(-.043,-.16,.0001),(-.028,-.167,.0017),(-.012,-.171,.0017),(0,-.172,.0012),(.02,-.169,.0018),(.043,-.158,.0001)],'934857',.0015,32)
patch('MouthOpen',1,[(-.044,-.154,.0001),(-.035,-.165,.009),(-.021,-.172,.018),(0,-.174,.021),(.021,-.172,.018),(.035,-.165,.009),(.044,-.154,.0001)],'89354d',.0015,34,8)
patch('MouthOpen',1,[(-.031,-.18,.0001),(-.02,-.182,.006),(0,-.183,.010),(.02,-.182,.006),(.031,-.18,.0001)],'ee8f96',.0022,24,4)
patch('MouthOpen',1,[(-.033,-.156,.0001),(0,-.157,.0026),(.033,-.156,.0001)],'fff8ec',.0024)

# Long tapered locks with lenticular cross-sections. Highlights are vertex paint
# travelling with each lock, not projected camera-facing cards.
palette=[(-.77,shade2),(-.32,mix(shade2,shade1,.35)),(-.13,shade1),(.22,mix(shade0,shade1,.69)),(.345,shade0)]
def strand(name,ctrl,facing=(0,0,1),shade=0,m=20,n=None,highlight=True):
    n=n or (len(ctrl)-1)*6
    path=spline(ctrl,n);ref=V(facing).normalized();rows=[]
    offset=random.uniform(.07,.4);gloss=random.uniform(.085,.137)
    last=None
    for i,(x,y,z,w,b) in enumerate(path):
        p=V((x,y,z))
        axis=(V(path[min(n,i+1)][:3])-V(path[max(i-1,0)][:3])).normalized()
        right=ref.cross(axis)
        if right.length<.12 and last is not None:right=last
        right.normalize()
        if last is not None and right.dot(last)<0:right=-right
        last=right
        normal=axis.cross(right)
        base=ramp(palette,y)
        base=mix(base,shade2,max(0,shade))
        base=mix(base,ink,max(0,-shade))
        def sampleLock(a):
            u=sin(a);v=cos(a)
            location=p+right*(u*max(.00012,w))+normal*(v*max(.00012,b)*(1-.10*u*u))
            c=mix(base,ink,.69*(1-abs(v))**1.4)
            c=mix(c,shade2,max(0,-u*.23)*abs(v)**.56)
            if highlight:
                bands=(.235*exp(-((u+.32)/.08)**2)+ .1*exp(-((u-.52)/.069)**2))
                ridge=.68*exp(-((y-gloss+.03*u*u+.013*sin(8*u+offset))/.018)**2)
                sheen=.15*exp(-((y+.604+.085*u)/.11)**2)
                c=mix(c,mix(shade2,'ffffff',.47),(ridge+sheen+bands)*abs(v)**1.5)
            return location,c
        rows.append([sampleLock(tau*k/m) for k in range(m)])
    grid(name,rows,True,True)
# Crown with high front hairline, deep nape and recessed hairline beneath bangs.
rows=[]
for i in range(29):
    t=i/28
    ring=[]
    for j in range(88):
        a=j*tau/88
        limit=2.155-.956*max(cos(a),0)**1.6+.304*max(-cos(a),0)
        b=limit*(1-t)+.001*t
        p=(.283*sin(b)*sin(a),.016+.311*cos(b),-.024+.297*sin(b)*cos(a))
        ring.append((p,mix(ramp(palette,p[1]),ink,.37)))
    rows.append(ring)
grid('Crown',rows,True)

# Sweep a comb of locks around the nape. Alternate tips and vary curl
# frequencies by station so the silhouettes read clearly from behind.
length=[.28,.38,.758,.45,.316,.73][style]
wave=[.015,.028,.008,.036,.046,.052][style]
for sign,suffix in [(-1,'L'),(1,'R')]:
    bank='Hair'+suffix
    for i in range(10):
        a=(i+.39)*.171
        end=length+.027*sin(i*1.72+sign*.43)-.037*(i/10)**2
        rad=.303+.016*sin(i*3.41)
        def back(theta,r,y,w,d):
            return (sign*r*sin(theta),y,-r*cos(theta)-.021,w,d)
        lock=[back(a,.043,.321,.021,.009),back(a,.196,.259,.049,.024),
              back(a,rad*.91,.15,.063,.039),back(a,rad,.015,.065,.039)]
        for j in range(1,9):
            f=j/8
            sweep=a+wave*(.65+f)*sin(f*9.8+.65*i)*2
            r=rad+wave*sin(f*8.5+.79*i)*f
            x=sign*r*sin(sweep)
            z=-r*cos(sweep)-.023
            if f*end>.224:
                # Keep the rear fall clear of shoulder and upper arm pivots.
                z=min(z,-.202*min(1,(f*end-.224)/.124)) if abs(x)<.31 else z
            if style==0:
                x*=1-.125*f*f
                z+=.052*f**4
            if style==4:x*=1+.12*f
            if style==5:x*=1+.23*f*f
            lock.append((x,-end*f,z,.06*(1-f**5)+.0006,.033*(1-f**4)+.0005))
        strand(bank,lock,(sign*sin(a),0,-cos(a)),.12*cos(i),m=14,n=38)
    # Fine taper curling under each cheek.
    for j in range(3):
        dw=j*.031
        x=.239+dw
        end=[.257,.342,.394,.284,.278,.358][style]+.04*sin(j*2.4)
        ctrl=[(.11,.283,.113,.019,.008),(.197,.203,.154-dw,.063,.029),
              (x,.067,.125-dw,.075,.035),(x+.007,-.064,.118-dw,.063,.032),
              (x-.011,-.161,.134-dw,.048,.028),
              (x-.055+wave*sin(j+style),-end*.84,.185-dw,.028,.014),
              (x-.065+.086*sin(style*2+j+sign),-end,.194-dw,.0006,.0005)]
        strand(bank,[(sign*x,y,z,w,d) for x,y,z,w,d in ctrl],(sign*.66,0,.74),.12-j*.14)
    # Brass crescent ear loops sit below the side locks.
    oval('Headset',(sign*.229,-.143,.163),(.012,.012,.009),brass,12,8)
    line('Headset',[(sign*.229,-.146,.163,.002),(sign*.239,-.18,.163,.002),(sign*.225,-.206,.165,.002)],brass)
    oval('Headset',(sign*.225,-.211,.166),(.009,.018,.01),signal,10,7)

# Radial fringe: parting, length, curl and side sweep are independent.
part=[.052,-.073,.021,-.101,.062,.094][style]
for j in range(9):
    k=j-4
    x=.058*k
    yend=.021+.019*cos(j*1.61+style)-.045*(abs(k)/4)**6
    if abs(k)==4:yend-=.042
    if k==0:yend=-.027+.025*cos(style)
    curl=.031*sin(.8*j+style*1.4)
    ctrl=[(part+.19*x,.303,.071,.021,.014),(part*.85+.47*x,.251,.181,.047,.022),
          (part*.52+.85*x,.159,.252-.077*(k/4)**2,.062,.032),
          (x+curl*.43,.075,.269-.084*(k/4)**2,.055,.027),
          (x+curl,yend+.027,.247-.083*(k/4)**2,.032,.016),
          (x+curl*1.1,yend,.236-.082*(k/4)**2,.0007,.0007)]
    strand('Fringe',ctrl,(x*2,0,1),.14*sin(j+style))
# Two tiny flyaways, anchored in the part.
for j in range(2):
    s=1 if style%2 else -1
    strand('Crest',[(part,.29,.026,.009,.007),(part+.027*s,.338,.018,.012,.009),
                    (part+s*.096,.363-j*.011,.009,.008,.006),
                    (part+s*.151,.329-j*.018,.015,.0006,.0003)])

def hoop(x,y,z,r,color=brass,w=.004):
    line('Headset',[(x+r*sin(a),y+r*cos(a),z,w) for a in [k*tau/20 for k in range(21)]],color,40,8)
def jewel(x,y,z,r,c):
    oval('Headset',(x,y,z),(r,r,.6*r),c,14,9)
    oval('Headset',(x-.23*r,y+.29*r,z+.53*r),(.18*r,.13*r,.085*r),'ffffec',9,5)
if style==0:
    # Sextant comb with rotating needle and an index arc.
    x,y,z=-.202,.095,.234
    jewel(x,y,z,.052,night)
    hoop(x,y,z+.008,.055,brass,.005)
    hoop(x,y,z+.019,.039,signal,.002)
    for i in range(12):
        a=tau*i/12
        jewel(x+.048*sin(a),y+.048*cos(a),z+.022,.004,brass)
    line('Headset',[(x-.022,y-.036,z+.033,.001),(x,y,z+.035,.009),(x+.025,y+.039,z+.034,.001)],brass)
    jewel(x,y,z+.046,.006,signal)
    for i in range(3):
        line('Headset',[(x-.024,y+.023,.234,.004),(x-.058,y+.061+i*.017,.217,.006),(-.299,y+.052+i*.027,.179,.001)],brass)
elif style==1:
    # Two independently ribbed coils, with long chains of opal beads.
    for s,suff in [(-1,'L'),(1,'R')]:
        for i in range(8):
            a=i*tau/8
            ctrl=[]
            for k in range(15):
                b=k*pi/14
                r=.091*sin(b)
                ctrl.append((s*(.251+r*sin(a+b*.59)),.209+.115*cos(b),-.081+r*cos(a+b*.59),.052*sin(b)+.011,.031))
            strand('Hair'+suff,ctrl,(s*sin(a),0,cos(a)),.09*cos(a),n=31,m=12)
        hoop(s*.26,.212,.039,.079,brass,.005)
        line('Headset',[(s*.31,.211,.038,.005),(s*.369,.096,.079,.003),(s*.356,-.196,.099,.003)],brass)
        for j in range(9):
            jewel(s*(.356+.014*sin(j*.41)),.074-.033*j,.106,.008+(j%3==0)*.006,[signal,white,brass][j%3])
elif style==2:
    # Twin amber surveying lenses worn above the bangs.
    for s in [-1,1]:
        x=s*.106
        jewel(x,.201,.263,.076,night)
        jewel(x,.202,.291,.062,'8c542f')
        hoop(x,.2,.289,.076,brass,.008)
        hoop(x,.2,.305,.061,signal,.0028)
        line('Headset',[(x-.045,.212,.319,.002),(x-.017,.241,.325,.007),(x+.019,.245,.32,.001)],white)
        line('Headset',[(s*.179,.208,.264,.017),(s*.225,.18,.163,.018),(s*.278,.141,.01,.017)],coat)
    line('Headset',[(-.03,.207,.291,.011),(0,.224,.29,.012),(.03,.207,.291,.011)],brass)
elif style==3:
    # Low tied side fall with a crescent brooch.
    for i in range(7):
        a=i*tau/7
        strand('HairR',[(.2,.074,-.171,.044,.023),(.309,-.034,-.103,.054,.032),
                       (.354+.063*sin(a),-.189,-.044+.07*cos(a),.062,.035),
                       (.327+.072*sin(a),-.328,-.066+.067*cos(a),.055,.029),
                       (.362+.066*sin(a),-.49,-.038+.052*cos(a),.043,.023),
                       (.404+.048*sin(a),-.555+.052*cos(a),-.089,.0008,.0006)],(sin(a),0,cos(a)),.16*cos(a))
    line('Headset',[(.233+.058*cos(a),.068+.058*sin(a),.242,.018*sin(pi*k/20)+.001) for k in range(21) for a in [1.11+4.14*k/20]],brass,34)
    jewel(.239,.067,.249,.017,signal)
    for j in range(3):
        x=.209+.041*j
        line('Headset',[(x,.021,.233,.002),(x+.013,-.029,.204,.002),(x,-.063-.036*j,.199,.002)],brass)
        jewel(x,-.066-.036*j,.2,.009,white)
elif style==4:
    # Crimson woven band and rolled ends.
    for off,r,c in [(0,.025,coat),(.019,.003,brass),(-.019,.003,brass)]:
        line('Headset',[(.305*sin(a),.009+.343*cos(a),.036+off,r) for a in [-1.48+2.96*k/26 for k in range(27)]],c,44)
    for i in range(2):
        x=.189+.044*i
        oval('Bow',(x,.258-i*.033,.128),(.031,.094,.04),coat,18,12,Matrix.Rotation(-.72-i*.52,3,'Z'))
    jewel(.176,.239,.184,.024,brass)
    jewel(.176,.239,.198,.016,signal)
    for s in [-1,1]:
        for i in range(2):
            strand('HairL' if s<0 else 'HairR',[(s*(.248+.039*cos(a)),.002-.027*a-i*.052,.127+.04*sin(a),.028*(1-j/24)+.001,.012) for j in range(25) for a in [j*.4]],n=56,m=12)
else:
    # Three hammered feather vanes mounted on a right temple brooch.
    for i in range(3):
        x,y,z=.196,.098,.25
        end=V((.277+i*.049,.298-i*.061,.209))
        origin=V((x,y,z))
        direction=(end-origin).normalized()
        cross=direction.cross(V((0,0,1))).normalized()
        line('Headset',[(*origin,.005),(*origin.lerp(end,.5),.004),(*end,.001)],brass)
        for j in range(9):
            mid=origin.lerp(end,.091*j)
            for s in [-1,1]:
                tip=mid+cross*s*.022*sin(.24+j*pi/10)+direction*.045
                line('Headset',[(*mid,.006),(*tip,.001)],brass if j%2 else white,5,6)
    jewel(.196,.098,.25,.031,brass)
    jewel(.196,.098,.269,.021,signal)

# One glTF primitive for each controllable head part.
materials={}
def finish(label,roughness,metallic=0):
    mat=bpy.data.materials.new(label)
    if not mat.node_tree:mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=roughness
    bsdf.inputs['Metallic'].default_value=metallic
    bsdf.inputs['Specular IOR Level'].default_value=.24
    att=mat.node_tree.nodes.new('ShaderNodeVertexColor');att.layer_name='Color';att.location=(-750,225)
    mat.node_tree.links.new(att.outputs['Color'],bsdf.inputs['Base Color'])
    mat.use_backface_culling=False
    materials[label]=mat
    return mat
skin=finish('PetalSkin',.72)
hair=finish('Silk',.51)
inkmat=finish('PortraitPaint',.69)
softmetal=finish('Enamel',.34,.29)
glass=finish('AzureGlass',.38)
def objectFor(name,geo=None):
    obj=bpy.data.objects.new(name,geo);bpy.context.scene.collection.objects.link(obj);return obj
opened=objectFor('EyeOpen')
for name,(vertices,faces,colors) in parts.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y,z in vertices],[],faces)
    mesh.update()
    if mesh.validate(verbose=True):raise ValueError(name)
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
    attr.data.foreach_set('color_srgb',[k for c in colors for k in (c[0]/255,c[1]/255,c[2]/255,1.)])
    paint=hair if name in ('HairL','HairR','Fringe','Crown','Crest') else skin if name=='Porcelain' else softmetal if name=='Headset' else glass if name.startswith('Pupil') else inkmat
    mesh.materials.append(paint)
    obj=objectFor('Eyeliner' if name=='EyeOpen' else name,mesh)
    if name=='EyeOpen' or name.startswith('Pupil'):obj.parent=opened
    if name in ('EyeClosed','MouthClosed'):
        obj.hide_viewport=True;obj.hide_render=True
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_animations=False,export_vertex_color='ACTIVE')
data=glb.read_bytes()
doc=json.loads(data[20:20+struct.unpack('<I',data[12:16])[0]])
print('MODEL',len(data),[n['name'] for n in doc['nodes']],sum(doc['accessors'][p['indices']]['count']//3 for m in doc['meshes'] for p in m['primitives']))
assert all('COLOR_0' in p['attributes'] for m in doc['meshes'] for p in m['primitives'])
assert {'EyeOpen','EyeClosed','MouthOpen','MouthClosed','HairL','HairR','PupilL','PupilR'}.issubset(n['name'] for n in doc['nodes'])
