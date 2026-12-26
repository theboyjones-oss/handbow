import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
S=float(sys.argv[1]) if len(sys.argv)>1 else 1; bad=0; k=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',n,x)
W="""window.where=t=>{const v=.9,A=1.9,a=1.6,T=v/a,L=2*A/v+T,n=Math.floor(t/L),s=t-n*L,d=n%2?-1:1;let x,u;if(s<T){x=-A+.5*a*s*s;u=a*s}else if(s<L-T){x=-A+.5*v*T+v*(s-T);u=v}else{const q=L-s;x=A-.5*a*q*q;u=a*q}return{x:x*d,v:u*d}};"""
with sync_playwright() as p:
    b,pg=chrome(p,s=S); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)"); E(W)
    pg.click('.dist [data-d="move"]'); time.sleep(3); pg.screenshot(path=f'/tmp/v{k}.png'); k+=1
    pg.click('#tch'); time.sleep(1.5); pg.screenshot(path=f'/tmp/v{k}.png'); k+=1; ok('top speed of the wind is halved',E("HB.wind.cap")==4); ok('says which round',E("document.querySelector('#far').textContent")=='Moving target, 25 metres')
    E("()=>{HB.wind.on=false;HB.wind.speed=0}")
    TF="((25-.9-.74)/58)"
    def shot(roll,lead,n,want,tol,pic=False):
        global k
        pg.wait_for_function("!HB.G.flying",timeout=60000)
        E("()=>{if(HB.G.scores.length>4){HB.G.scores=[]}}"); c=E("HB.G.scores.length")
        # the player follows the target with a steady lead, then opens the hand; the game hears about it 180 ms later
        E(f"()=>{{const G=HB.G;G.roll={roll};G.aims=[];Object.defineProperty(G,'yaw',{{get:()=>-Math.atan2(HB.scene.tx+{lead}*HB.scene.tv*{TF},25),set(){{}},configurable:true}});Object.defineProperty(G,'pitch',{{get:()=>Math.atan2(-.25,25),set(){{}},configurable:true}})}}"); time.sleep(.6)
        if pic: pg.screenshot(path=f'/tmp/v{k}.png'); k+=1
        E("HB.string.on.shoot({power:1,at:performance.now()-180})"); pg.wait_for_function(f"HB.G.scores.length>{c}",timeout=60000); r=E("HB.G.last"); ok(n,abs(r['x']-want)<tol,(round(r['x'],3),r['score'],E("document.querySelector('#call').textContent")))
        if pic: time.sleep(.9); pg.screenshot(path=f'/tmp/v{k}.png'); k+=1
    shot(1.4,1,'left to right, right amount ahead: gold',0,.05,True); shot(1.6,0,'aimed straight at it: lands behind',-.37,.06); shot(1.5,2,'too far ahead',.37,.06); shot(1.4+4.785,1,'on the way back, right amount ahead: gold',0,.05); shot(1.5+4.785,0,'on the way back, straight at it: lands behind',.37,.06,True)
    pg.wait_for_function("!HB.G.flying",timeout=60000); x=E("[HB.scene.mount.position.x,HB.scene.tx]"); ok('arrows ride with the target',abs(x[0]-x[1])<1e-6); ok('arrows stay for the round',E("HB.scene.mount.children.length")>=4)
    E("()=>{HB.G.scores=[8,7,6,9,5]}"); shot0=1; E("()=>{delete HB.G.yaw;HB.G.roll=1.4;HB.G.aims=[];Object.defineProperty(HB.G,'yaw',{get:()=>-Math.atan2(HB.scene.tx+HB.scene.tv*.403,25),set(){},configurable:true})}"); time.sleep(.6); E("HB.string.on.shoot({power:1,at:performance.now()-180})"); pg.wait_for_function("HB.G.mode=='end'",timeout=60000); time.sleep(.8); pg.screenshot(path=f'/tmp/v{k}.png'); k+=1; ok('own best score',E("JSON.parse(localStorage.hb_bests)")['move']>=44,E("localStorage.hb_bests"))
    pg.click('.dist [data-d="25"]'); pg.click('#re'); time.sleep(1.5); ok('back to a still target',E("[HB.scene.moving,HB.scene.tx,HB.scene.cart.visible,HB.wind.cap]")==[False,0,False,8]); pg.reload(); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); print([e for e in pg.errs],pg.out); b.close()
    b,pg=chrome(p,w=360,h=640,s=2); pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); pg.evaluate("HB.insets(24,16)"); pg.click('.dist [data-d="move"]'); time.sleep(3); pg.screenshot(path=f'/tmp/v{k}.png'); k+=1; b.close()
I=[Image.open(f'/tmp/v{i}.png').convert('RGB') for i in range(k)]; h=900; I=[x.resize((round(x.width*h/x.height),h)) for x in I]; o=Image.new('RGB',(sum(x.width for x in I),h)); q=0
for x in I: o.paste(x,(q,0)); q+=x.width
o.save('/tmp/look.jpg',quality=90); print('BAD' if bad else 'all fine')
