import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
P=[]
with sync_playwright() as p:
    b,pg=chrome(p,sys.argv[1],w=360,h=640,s=1.5); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(24,16);HB.wind.on=false")
    def snap(n): pg.screenshot(path=f'/tmp/s_{n}.png'); P.append(f'/tmp/s_{n}.png')
    time.sleep(1); snap('home'); pg.click('#vs'); time.sleep(.6); snap('foes'); pg.click('#foes [data-n="Joost Bakker"]'); print(pg.inner_text('#who')); pg.click('#go'); t0=time.time(); got=set()
    while time.time()-t0<150 and E("HB.G.mode")!='end':
        s=E("[HB.G.mode,HB.G.turn,HB.G.close,HB.string.state,HB.G.scores.length]")
        for n,c in (('them',s[1]=='them' and E("HB.foe.t")>1.1 and not s[2]),('held',s[3]=='held' and s[1]==''),('hint',s[0]=='play' and s[1]=='' and s[3]=='away' and s[4]>=1 and not E("HB.G.flying"))):
            if c and n not in got: got.add(n); snap(n)
        time.sleep(.05)
    time.sleep(.6); snap('end'); print(E("[HB.G.mode,HB.G.scores]"),pg.inner_text('#sheet').replace('\n',' | '),pg.errs,pg.out); pg.click('#hm'); pg.click('#wc'); time.sleep(.5); snap('cup'); pg.click('#make'); time.sleep(.4); snap('draw'); b.close()
I=[Image.open(f).convert('RGB') for f in P]; w=sum(x.width for x in I); o=Image.new('RGB',(w,960)); q=0
for x in I: o.paste(x,(q,0)); q+=x.width
o.save('/tmp/look.jpg',quality=90)
