from datetime import date
from functools import lru_cache
from io import BytesIO
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont, ImageOps
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
PAPER, INK, RED = '#f7f3ea', '#14213d', '#b22234'
TAGLINE = 'Eat where the 44th president ate.'


@lru_cache(None)
def face(serif, weight, italic=False):
    name = 'merriweather' if serif else 'public-sans'
    style = 'italic' if italic else 'normal'
    path = ROOT / f'node_modules/@fontsource-variable/{name}/files/{name}-latin-wght-{style}.woff2'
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


def wordmark(d, x, baseline, size, center=False, dark=False):
    obama = font(size, True, 900)
    eats = ImageFont.truetype(BytesIO(face(True, 700, True)), size)
    offset = obama.getlength('Obama ')
    if center:
        x -= (offset + eats.getlength('Eats')) / 2
    d.text((x, baseline), 'Obama', font=obama, fill=PAPER if dark else INK, anchor='ls')
    d.text((x+offset, baseline), 'Eats', font=eats, fill='#ff6474' if dark else RED, anchor='ls')


def branding(folder):
    for name,w,h,size in [('avatar',800,800,510),('x-banner',1500,500,132),('youtube-banner',2560,1440,150)]:
        im = Image.new('RGB',(w,h),PAPER)
        d = ImageDraw.Draw(im)
        if name=='avatar':
            d.text((400,370),'O',fill=INK,font=font(size,True,900),anchor='mm')
            d.line((208,600,592,600),RED,32)
        else:
            wordmark(d,w//2,h//2+8,size,center=True)
            d.text((w//2,h//2+87),TAGLINE,fill=INK,font=font(44,False,550),anchor='mm')
        im.save(folder/(name+'.png'))


def pinned(folder):
    photos = [('2016-05-23-bun-cha-huong-lien',.71,.44),
              ('2012-07-10-deb-s-ice-cream-deli',.25,.39),
              ('2011-05-23-ollie-hayes-pub',.17,.45),
              ('2012-07-05-kozy-corners',.38,.18)]
    for name,w,h in [('x',1600,1150),('instagram',1080,1350)]:
        im = Image.new('RGB',(w,h),PAPER)
        gap = round(w*.008)
        band = round(w*.18)
        row = (h-band)//2-2*gap
        for i,(slug,x,y) in enumerate(photos):
            split = round(w*(.59 if i<2 else .41))
            left,right = (gap,split-gap//2) if i%2==0 else (split+gap//2,w-gap)
            with Image.open(ROOT/'public/photos'/(slug+'.jpg')) as photo:
                crop=ImageOps.fit(ImageOps.exif_transpose(photo),(right-left,row),centering=(x,y))
                im.paste(crop,(left,gap if i<2 else h-gap-row))
        d=ImageDraw.Draw(im)
        for side in [-1,1]:
            pos=h//2+side*band//2
            d.line((gap,pos,w-gap,pos),RED,round(w*.0025))
            d.text((w//2+side*w*.37,h//2-w*.02),'2009' if side<0 else '2017',
                   font=font(round(w*.031)),fill=RED,anchor='mm')
        wordmark(d,w//2,h//2+round(w*.009),round(w*.087),center=True)
        d.text((w//2,h//2+w*.054),TAGLINE,font=font(round(w*.026),False,550),fill=INK,anchor='mm')
        im.save(folder/(name+'.png'))


def render(folder,m,c):
    with Image.open(ROOT/'public'/m['image']['local']) as source:
        photo = ImageOps.exif_transpose(source).convert('RGB')
    # Shift the pattern between weeks so an 18-meal rotation varies on repeat.
    days = (date.fromisoformat(c.get('edition','2026-12-28')) - date(2026,12,28)).days
    edition = (days + days // 14) % 3
    for i in range(1,5):
        dark = i==2 or (i==1 and edition==1)
        ink, paper, accent = (PAPER,INK,'#ff6474') if dark else (INK,PAPER,RED)
        im = Image.new('RGB',(1080,1350),paper)
        d = ImageDraw.Draw(im)
        # Keep the top-right corner free for Instagram's carousel counter.
        wordmark(d,44,76,52,dark=dark)
        d.line((390,32,390,79),accent,3)
        d.text((420,46),TAGLINE,fill=ink,font=font(29,False,550),anchor='lt')
        if i==1:
            im.paste(ImageOps.fit(photo,(1080,720)),(0,112))
            if m.get('stillOpen') is True:
                d.rounded_rectangle((40,743,259,805),31,fill=PAPER)
                d.ellipse((64,766,80,782),fill='#2f7d4f')
                d.text((94,773),'Still open',font=font(30),fill=INK,anchor='lm')
            if c['label'] != 'Obama Eats':
                d.rounded_rectangle((610,743,1040,805),31,fill=INK)
                d.text((825,773),c['label'],font=font(32),fill=PAPER,anchor='mm')
            title_first = edition == 2
            block(d,m['venue']+'  ·  '+m['city'],(44,1120 if title_first else 862,992,68),46,accent,False)
            block(d,c['title'],(44,863 if title_first else 941,992,249),90,ink)
        else:
            d.line((44,112,1036,112),ink,3)
            label,body = [(c['date'],c['hook']),('The order was:',c['payoff']),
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
                block(d,c['invite']+'  obamaeats.com',(62,850,956,112),46,RED,False)
                block(d,'Source · '+m['sources'][0]['title'],(62,1040,956,148),30,INK,False,450)
        d.line((44,1198,1036,1198),accent,5)
        if i==1:
            block(d,c['date']+'  ·  '+c['photo'],(44,1220,824,66),26,ink,False,550)
            block(d,m['image']['credit'],(44,1286,824,60),24,ink,False)
            im.save(folder/'x.png')
        else:
            block(d,'OBAMAEATS.COM',(44,1250,814,80),25,ink,False)
        d.text((1036,1250),f'0{i} / 04',fill=ink,font=font(25),anchor='rt')
        im.save(folder/f'ig-{i}.png')
    subprocess.run(['ffmpeg','-v','error','-framerate','1/6','-i',folder/'ig-%d.png',
                    '-vf','pad=1080:1920:0:285:color=0x14213d,fps=24','-c:v','libx264',
                    '-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',folder/'short.mp4'],check=True)
