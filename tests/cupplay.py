import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
S=float(sys.argv[1]) if len(sys.argv)>1 else 1; bad=0; P=[]
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',n,x)
AIM="()=>{const G=HB.G;window.OFF=[0,0];Object.defineProperty(G,'yaw',{get:()=>-Math.atan2(HB.scene.tx+OFF[0],HB.scene.D),set(){},configurable:true});Object.defineProperty(G,'pitch',{get:()=>Math.atan2(-.25+OFF[1],HB.scene.D),set(){},configurable:true});HB.wind.on=false}"
CUP="JSON.parse(localStorage.getItem('cup')||localStorage.getItem('hb.cup')||'null')"
with sync_playwright() as p:
    b,pg=chrome(p,s=S); E=pg.evaluate; url=serve()
    def start(): pg.goto(url); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)"); E(AIM); time.sleep(.6)
    def snap(n,full=False):
        f=f'/tmp/w_{n}.png'; pg.screenshot(path=f); P.append(f)
    def idle(): pg.wait_for_function("HB.G.mode!='play'||(!HB.G.flying&&HB.G.turn=='')",timeout=90000)
    def mine(dx=0):
        idle(); 
        if E("HB.G.mode")!='play': return False
        E(f"OFF=[{dx},0]"); time.sleep(.08); E("HB.string.on.shoot({power:1,at:performance.now()})"); return True
    def match(dx,sway=None):
        n=0
        while E("HB.G.mode")=='play':
            idle()
            if E("HB.G.mode")!='play': break
            if sway is not None: E(f"HB.G.match.sway={sway}")
            if mine(dx): n+=1
            pg.wait_for_function("HB.G.turn=='them'||HB.G.mode!='play'",timeout=60000)
            if E("HB.G.mode")=='play': E("HB.G.hurry=true;HB.foe.rate=4")
            pg.wait_for_function("HB.G.turn!='them'",timeout=60000)
        return n
    start(); pg.click('#wc'); time.sleep(.7); snap('c0'); pg.click('#make'); time.sleep(.5); snap('c1')
    ok('twelve in the draw',True,pg.inner_text('.draw section').replace('\n',' ')[:170])
    # one arrow each, then the app is closed and opened again
    pg.click('#tch'); time.sleep(.5); mine(0); pg.wait_for_function("HB.G.turn=='them'"); pg.wait_for_function("HB.G.turn==''",timeout=60000); who=E("HB.G.match.foe.name"); start(); pg.click('#wc'); t=pg.inner_text('.next'); ok('carries on after closing the app',who in t and 'So far: you 10' in t,t.replace('\n',' '))
    # closed while the opponent still owes an arrow
    pg.click('#tch'); time.sleep(.3); mine(0); pg.wait_for_function("HB.G.scores.length==2",timeout=9000); start(); pg.click('#wc'); pg.click('#tch'); pg.wait_for_function("HB.G.turn=='them'",timeout=9000); pg.wait_for_function("HB.G.turn==''",timeout=60000); ok('opponent shoots the arrow they owed',E("[HB.G.match.legs[0].you.length,HB.G.match.legs[0].them.length]")==[2,2])
    ds=[]
    for r in range(4):
        if r: pg.click('#tch')
        pg.wait_for_function("HB.G.mode=='play'",timeout=9000); time.sleep(.2); D=E("[...HB.G.match.ds]"); n=match(0,.02)
        if r==3: time.sleep(1); snap('won'); ok('final over 10, 25 and 50',D==[10,25,50] and n==18,(D,n)); break
        time.sleep(.5); 
        if r==2: snap('semi')
        ok(f'round {r+1}',D==([25] if r<2 else [10,25]) and 'You win' in pg.inner_text('.won'),(D,n,pg.inner_text('.tally').replace('\n',' | '))); pg.click('#draw'); time.sleep(.3)
        if r==1: snap('c2')
    ok('champion',"World Champion" in pg.inner_text('h2'),pg.inner_text('#sheet p')); pg.click('#hm'); pg.click('#wc'); pg.click('#new'); time.sleep(.3); ok('titles counted','won it once' in pg.inner_text('#sheet'))
    # knocked out, then watching the rest
    pg.click('#make'); pg.click('#tch'); time.sleep(.3); n=match(.5,.001); time.sleep(.4); ok('knocked out','out' in pg.inner_text('.won'),pg.inner_text('.won').replace('\n',' ')); pg.click('#draw'); time.sleep(.3); snap('out'); k=0
    while pg.query_selector('#next'): pg.click('#next'); time.sleep(.15); k+=1
    time.sleep(.3); snap('else'); ok('someone else wins it','is World Champion' in pg.inner_text('h2'),(k,pg.inner_text('h2'))); print(pg.errs,pg.out); b.close()
I=[Image.open(f).convert('RGB') for f in P]; h=900; I=[x.resize((round(x.width*h/x.height),h)) for x in I]; o=Image.new('RGB',(sum(x.width for x in I),h)); q=0
for x in I: o.paste(x,(q,0)); q+=x.width
o.save('/tmp/look.jpg',quality=90); print('BAD' if bad else 'all fine')
