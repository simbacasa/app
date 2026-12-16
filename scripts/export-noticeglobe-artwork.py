from pathlib import Path
from PIL import Image, ImageDraw, ImageOps
import json
import zlib
import sys

if len(sys.argv) != 3:
    raise SystemExit("Usage: export-noticeglobe-artwork.py SCENES_JSON OUTPUT_PDF")
manifest = json.loads(Path(sys.argv[1]).read_text())
output = Path(sys.argv[2])
scenes = manifest["scenes"]
scene_size = (manifest["width"], manifest["height"])
sprite_size = (manifest["lionSize"]["width"], manifest["lionSize"]["height"])
repo = Path(__file__).resolve().parents[1]
atlas = Image.open(repo / "public/brand/mascot/lion-approved.png").convert("RGBA")
lion = ImageOps.mirror(atlas.crop((80, 26, 120, 52)).resize(sprite_size, Image.Resampling.NEAREST))
W,H=1200,840
ink='#004b4b'
paper='#f7eddd'
teal='#a4c7bd'
mute='#49625b'
gold='#d4a554'
border='#8faea0'
sections=['Day and night','Spring','Summer','Autumn','Winter']
countries=[('Europe','DE FR GB NL DK PT ES AT IT IS'),('Asia','TR JP TH ID KR SG IN'),('Africa','MA ZA SN KE'),('North America','US MX CA'),('South America','BR AR PE CL'),('Oceania','AU NZ')]

def encode(value):
    return str(value).encode('cp1252').replace(b'\\',b'\\\\').replace(b'(',b'\\(').replace(b')',b'\\)')

def pdf_string(value):
    return b'('+encode(value)+b')'

def rgb(color):
    return ' '.join(f'{int(color[i:i+2],16)/255:.4f}' for i in [1,3,5])

class PDF:
    def __init__(self):
        self.objects=[]
    def add(self,value=b''):
        self.objects.append(value.encode() if isinstance(value,str) else value)
        return len(self.objects)
    def replace(self,index,value):
        self.objects[index-1]=value.encode() if isinstance(value,str) else value
    def stream(self,attributes,data):
        packed=zlib.compress(data,8)
        return self.add(f'<< {attributes} /Filter /FlateDecode /Length {len(packed)} >>\nstream\n'.encode()+packed+b'\nendstream')
    def image(self,image):
        return self.stream(f'/Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /BitsPerComponent 8 /Interpolate false /Width {image.width} /Height {image.height}',image.convert('RGB').tobytes())
    def save(self,path,root,info):
        data=bytearray(b'%PDF-1.6\n%\xe2\xe3\xcf\xd3\n')
        offsets=[0]
        for i,obj in enumerate(self.objects,1):
            offsets.append(len(data))
            data.extend(f'{i} 0 obj\n'.encode()+obj+b'\nendobj\n')
        xref=len(data)
        data.extend(f'xref\n0 {len(offsets)}\n0000000000 65535 f \n'.encode())
        for offset in offsets[1:]:
            data.extend(f'{offset:010d} 00000 n \n'.encode())
        data.extend(f'trailer\n<< /Size {len(offsets)} /Root {root} 0 R /Info {info} 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode())
        path.write_bytes(data)

pdf=PDF()
root,pages_root,outlines=pdf.add(),pdf.add(),pdf.add()
fonts={f:pdf.add(f'<< /Type /Font /Subtype /Type1 /BaseFont /{base} /Encoding /WinAnsiEncoding >>') for f,base in [('F1','Helvetica'),('F2','Times-Bold'),('F3','Helvetica-Bold')]}
all_pages=[]

class Page:
    def __init__(self):
        self.ops=[]
        self.images=[]
        self.rect(0,0,W,H,paper)
    def rect(self,x,y,w,h,fill):
        self.ops.append(f'{rgb(fill)} rg {x} {H-y-h} {w} {h} re f\n'.encode())
    def text(self,x,y,s,size=13,font='F1',color=ink):
        self.ops.append(f'BT /{font} {size} Tf {rgb(color)} rg 1 0 0 1 {x} {H-y} Tm '.encode()+pdf_string(s)+b' Tj ET\n')
    def picture(self,frame,x,y,w,ref=None):
        h=w/3
        self.rect(x-1,y-1,w+2,h+2,border)
        image_ref=ref or pdf.image(raster(frame))
        self.images.append(image_ref)
        self.ops.append(f'q {w} 0 0 {h:g} {x} {H-y-h:g} cm /I{len(self.images)} Do Q\n'.encode())
    def finish(self):
        content=pdf.stream('',b''.join(self.ops))
        f=' '.join(f'/{name} {value} 0 R' for name,value in fonts.items())
        xs=' '.join(f'/I{i} {ref} 0 R' for i,ref in enumerate(self.images,1))
        obj=pdf.add(f'<< /Type /Page /Parent {pages_root} 0 R /MediaBox [0 0 {W} {H}] /Resources << /Font << {f} >> /XObject << {xs} >> >> /Contents {content} 0 R >>')
        all_pages.append(obj)
        return obj

def raster(frame):
    image=Image.new('RGBA',scene_size)
    draw=ImageDraw.Draw(image)
    for x,y,w,h,color in frame['rectangles']:
        if w==0 or h==0: continue
        x1,x2=sorted((x,x+w)); y1,y2=sorted((y,y+h))
        x1,y1,x2,y2=round(x1),round(y1),round(x2),round(y2)
        if x1<x2 and y1<y2: draw.rectangle((x1,y1,x2-1,y2-1),fill=color)
    image.alpha_composite(lion,(frame['lionX'],frame['lionY']))
    return image

def footer(page,number):
    page.rect(56,805,1088,1,border)
    page.text(56,823,'SIMBACASA  /  THE LIVING NOTICEGLOBE',9,'F3',mute)
    page.text(1019,823,'ARTWORK REVIEW  /  '+str(number).zfill(2),9,'F3',mute)

cover=Page()
cover.rect(0,0,W,16,teal)
cover.text(57,67,'SIMBACASA  /  ARTWORK REVIEW',15,'F3')
cover.text(56,159,'The Living NoticeGlobe',70,'F2')
cover.text(59,203,'All 35 featured destinations in daylight, after dark and across the seasons',22,'F1',mute)
cover.rect(59,231,96,3,gold)
by_name={s['name']:s for s in scenes}
for k,(name,section,night) in enumerate([('Amsterdam',1,0),('Mumbai',2,1),('Cape Town',3,0),('Reykjavík',4,1)]):
    x=59+(k%2)*555
    y=286+(k//2)*229
    scene=by_name[name]
    cover.picture(scene['periods'][section]['frames'][night],x,y,540)
    cover.text(x,y+204,name,18,'F2')
    cover.text(x+155,y+203,f'{sections[section]}  /  '+('Nighttime' if night else 'Daytime'),12,'F1',mute)
footer(cover,1)
cover_obj=cover.finish()

index=Page()
index.rect(0,0,W,16,teal)
index.text(57,63,'SIMBACASA  /  ARTWORK REVIEW',13,'F3')
index.text(56,116,'Destinations and seasonal comparisons',45,'F2')
index.text(57,154,'Daytime and nighttime appear side by side for every destination.',17,'F1',mute)
index.text(57,183,'Seasonal sheets use representative local months, with Southern Hemisphere seasons reversed.',15,'F1',mute)
index.text(57,205,'Tropical and dry-climate locations use their illustrated local palettes. Scenes do not represent live weather.',15,'F1',mute)
index.rect(57,233,1086,1,border)
for i,(section,start) in enumerate(zip(sections,[3,10,17,24,31])):
    x=57+i*220
    index.text(x,266,section,22,'F2')
    index.text(x,287,'Pages '+str(start)+'–'+str(start+6),12,'F1',mute)
for i,(label,codes) in enumerate(countries):
    x=57+(i%3)*367
    y=342+(i//3)*290
    index.text(x,y,label,23,'F2')
    items=[s['name'] for s in scenes if s['code'] in codes.split()]
    for j,item in enumerate(items):
        col=j//8
        index.text(x+col*155,y+29+(j%8)*23,item,15,'F1')
index.text(57,766,'This edition uses the 270 x 90 scene grid with native artwork details from the live renderer.',13,'F1',mute)
footer(index,2)
index_obj=index.finish()

bookmarks=[('Cover',cover_obj),('Destinations and contents',index_obj)]
for i,section in enumerate(sections):
    for sheet in range(7):
        page=Page()
        page.rect(0,0,W,12,teal)
        page.text(56,37,'SIMBACASA  /  NOTICEGLOBE POSTCARDS',10,'F3',mute)
        page.text(55,77,section,40,'F2')
        page.text(935,71,f'DESTINATIONS {sheet*5+1:02d}–{sheet*5+5:02d} OF 35',11,'F3',mute)
        page.text(295,94,'DAYTIME',11,'F3')
        page.text(724,94,'NIGHTTIME',11,'F3')
        for row,scene in enumerate(scenes[sheet*5:(sheet+1)*5]):
            y=107+row*138
            period=scene['periods'][i]
            page.rect(56,y+5,3,49,gold)
            page.text(68,y+22,scene['name'],26,'F2')
            page.text(69,y+44,scene['country'],13,'F1',mute)
            if i:
                page.text(69,y+71,period['month']+'  /  '+period['label'],11,'F1',mute)
            else:
                page.text(69,y+71,'270 x 90 scene grid',11,'F1',mute)
            page.picture(period['frames'][0],295,y,384)
            page.picture(period['frames'][1],724,y,384)
        footer(page,3+i*7+sheet)
        page_obj=page.finish()
        if sheet==0:
            bookmarks.append((section,page_obj))

links=[pdf.add() for _ in bookmarks]
for i,(label,page_object) in enumerate(bookmarks):
    prev=f' /Prev {links[i-1]} 0 R' if i else ''
    nxt=f' /Next {links[i+1]} 0 R' if i+1<len(links) else ''
    pdf.replace(links[i], b'<< /Title '+pdf_string(label)+f' /Parent {outlines} 0 R /Dest [{page_object} 0 R /Fit]{prev}{nxt} >>'.encode())
pdf.replace(outlines,f'<< /Type /Outlines /First {links[0]} 0 R /Last {links[-1]} 0 R /Count {len(links)} >>')
pdf.replace(pages_root,f'<< /Type /Pages /Count {len(all_pages)} /Kids [{" ".join(str(p)+" 0 R" for p in all_pages)}] >>')
pdf.replace(root,f'<< /Type /Catalog /Pages {pages_root} 0 R /Outlines {outlines} 0 R >>')
info=pdf.add(b'<< /Title '+pdf_string('SimbaCasa - The Living NoticeGlobe')+b' /Subject '+pdf_string('35 featured destinations in day, night and four seasonal comparisons')+b' /Author (SimbaCasa) >>')
pdf.save(output,root,info)
assert len(all_pages)==37
