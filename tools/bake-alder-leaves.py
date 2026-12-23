"""Original stylised ovate leaf sprays. No external assets."""
from PIL import Image, ImageDraw
from pathlib import Path
import random, math
S=2
atlas=Image.new('RGBA',(512*S,256*S))
draw=ImageDraw.Draw(atlas)
for tile in range(2):
    rng=random.Random(7655+tile*973)
    def xy(x,y): return ((x+256*tile)*S,y*S)
    def line(points,fill,width=1):
        draw.line([xy(*p) for p in points],fill=fill,width=max(1,int(width*S)))
    def leaf(base,a,l,w):
        x,y=base; dx,dy=math.cos(a),math.sin(a); u,v=-dy,dx
        coords=[]
        for sign,seq in [(1,range(13)),(-1,reversed(range(13)))]:
            for i in seq:
                t=i/12; side=sign*w*(math.sin(math.pi*t)**.73)*(1-.20*t)*(1+.035*math.sin(i*7))
                coords.append(xy(x+dx*l*t+u*side,y+dy*l*t+v*side))
        g=rng.randint(91,137); shade=(int(g*.71),g,int(g*.49),255)
        draw.polygon(coords,fill=shade)
        half=[xy(x+dx*l*i/12,y+dy*l*i/12) for i in range(13)]+coords[:13][::-1]
        draw.polygon(half,fill=(int(g*.89),min(155,g+10),int(g*.59),255))
        line([(x,y),(x+dx*l*.89,y+dy*l*.89)],(int(g*.96),min(160,g+16),int(g*.68),235),.85)
        for t in (.28,.48,.68):
            cx=x+dx*l*t;cy=y+dy*l*t
            for s in [-1,1]:
                line([(cx,cy),(cx+dx*l*.13+u*w*s*.70,cy+dy*l*.13+v*w*s*.70)],(int(g*.77),min(173,g+14),int(g*.60),210),.42)
    line([(13,128),(96,127),(172,122),(243,130)],(113,104,68,255),2.6)
    for i in range(5):
        bx=34+i*39; by=128+rng.uniform(-5,5)
        for side in [-1,1]:
            ex=bx+30+rng.uniform(-8,8); ey=by+side*(63+rng.uniform(-15,15))
            line([(bx,by),(ex,ey)],(99,107,58,255),1.6)
            for t in (.22,.53,.85):
                base=(bx+(ex-bx)*t,by+(ey-by)*t)
                a=math.atan2(ey-by,ex-bx)+rng.uniform(-1.05,1.05)
                leaf(base,a,rng.uniform(27,44),rng.uniform(9,14))
    leaf((221,128),rng.uniform(-.3,.3),28,10)
atlas=atlas.resize((512,256),Image.Resampling.LANCZOS)
atlas.save(Path(__file__).resolve().parents[1]/'dist/media/alder/leaves.webp',quality=92,method=6,lossless=True)
