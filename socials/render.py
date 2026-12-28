from functools import lru_cache
from io import BytesIO
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont, ImageOps
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
PAPER, INK, RED = '#f7f3ea', '#14213d', '#b3261e'


@lru_cache(None)
def face(serif, weight):
    name = 'merriweather' if serif else 'public-sans'
    path = ROOT / f'node_modules/@fontsource-variable/{name}/files/{name}-latin-wght-normal.woff2'
    font = TTFont(path)
    font.flavor = None
    font = instantiateVariableFont(font, {'wght':weight})
    buf = BytesIO()
    font.save(buf)
    return buf.getvalue()


@lru_cache(256)
def font(size, serif=False, weight=700):
    return ImageFont.truetype(BytesIO(face(serif,weight)), size)


def block(d, value, box, size, color=INK, serif=True, weight=700):
    x,y,w,h = box
    for pt in range(size,15,-2):
        f = font(pt,serif,weight)
        lines = ['']
        for word in value.split():
            line = (lines[-1]+' '+word).strip()
            if f.getlength(line)>w:
                lines.append(word)
            else:
                lines[-1] = line
        if len(lines)*pt*1.4<=h and all(f.getlength(l)<=w for l in lines):
            for i,line in enumerate(lines):
                d.text((x,y+round(i*pt*1.4)),line,font=f,fill=color,anchor='lt')
            return
    raise ValueError(value)


def branding(folder):
    for name,w,h,size in [('avatar',800,800,510),('x-banner',1500,500,132),('youtube-banner',2560,1440,150)]:
        im = Image.new('RGB',(w,h),PAPER)
        d = ImageDraw.Draw(im)
        d.text((w//2,h//2-30),'O' if name=='avatar' else 'Obama Eats',fill=INK,font=font(size,True,900),anchor='mm')
        span = 192 if name=='avatar' else 430
        y = h//2+(200 if name=='avatar' else 86)
        d.line((w//2-span,y,w//2+span,y),RED,32 if name=='avatar' else 9)
        if name!='avatar':
            d.text((w//2,y+48),'AN INDEPENDENT ARCHIVE     /     2009 – 2017',fill=INK,font=font(28),anchor='mm')
        im.save(folder/(name+'.png'))


def render(folder,m,c):
    with Image.open(ROOT/'public'/m['image']['local']) as source:
        photo = ImageOps.exif_transpose(source).convert('RGB')
    for i in range(1,5):
        dark = i==2
        ink, paper, accent = (PAPER,INK,'#ffab94') if dark else (INK,PAPER,RED)
        im = Image.new('RGB',(1080,1350),paper)
        d = ImageDraw.Draw(im)
        d.text((62,52),'Obama Eats',fill=ink,font=font(49,True,900),anchor='lt')
        d.text((1018,62),c['date'].upper(),fill=ink,font=font(28),anchor='rt')
        d.line((62,132,1018,132),ink,3)
        if i==1:
            im.paste(ImageOps.fit(photo,(956,610)),(62,165))
            block(d,c['photo'],(62,795,956,82),26,ink,False,450)
            block(d,f"{c['label']}   /   {m['meal']}   /   {m['city']}".upper(),(62,899,956,72),31,accent,False)
            block(d,m['venue'],(62,990,956,220),90)
        else:
            label,body = [('Menu notes',m['ordered']),('About the visit',m['note'] or m['sources'][0]['title']),
                          ('Explore the archive','What did Obama eat on your birthday?')][i-2]
            block(d,label.upper(),(62,230,956,80),32,accent,False)
            block(d,body,(62,362,944,680 if i!=4 else 465),80 if i!=3 else 53,ink)
            if i==4:
                block(d,'Look up a date at obamaeats.com',(62,850,956,112),46,RED,False)
                block(d,'Source · '+m['sources'][0]['title'],(62,1040,956,148),30,INK,False,450)
        d.line((62,1220,1018,1220),accent,5)
        block(d,m['image']['credit'] if i==1 else 'OBAMAEATS.COM',(62,1250,814,80),25,ink,False)
        d.text((1018,1250),f'0{i} / 04',fill=ink,font=font(25),anchor='rt')
        im.save(folder/f'ig-{i}.png')
        if i==1:
            d.rectangle((900,1240,1030,1340),fill=PAPER)
            d.text((1018,1250),'OE',fill=RED,font=font(28,True),anchor='rt')
            im.save(folder/'x.png')
    subprocess.run(['ffmpeg','-v','error','-framerate','1/6','-i',folder/'ig-%d.png',
                    '-vf','pad=1080:1920:0:285:color=0x14213d,fps=24','-c:v','libx264',
                    '-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',folder/'short.mp4'],check=True)
