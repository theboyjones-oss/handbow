import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
S=float(sys.argv[1]) if len(sys.argv)>1 else 1; bad=0; P=[]
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',n,x)
AIM="()=>{const G=HB.G;let y=0,p=0;window.OFF=[0,0];Object.defineProperty(G,'yaw',{get:()=>-Math.atan2(HB.scene.tx+HB.scene.tv*.4+OFF[0],HB.scene.D),set(){},configurable:true});Object.defineProperty(G,'pitch',{get:()=>Math.atan2(-.25+OFF[1],HB.scene.D),set(){},configurable:true});HB.wind.on=false}"
with sync_playwright() as p:
    b,pg=chrome(p,s=S); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)"); time.sleep(1.5)
    def snap(n): pg.screenshot(path=f'/tmp/w_{n}.png'); P.append(f'/tmp/w_{n}.png')
    def mine(dx=0,dy=0): pg.wait_for_function("!HB.G.flying&&HB.G.mode=='play'&&HB.G.turn==''",timeout=60000); E(f"OFF=[{dx},{dy}]"); time.sleep(.15); n=E("HB.G.scores.length"); E("HB.string.on.shoot({power:1,at:performance.now()})"); pg.wait_for_function(f"HB.G.mode!='play'||HB.G.scores.length!={n}",timeout=60000)
    def theirs(hurry=True):
        pg.wait_for_function("HB.G.turn=='them'",timeout=60000)
        if hurry: pg.mouse.click(300,300)
        pg.wait_for_function("HB.G.turn!='them'",timeout=60000)
    E(AIM); snap('home'); pg.click('#vs'); time.sleep(.8); snap('foes'); ok('eleven opponents',E("document.querySelectorAll('#foes button').length")==11); pg.click('#foes [data-n="Agnes McLeod"]'); pg.click('.dist [data-d="25"]'); print('    ',pg.inner_text('#who')); pg.click('#tch'); time.sleep(1.2); snap('intro')
    mine(.1); pg.wait_for_function("HB.G.turn=='them'&&HB.foe.t>1.25",timeout=60000); snap('draws'); pg.wait_for_function("HB.G.close&&HB.G.turn=='them'",timeout=60000); time.sleep(.3); snap('hit'); pg.wait_for_function("HB.G.turn==''",timeout=60000); ok('one arrow each',E("[HB.G.match.legs[0].you.length,HB.G.match.legs[0].them.length]")==[1,1]); time.sleep(.6); snap('mine')
    pg.click('#menu'); ok('menu opens between arrows',E("HB.G.mode")=='page'); pg.click('#ok'); ok('and comes back to the match',E("HB.G.mode=='play'&&!!HB.G.match"))
    for i in range(5): mine(.06*i); theirs()
    pg.wait_for_function("HB.G.mode=='end'",timeout=60000); time.sleep(.6); snap('result'); print('    ',pg.inner_text('.tally').replace('\n',' | '),'|',pg.inner_text('.won h2'))
    # a tie, settled by a shoot-off
    pg.click('#re'); pg.click('#tch') if pg.query_selector('#tch') else None; pg.wait_for_function("HB.G.mode=='play'",timeout=9000); E("()=>{const m=HB.G.match.legs[0];m.you.push(9,9,9,9,9);m.them.push(9,9,9,9,9)}"); E("HB.G.match.sway=0"); mine(.0); theirs(); pg.wait_for_function("HB.G.match&&HB.G.match.so",timeout=30000) if E("HB.G.match&&HB.G.match.legs[0].them[5]==HB.G.match.legs[0].you[5]") else print('BAD no tie'); time.sleep(.9); snap('so'); E("HB.G.match.sway=.004"); pg.wait_for_function("HB.G.match&&!HB.G.flying",timeout=30000); E("HB.G.match.sway=.004"); mine(.0); theirs(); pg.wait_for_function("HB.G.mode=='end'",timeout=60000); ok('shoot-off: nearest wins',pg.inner_text('.won h2')=='You win' and 'shoot-off' in pg.inner_text('.won p')); pg.click('#hm'); ok('home, no match left behind',E("HB.G.match===null&&HB.G.mode=='home'&&HB.G.dist==25")); print(pg.errs,pg.out); b.close()
I=[Image.open(f).convert('RGB') for f in P]; h=900; I=[x.resize((round(x.width*h/x.height),h)) for x in I]; o=Image.new('RGB',(sum(x.width for x in I),h)); q=0
for x in I: o.paste(x,(q,0)); q+=x.width
o.save('/tmp/look.jpg',quality=90); print('BAD' if bad else 'all fine')
