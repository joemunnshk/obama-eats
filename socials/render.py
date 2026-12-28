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


@lru_cache(None)
def coverage(serif,weight):
    return set(TTFont(BytesIO(face(serif,weight))).getBestCmap())


def block(d, value, box, size, color=INK, serif=True, weight=700):
    x,y,w,h = box
    for pt in range(size,15,-2):
        if all(ord(ch) in coverage(serif,weight) for ch in value):
            f = font(pt,serif,weight)
        else:
            family = 'Georgia' if serif else 'Arial'
            f = ImageFont.truetype(f'/System/Library/Fonts/Supplemental/{family} Bold.ttf',pt)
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
        # Keep the top-right corner free for Instagram's carousel counter.
        d.text((44,32),'Obama Eats',fill=ink,font=font(50,True,900),anchor='lt')
        d.line((385,32,385,79),accent,4)
        d.text((420,43),c['date'].upper(),fill=ink,font=font(31),anchor='lt')
        if i==1:
            im.paste(ImageOps.fit(photo,(1080,720)),(0,112))
            block(d,f"{m['city']}   /   {m['venue']}".upper(),(44,864,992,56),34,accent,False)
            block(d,c['title'],(44,930,992,280),100)
        else:
            d.line((44,112,1036,112),ink,3)
            label,body = [('The visit',c['hook']),('The order was:',c['payoff']),
                          (m['venue']+' · '+m['city'],c['end'])][i-2]
            block(d,label.upper(),(62,230,956,80),32,accent,False)
            if i==3:
                emoji=ImageFont.truetype('/System/Library/Fonts/Apple Color Emoji.ttc',64)
                step=min(185,760//len(c['foods']))
                for n,line in enumerate(c['foods']):
                    icon,item=line.split(' ',1)
                    top=368+n*step
                    d.text((62,top),icon,font=emoji,embedded_color=True)
                    block(d,item,(158,top,846,step-8),58,ink)
            else:
                block(d,body,(62,362,944,680 if i!=4 else 465),80,ink)
            if i==4:
                block(d,'More restaurant stops at obamaeats.com',(62,850,956,112),46,RED,False)
                block(d,'Source · '+m['sources'][0]['title'],(62,1040,956,148),30,INK,False,450)
        d.line((44,1198,1036,1198),accent,5)
        if i==1:
            block(d,c['photo'],(44,1224,824,57),25,ink,False,450)
            block(d,m['image']['credit'],(44,1286,824,60),24,ink,False)
            d.text((1036,1250),'OE',fill=RED,font=font(30,True),anchor='rt')
            im.save(folder/'x.png')
            d.rectangle((880,1210,1079,1349),fill=paper)
        else:
            block(d,'OBAMAEATS.COM',(44,1250,814,80),25,ink,False)
        d.text((1036,1250),f'0{i} / 04',fill=ink,font=font(25),anchor='rt')
        im.save(folder/f'ig-{i}.png')
    subprocess.run(['ffmpeg','-v','error','-framerate','1/6','-i',folder/'ig-%d.png',
                    '-vf','pad=1080:1920:0:285:color=0x14213d,fps=24','-c:v','libx264',
                    '-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',folder/'short.mp4'],check=True)
