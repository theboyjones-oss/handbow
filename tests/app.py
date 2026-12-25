import sys,time,math; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
MOCK=r"""window.ST={dist:'25',opt:'{"wind":false}'};window.Q='';window.LOGN=[];window.Native={ready(){LOGN.push('ready')},aim(){return Q},load:k=>ST[k]||null,save(k,v){ST[k]=v},keepOn(){},haptic(){},version(){return '0.1'},settings(){LOGN.push('settings')}};"""
def q(yaw,pitch):
    # phone upright, back of it facing north, then turned left by yaw and tipped up by pitch
    a=math.radians(90+pitch)/2; X=(math.cos(a),math.sin(a),0,0); b=math.radians(yaw)/2; Z=(math.cos(b),0,0,math.sin(b))
    w1,x1,y1,z1=Z; w2,x2,y2,z2=X; w=w1*w2-x1*x2-y1*y2-z1*z2; x=w1*x2+x1*w2+y1*z2-z1*y2; y=w1*y2-x1*z2+y1*w2+z1*x2; z=w1*z2+x1*y2-y1*x2+z1*w2
    return f'{x},{y},{z},{w}'
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',n,x)
def shot(pg,n): pg.screenshot(path=f'/tmp/a{n}.png')
with sync_playwright() as p:
    U=serve(); b,pg=chrome(p,s=1); E=pg.evaluate; pg.add_init_script(MOCK); pg.goto(U); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(30,20)"); E(f"Q='{q(40,-12)}'"); time.sleep(.3)
    pg.click('#tch'); time.sleep(.4)
    def fire(yaw,pitch,pull=1):
        E(f"Q='{q(40+yaw,-12+pitch)}'"); n=E("HB.G.scores.length"); time.sleep(1.2); pg.mouse.move(200,250); pg.mouse.down(); pg.mouse.move(200,250+int(851*.32*pull)+2*(pull==1),steps=4); time.sleep(1.2); pg.mouse.up(); pg.wait_for_function(f"HB.G.scores.length>{n}",timeout=60000); r=E("HB.G.last"); pg.wait_for_function("!HB.G.flying",timeout=60000); return r
    r=fire(0,0); ok('straight at it',r['score']==10,r)
    r=fire(1.2,0); ok('phone turned left lands left',r['x']<-.1,r)
    r=fire(-1.2,0); ok('phone turned right lands right',r['x']>.1,r); 
    r=fire(0,1); ok('phone tipped up lands high',r['y']>.1,r)
    r=fire(0,0,.75); ok('three-quarter draw drops low',(not r['hit']) or r['y']<-.1,r)
    E("HB.G.scores.length"); r=fire(0,0,.4); ok('weak shot misses short',not r['hit'],r); time.sleep(.5); ok('six arrows end the round',E("HB.G.mode")=='end'); shot(pg,1)
    pg.click('#op'); time.sleep(.3); shot(pg,2); pg.click('[data-k=feel][data-v=firm]'); ok('options save','firm' in E("ST.opt")); pg.click('#ok'); ok('done returns to the score',E("HB.G.mode")=='end'); ok('best saved','25' in E("ST.bests"),E("ST.bests"))
    pg.click('#re'); time.sleep(.3); ok('back opens the menu',E("HB.back()") and E("HB.G.mode")=='page'); E("HB.back()"); ok('back returns to the game',E("HB.G.mode")=='play'); pg.click('#menu'); pg.click('#hm'); ok('home',E("HB.G.mode")=='home'); ok('back on home leaves',E("HB.back()")==False); print(pg.errs,pg.out); b.close()
    # Camera blocked
    b,pg=chrome(p,w=360,h=640,s=1); E=pg.evaluate; pg.add_init_script(MOCK+"navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('no','NotAllowedError')}"); pg.goto(U); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(24,16)"); time.sleep(.3); shot(pg,3); pg.click('#go'); pg.wait_for_function("HB.G.mode=='page'",timeout=30000); ok('blocked camera explained','blocked' in pg.inner_text('#sheet h2')); shot(pg,4); pg.click('#set'); ok('opens settings',E("LOGN").count('settings')==1); b.close()
    # Real pretend camera: leave and come back in the middle
    b,pg=chrome(p,'/tmp/hand.y4m',w=360,h=640,s=1); E=pg.evaluate; pg.add_init_script(MOCK); pg.goto(U); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(24,16)"); pg.click('#go'); pg.wait_for_function("HB.G.mode=='play'",timeout=60000); ok('straight into the game, no set-up',True); pg.click('#menu'); pg.click('#cal'); pg.wait_for_function("HB.G.mode=='setup'",timeout=30000); time.sleep(1.2); shot(pg,5)
    E("HB.onPause()"); time.sleep(.3); ok('camera off when you leave',E("!HB.tracker.stream")); E("HB.onResume()"); pg.wait_for_function("!!HB.tracker.stream",timeout=8000); ok('camera back on when you return',True)
    pg.wait_for_function("HB.G.mode=='play'",timeout=150000); pg.wait_for_function("HB.string.state=='held'&&HB.G.shown>.95",timeout=150000); shot(pg,6); pg.click('#menu'); time.sleep(.5); shot(pg,7); ok('looks shown in options','times a second' in pg.inner_text('#stats'),pg.inner_text('#stats'))
    pg.click('[data-k=track][data-v=quick]'); time.sleep(4); ok('quick model','quick' in pg.inner_text('#stats'),pg.inner_text('#stats')); pg.click('[data-k=track][data-v=chip]'); time.sleep(9); print('info  graphics:',pg.inner_text('#stats')); pg.click('[data-k=track][data-v=auto]'); time.sleep(4); pg.click('#ok'); pg.wait_for_function("HB.string.state=='held'",timeout=150000); ok('plays on after options',True); pg.click('#menu'); pg.click('#hm'); ok('home turns the camera off',E("!HB.tracker.stream")); pg.click('#go'); pg.wait_for_function("HB.G.mode=='play'",timeout=60000); ok('measuring your pull is remembered','travel' in E('ST.cal'),E('ST.cal')); print([e for e in pg.errs if 'WARN' not in e and 'INFO' not in e],pg.out); b.close()
S=[Image.open(f'/tmp/a{i}.png').convert('RGB') for i in range(1,8)]; h=851; S=[x.resize((round(x.width*h/x.height),h)) for x in S]; o=Image.new('RGB',(sum(x.width for x in S),h)); k=0
for x in S: o.paste(x,(k,0)); k+=x.width
o.save('/tmp/look.jpg',quality=88); print('BAD' if bad else 'all fine')
