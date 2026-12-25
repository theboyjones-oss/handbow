import sys,time,re,math; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
S=float(sys.argv[1]) if len(sys.argv)>1 else 1; bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',n,x)
with sync_playwright() as p:
    b,pg=chrome(p,s=S); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)"); k=0
    E("()=>{const w=HB.wind;w.step=()=>{};window.setWind=(mph,deg)=>{w.speed=mph;w.heading=deg*Math.PI/180}}")
    pg.click('#tch'); time.sleep(.5)
    def shoot(D,mph,deg,pic=None,power=1):
        global k
        E(f"()=>{{HB.G.scores=[];HB.scene.collect();HB.G.dist={D};HB.scene.setRange({D});document.querySelector('#far').textContent='{D} metres';setWind({mph},{deg});document.querySelector('#centre').click()}}"); time.sleep(1)
        pg.mouse.move(200,300); pg.mouse.down(); pg.mouse.move(200,300+int(272*power)+2,steps=4); time.sleep(1.2)
        if pic: pg.screenshot(path=f'/tmp/w{k}.png'); k+=1
        pg.mouse.up(); pg.wait_for_function("HB.G.scores.length>0",timeout=60000); r=E("HB.G.last"); 
        if pic: time.sleep(.6); pg.screenshot(path=f'/tmp/w{k}.png'); k+=1
        pg.wait_for_function("!HB.G.flying",timeout=60000); return r
    E("setWind(4,90)"); time.sleep(4); pg.screenshot(path='/tmp/w0.png'); k=1
    for D,m in ((10,.045),(25,.13),(50,.25)):
        a=shoot(D,8,90,D!=10); c=shoot(D,8,-90); t=shoot(D,4,90); h=shoot(D,8,0); e=shoot(D,8,180); z=shoot(D,0,0)
        ok(f'{D} m, 8 mph from left goes right',abs(a['x']-m)<m*.12+.003,(round(a['x'],3),a['score'],'blown',round(a['blown'],3))); ok(f'{D} m, 8 mph from right goes left',abs(c['x']+m)<m*.12+.003,(round(c['x'],3),c['score']))
        ok(f'{D} m, 4 mph is half',abs(t['x']-m/2)<m*.1+.003,(round(t['x'],3),t['score'])); ok(f'{D} m, tail and head wind only nudge it',abs(h['y'])<.09 and abs(e['y'])<.09 and abs(h['x'])<.004,(round(h['y'],3),h['score'],round(e['y'],3),e['score'])); ok(f'{D} m, calm is dead straight',z['score']==10 and abs(z['x'])<.003)
    ok('says how far the wind took it',abs(a['blown']-.25)<.02,a['blown']); print(pg.errs,pg.out); b.close()
    b,pg=chrome(p,'/tmp/hand.y4m',w=360,h=640,s=2); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(24,16)"); pg.click('.dist [data-d="25"]'); pg.click('#go'); pg.wait_for_function("HB.string.state=='held'&&HB.G.mode=='play'&&HB.G.shown>.9",timeout=150000); pg.screenshot(path=f'/tmp/w{k}.png'); k+=1; pg.click('#menu'); pg.click('[data-k=wind][data-v=false]'); pg.click('#ok'); time.sleep(3); ok('wind off hides the dials',not pg.is_visible('#wind')); ok('and saves',E("JSON.parse(localStorage.hb_opt).wind")==False); b.close()
I=[Image.open(f'/tmp/w{i}.png').convert('RGB') for i in range(k)]; w,h=I[0].size; I=[x.resize((w,round(x.height*w/x.width))) for x in I]; o=Image.new('RGB',(w*len(I),h)); [o.paste(x,(w*i,0)) for i,x in enumerate(I)]; f=2500/o.width; o.resize((2500,round(h*f))).save('/tmp/look.jpg',quality=90); print('BAD' if bad else 'all fine')
