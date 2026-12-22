"""產生心動週期圖（Wiggers diagram）SVG。示意圖：心率 75/min、一週期 800 ms，數值為教科書常見範圍。"""
import numpy as np, os
from scipy.interpolate import PchipInterpolator as P
W,H=760,640; X0,X1=70,740
x=lambda t:X0+(X1-X0)*t/800
t=np.linspace(0,800,401)
def path(ts,vs,y,cls):
    v=P(ts,vs)(t)
    return f'<path class="{cls}" d="M'+' L'.join(f'{x(a):.1f},{y(b):.1f}' for a,b in zip(t,v))+'"/>'
yp=lambda p:310-p*2.05      # 壓力 0-120 mmHg
yv=lambda v:470-(v-40)*1.3  # 容積 40-130 mL
ye=lambda e:535-e*34        # ECG
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-label="心動週期圖：左心室、主動脈、左心房壓力，左心室容積，心電圖與心音">']
ph=[0,100,150,260,400,480,600,800]
for i in range(7):
    if i%2==0:o.append(f'<rect class="band" x="{x(ph[i]):.1f}" y="40" width="{x(ph[i+1])-x(ph[i]):.1f}" height="560"/>')
for b in ph[1:-1]:o.append(f'<line class="grid" x1="{x(b):.1f}" x2="{x(b):.1f}" y1="40" y2="600"/>')
for p in(0,40,80,120):o.append(f'<text class="ax" x="60" y="{yp(p)+4:.1f}" text-anchor="end">{p}</text>')
for v in(50,120):o.append(f'<text class="ax" x="60" y="{yv(v)+4:.1f}" text-anchor="end">{v}</text>')
o.append('<text class="ax" x="8" y="34">壓力 mmHg</text><text class="ax" x="8" y="352">容積 mL</text><text class="ax" x="8" y="512">ECG</text><text class="ax" x="8" y="586">心音</text>')
o.append(path([0,50,100,125,150,200,250,330,400,430,480,540,600,800],[5,10,7,45,80,112,120,112,96,45,6,3,4,5],yp,'lv'))
o.append(path([0,100,150,205,255,330,398,412,430,480,600,800],[86,81,80,110,118,110,97,93,98,95,90,86],yp,'ao'))
o.append(path([0,50,100,125,160,300,400,480,540,600,800],[5,10,5,8,3,6,9,11,4,4,5],yp,'la'))
o.append(path([0,100,150,200,260,400,480,540,600,700,800],[108,120,120,96,68,50,50,82,98,104,108],yv,'vol'))
o.append(path([0,15,45,70,82,92,100,109,118,240,300,345,390,740,775,800],[.35,.2,0,0,-.12,.5,1.15,.3,-.22,0,.18,.4,0,0,.08,.35] if False else [.12,.2,.03,0,-.12,.5,1.15,.3,-.22,0,.18,.4,0,0,.06,.12],ye,'ecg'))
def sound(c,a,w):
    s=np.linspace(-w,w,41); y=580+a*np.sin(s/w*np.pi*4)*np.cos(s/w*np.pi/2)
    return '<path class="snd" d="M'+' L'.join(f'{x(c+q):.1f},{r:.1f}' for q,r in zip(s,y))+'"/>'
o.append(f'<line class="grid" x1="{X0}" x2="{X1}" y1="580" y2="580"/>')
o+= [sound(118,15,26),sound(412,13,20),sound(550,5,18)]
for a in range(0,801,200):o.append(f'<text class="ax" x="{x(a):.1f}" y="620" text-anchor="middle">{a}</text>')
o.append('<text class="ax" x="740" y="636" text-anchor="end">時間 ms</text></svg>')
open(os.path.join(os.path.dirname(__file__),'../data/cardiopulmonary/wiggers.svg'),'w').write('\n'.join(o))
