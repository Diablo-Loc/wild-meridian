"""Original fictional scenic-route identifiers, with no copied signs/logos.

The only external design inspiration is the established white-on-brown
tourism sign convention. The four Vietnamese names are the game's own.
"""
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import math

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'dist/media/road'
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SUB=FONT.replace('-Bold','')
LABELS=[('ĐÈO GIÓ','ĐIỂM XUẤT PHÁT','mountain'),('BẾN SƯƠNG','BỜ HỒ • LỐI ĐI BỘ','lake'),
        ('RỪNG VÂN SAM','RỪNG CAO','fir'),('CỬA BẮC','ĐÈO CAO • NGẮM SAO','stars')]
BG='#75513a'
INK='#f4eed8'

def fit(text,maxwidth,start,font):
    while start>19:
        f=ImageFont.truetype(font,start)
        if f.getlength(text)<=maxwidth:return f
        start-=1
    return ImageFont.truetype(font,19)

def pictogram(d,key,cx,cy):
    p=lambda x,y:(cx+x,cy+y)
    if key=='mountain':
        d.line([p(-34,25),p(-11,-16),p(2,4),p(19,-28),p(37,25),p(-34,25)],fill=INK,width=5,joint='curve')
        d.line([p(6,-6),p(19,-28),p(29,-8)],fill=INK,width=4)
    elif key=='lake':
        d.line([p(-35,-4),p(-12,-29),p(2,-11),p(16,-24),p(34,-4)],fill=INK,width=5,joint='curve')
        for y in (8,23):
            pts=[p(x,y+math.sin(x/10)*3) for x in range(-35,36,3)]
            d.line(pts,fill=INK,width=4)
    elif key=='fir':
        for x,h in [(-20,40),(9,58),(27,28)]:
            y=25
            d.line([p(x,y-h),p(x-15,y-13),p(x-7,y-13),p(x-18,y-5),p(x+18,y-5),p(x+7,y-13),p(x+15,y-13),p(x,y-h)],fill=INK,width=4,joint='curve')
            d.line([p(x,y-5),p(x,y+3)],fill=INK,width=4)
    else:
        d.line([p(-35,23),p(-17,3),p(-4,18),p(14,-1),p(36,23)],fill=INK,width=4,joint='curve')
        for x,y,r in [(-17,-20,10),(16,-25,9),(30,-10,5)]:
            d.line([p(x-r,y),p(x+r,y)],fill=INK,width=3);d.line([p(x,y-r),p(x,y+r)],fill=INK,width=3)

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    atlas=Image.new('RGB',(1024,512),BG)
    for i,(name,kind,icon) in enumerate(LABELS):
        tile=Image.new('RGB',(512,256),BG)
        d=ImageDraw.Draw(tile)
        # Margin remains brown to avoid adjacent panel bleed at mip levels.
        d.rounded_rectangle((9,25,502,230),radius=15,fill=BG,outline=INK,width=6)
        d.rounded_rectangle((24,48,118,207),radius=9,outline='#cdb99b',width=3)
        pictogram(d,icon,71,128)
        f=fit(name,340,58,FONT);sub=fit(kind,340,28,SUB)
        d.text((137,110),name,font=f,fill=INK,anchor='lm',stroke_width=0)
        d.text((139,169),kind,font=sub,fill='#eee3cb',anchor='lm')
        for x in (17,494):
            for y in (33,222):d.ellipse((x-2,y-2,x+2,y+2),fill='#9c9487')
        atlas.paste(tile,(i%2*512,i//2*256))
    target=OUT/'scenic-signs.webp'
    atlas.save(target,'WEBP',quality=92,method=4)
    meta={'description':'Original fictional destination panels, Vietnamese game place names and/or original pictograms; rendered DejaVu Sans text, font not distributed.',
          'source_design_reference':'https://www.gov.uk/government/publications/know-your-traffic-signs/direction-signs-on-all-purpose-roads',
          'not_a_regulatory_sign':'Fictional game signage, no country-specific compliance claimed.',
          'names':[x[0] for x in LABELS],
          'files':[{'name':target.name,'size':target.stat().st_size,'sha256':hashlib.sha256(target.read_bytes()).hexdigest()}]}
    (OUT/'scenic-signs-provenance.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':
    main()
