import sys,time,re,math; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
src=open('tests/app.py').read(); MOCK=re.search(r'MOCK=r"""(.*?)"""',src,re.S).group(1); exec(src[src.index('def q('):src.index('bad=0')])
S=float(sys.argv[1]) if len(sys.argv)>1 else 1
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',n,x)
with sync_playwright() as p:
    b,pg=chrome(p,s=S); E=pg.evaluate; pg.add_init_script(MOCK); pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)"); E(f"Q='{q(40,-12)}'"); k=0
    def snap(n): pg.screenshot(path=f'/tmp/d{n}.png')
    def fire(yaw,pitch,pull=1,pic=None):
        E(f"Q='{q(40+yaw,-12+pitch)}'"); n=E("HB.G.scores.length"); time.sleep(1.2); pg.mouse.move(200,300); pg.mouse.down(); pg.mouse.move(200,300+int(851*.32*pull)+2*(pull==1),steps=4); time.sleep(1.4)
        if pic: snap(pic)
        pg.mouse.up(); pg.wait_for_function(f"HB.G.scores.length>{n}",timeout=60000); r=E("HB.G.last"); pg.wait_for_function("!HB.G.flying",timeout=60000); return r
    for D in (10,25,50):
        pg.click(f'.dist [data-d="{D}"]'); time.sleep(1.2); snap(f'{D}h'); 
        if D==10: pg.click('#tch')
        else: pg.click('#re')
        time.sleep(1); g=E("document.querySelector('#far').textContent"); r=fire(0,0,1,f'{D}f'); ok(f'{D} m: straight at it is a 10',r['score']==10 and abs(r['x'])+abs(r['y'])<.004,(g,round(r['x'],4),round(r['y'],4)))
        t={10:3,25:1.6,50:1.1}[D]; r=fire(t,0); ok(f'{D} m: {t} degrees left',r['hit'] and r['x']<-.2,(round(r['x'],2),r['score'])); r=fire(0,t); ok(f'{D} m: {t} degrees up',r['hit'] and r['y']>.2,(round(r['y'],2),r['score']))
        r=fire(0,0,.94); ok(f'{D} m: just into full draw still counts as full',r['score']==10,r['score']); r=fire(0,0,.8); print('info ',D,'m at 80% draw:',round(r['y'],2) if r['hit'] else 'short'); r=fire(0,0,.5); print('info ',D,'m at half draw:',(round(r['y'],2),r['score']) if r['hit'] else 'short'); time.sleep(.6); ok('round ends',E("HB.G.mode")=='end'); snap(f'{D}e')
    ok('each distance keeps its own best',len(eval(E("ST.bests").replace('null','None')))==3,E("ST.bests")); pg.reload(); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); print(pg.errs,pg.out); b.close()
I=[Image.open(f'/tmp/d{D}{t}.png').convert('RGB') for D in (10,25,50) for t in 'hfe']; w,h=I[0].size; o=Image.new('RGB',(w*9,h)); [o.paste(x,(w*i,0)) for i,x in enumerate(I)]; o.resize((2520,round(2520*h/w/9))).save('/tmp/look.jpg',quality=90); print('BAD' if bad else 'all fine')
