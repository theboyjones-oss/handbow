import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
S=float(sys.argv[1]) if len(sys.argv)>1 else 1; bad=0; P=[]
R={'move10':(10,1.2,1.6),'move':(25,.9,1.9),'move50':(50,.6,2.0)}
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',n,x)
with sync_playwright() as p:
    b,pg=chrome(p,s=S); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)")
    def snap(n): pg.screenshot(path=f'/tmp/v_{n}.png'); P.append(f'/tmp/v_{n}.png')
    first=True
    for K,(D,v,span) in R.items():
        T=(D-.9-.74)/58; leg=2*span/v+v/1.6; mid=leg*.45; lead=round(v*T,3)
        if first: pg.click(f'.dist [data-d="{K}"]'); time.sleep(3); snap(K+'h'); pg.click('#tch')
        else: pg.click(f'.dist [data-d="{K}"]'); pg.click('#re')
        first=False; time.sleep(1); E("()=>{HB.wind.on=false;HB.wind.speed=0}"); ok(f'{D} m: named',E("document.querySelector('#far').textContent")==f'Moving target, {D} metres' and E("HB.wind.cap")==4)
        def shot(roll,k,n,want,tol,pic=False,wait=True):
            c=E("HB.G.scores.length"); E(f"()=>{{const G=HB.G;G.roll={roll};G.aims=[];Object.defineProperty(G,'yaw',{{get:()=>-Math.atan2(HB.scene.tx+{k}*HB.scene.tv*{T},{D}),set(){{}},configurable:true}});Object.defineProperty(G,'pitch',{{get:()=>Math.atan2(-.25,{D}),set(){{}},configurable:true}})}}"); time.sleep(.6)
            if pic: snap(K+'p')
            E("HB.string.on.shoot({power:1,at:performance.now()-180})"); pg.wait_for_function(f"HB.G.scores.length>{c}",timeout=60000); r=E("HB.G.last"); ok(f'{D} m: {n}',abs(r['x']-want)<tol,(round(r['x'],3),r['score'])); 
            pg.wait_for_function("!HB.G.flying",timeout=60000)
        shot(mid,1,'right amount ahead is gold',0,.05,True); shot(mid,0,f'straight at it lands {lead} m behind',-lead,.05); shot(mid,1.5,'half as much again: ahead',lead/2,.05); shot(leg+mid,1,'coming back, right amount ahead is gold',0,.05); shot(leg+mid,0,'coming back, straight at it: behind',lead,.05)
        ok(f'{D} m: arrows ride with it',E("Math.abs(HB.scene.mount.position.x-HB.scene.tx)<1e-6&&HB.scene.mount.children.length>=5")); E(f"()=>{{HB.G.roll={leg}-.05}}"); time.sleep(.4); snap(K+'e'); shot(mid,1,'last arrow',0,.05); pg.wait_for_function("HB.G.mode=='end'",timeout=60000); ok(f'{D} m: own best',K in E("JSON.parse(localStorage.hb_bests)"),E("localStorage.hb_bests"))
    time.sleep(.5); snap('end'); pg.click('.dist [data-d="10"]'); pg.click('#re'); time.sleep(1.5); ok('back to a still target',E("[HB.scene.moving,HB.scene.tx,HB.scene.wheels[0].visible,HB.wind.cap]")==[False,0,False,8]); pg.reload(); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); print(pg.errs,pg.out); b.close()
    b,pg=chrome(p,w=360,h=640,s=2); pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); pg.evaluate("HB.insets(24,16)"); pg.click('.dist [data-d="move50"]'); time.sleep(3); snap('small'); b.close()
I=[Image.open(f).convert('RGB') for f in P]; h=900; I=[x.resize((round(x.width*h/x.height),h)) for x in I]; o=Image.new('RGB',(sum(x.width for x in I),h)); q=0
for x in I: o.paste(x,(q,0)); q+=x.width
o.save('/tmp/look.jpg',quality=90); print('BAD' if bad else 'all fine')
