# Awkward moments that have gone wrong before. Each line says what should happen.
import sys,time; sys.path.insert(0,'tests')
from srv import *
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',n,x)
def tryit(n,f):
    try: r=f(); ok(n,*(r if isinstance(r,tuple) else (r,)))
    except Exception as e: ok(n,False,str(e).split('\n')[0][:140])
CAM="/tmp/hand.y4m"
with sync_playwright() as p:
    b,pg=chrome(p,CAM,w=360,h=640,s=1); E=pg.evaluate; url=serve(); pg.set_default_timeout(20000)
    def start(clear=False):
        pg.goto(url)
        if clear: E("localStorage.clear()"); pg.goto(url)
        pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(24,16)")
    shoot="HB.string.on.shoot({power:1,at:performance.now()})"
    def six():
        for i in range(6): pg.wait_for_function("!HB.G.flying"); E(shoot); pg.wait_for_function(f"HB.G.scores.length=={i+1}||HB.G.mode=='end'")
        pg.wait_for_function("HB.G.mode=='end'")
    start(True); pg.click('#tch'); six(); s=E("HB.G.scores.reduce((a,b)=>a+b,0)")
    def f(): pg.click('.dist [data-d="50"]'); pg.click('#op'); pg.click('#ok'); return E("!HB.G.best[50]"),E("JSON.stringify(HB.G.best)")
    tryit('a score stays with the distance it was shot at',f)
    # the flash of light on the string
    start(); pg.click('#tch'); time.sleep(.5)
    def f():
        E("()=>{const s=HB.scene;HB.G.touch=true}"); pg.mouse.move(180,250); pg.mouse.down(); pg.mouse.move(180,420,steps=4); time.sleep(1.6); v=E("HB.scene.snap"); pg.mouse.up(); return v<.05,f'light still at {v:.2f} after 1.6 s'
    tryit('the string flashes once when grabbed, not all the time',f)
    # the app is left on the score page, then played again with the camera
    start(); E("()=>{Object.defineProperty(HB.string,'feed',{value(){}})}"); pg.click('#go'); pg.wait_for_function("HB.G.mode=='play'",timeout=60000); six(); E("HB.onPause()"); time.sleep(.3); E("HB.onResume()"); pg.click('#re'); time.sleep(2.5)
    tryit('camera comes back after leaving on the score page',lambda:(E("HB.G.mode=='play'&&!!HB.tracker.stream"),))
    # another app takes the camera
    def f():
        E(shoot); pg.wait_for_function("HB.G.scores.length==1&&!HB.G.flying"); E("()=>{const t=HB.tracker.stream.getVideoTracks()[0];t.stop();t.onended()}"); pg.wait_for_selector('#again'); pg.click('#again'); time.sleep(2.5); return E("HB.G.mode=='play'&&!!HB.tracker.stream&&HB.tracker.stream.getVideoTracks()[0].readyState=='live'"),E("HB.G.scores.length")
    tryit('Try again really restarts the camera',f); tryit('and the round carries on where it was',lambda:(E("HB.G.scores.length")==1,))
    # cancelling the pull measurement
    def f(): pg.click('#menu'); E("()=>{document.querySelector('#cal').click();document.querySelector('#quit').click()}"); time.sleep(.3); return E("HB.G.mode=='page'")and bool(pg.query_selector('#ok')),E("HB.G.mode")
    tryit('cancelling the measurement goes back to Options',f)
    def f(): pg.click('#ok'); time.sleep(.3); return E("HB.G.mode=='play'&&HB.G.scores.length==1"),E("[HB.G.mode,HB.G.scores.length]")
    tryit('and Done carries on with the round',f)
    # sound off and on with the app
    def f(): E("HB.onPause()"); time.sleep(.4); a=E("HB.sound()"); E("HB.onResume()"); time.sleep(.6); return (a,E("HB.sound()"))==('suspended','running'),(a,E("HB.sound()"))
    tryit('sound comes back with the app, without a tap',f)
    # turning the wind off
    def f(): E("HB.wind.base=7;HB.wind.speed=7;HB.wind.on=false"); time.sleep(.2); v=E("HB.wind.speed"); E("HB.wind.on=true"); return v==0,v
    tryit('no wind means none at once',f)
    # hand tracker: quick changes of setting
    def f(): E("Promise.all(['quick','full','quick','auto'].map(m=>HB.tracker.use(m)))"); time.sleep(1.5); return E("HB.tracker.using.model==HB.tracker.pick().model&&!HB.tracker.using.gpu&&HB.tracker.fps>0"),E("JSON.stringify(HB.tracker.using)")
    tryit('hand tracking survives quick changes of setting',f)
    # in and out while the tracker loads
    start(); E("()=>{window.OPEN=0;const m=navigator.mediaDevices,g=m.getUserMedia.bind(m);m.getUserMedia=async c=>{const s=await g(c);s.getTracks().forEach(t=>{OPEN++;const q=t.stop.bind(t);t.stop=()=>{OPEN--;q()}});return s}}")
    pg.click('#go'); time.sleep(.05); E("HB.back()"); pg.click('#go'); time.sleep(.05); E("HB.back()"); pg.click('#go'); pg.wait_for_function("HB.G.mode=='play'",timeout=60000); time.sleep(3); tryit('only one camera is ever opened',lambda:(E("OPEN")==1,E("OPEN"))); E("HB.back()"); pg.click('#hm'); time.sleep(.3); tryit('and it is off on the home page',lambda:(E("OPEN")==0,E("OPEN")))
    # sound after leaving
    tryit('no page errors',lambda:(not [e for e in pg.errs if 'Tensor' not in e and 'tensor' not in e],[e for e in pg.errs if 'ensor' not in e][:3]))
    # leaving the round just after an arrow lands
    start(); pg.click('#tch'); E(shoot); pg.wait_for_function("HB.G.scores.length==1"); E("HB.back()"); pg.click('#hm'); pg.click('#tch'); E("()=>{window.SAW=0;const t=setInterval(()=>{if(HB.scene.arrows.some(a=>a.live)&&!HB.G.flying)SAW++},10)}"); 
    for _ in range(3): time.sleep(.65); E(shoot)
    time.sleep(1.5); tryit('an old arrow cannot let two go at once',lambda:(E("SAW")==0,E("SAW")))
    # the opponent's timers after the camera is lost
    start(); pg.click('#vs'); pg.click('#go'); pg.wait_for_function("HB.G.mode=='play'&&!HB.G.flying",timeout=60000); E("()=>{const l=HB.G.match.legs;HB.G.match.ds=[10,25,50];l.push({you:[],them:[]},{you:[],them:[]});l[0].you.push(9,9,9,9,9);l[0].them.push(9,9,9,9,9);Object.defineProperty(HB.string,'feed',{value(){}})}"); E(shoot); pg.wait_for_function("HB.G.match.legs[0].them.length==6"); E("()=>{const t=HB.tracker.stream.getVideoTracks()[0];t.stop();t.onended()}"); pg.click('#again'); time.sleep(7); tryit('losing the camera cannot skip a distance',lambda:(E("HB.G.match.leg")==1,E("HB.G.match.leg")))
    # graphics taken away by the phone and given back
    start(); time.sleep(1); 
    from PIL import Image,ImageStat
    m=lambda n:(pg.screenshot(path=f'/tmp/{n}.png'),ImageStat.Stat(Image.open(f'/tmp/{n}.png').convert('L').crop((150,60,360,250))).mean[0])[1]
    pg.click('#tch'); time.sleep(2.5); a=m('g1'); E("()=>{const x=HB.scene.r.getContext().getExtension('WEBGL_lose_context');x.loseContext();setTimeout(()=>x.restoreContext(),400)}"); time.sleep(4); c=m('g2'); tryit('the picture comes back after the graphics are lost',lambda:(abs(a-c)<6,f'{a:.0f} then {c:.0f}'))
    b.close()
print('BAD' if bad else 'all fine')
