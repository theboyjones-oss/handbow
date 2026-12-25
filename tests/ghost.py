import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
k=0
with sync_playwright() as p:
    b,pg=chrome(p,'/tmp/grips.y4m',s=1.5); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16);HB.wind.on=false"); 
    E("HB.tk=0"); pg.click('#go'); pg.wait_for_function("HB.G.mode=='play'",timeout=90000); E("HB.tracker.stop();HB.G.sees=0;HB.G.hand=null")
    for cond in ("document.querySelector('#hint').textContent.startsWith('Raise')","document.querySelector('#hint').textContent.startsWith('Close your')","document.querySelector('#hint').textContent.startsWith('Pull')&&HB.scene.draw>.8"): pg.wait_for_function(cond,timeout=60000); time.sleep(.5); pg.screenshot(path=f'/tmp/q{k}.png'); k+=1
    E("HB.tracker.start()"); 
    for cond in ("HB.string.state=='open'&&HB.scene.fade>.9&&HB.string.near<.2","HB.string.state=='held'&&HB.scene.held>.5&&HB.G.shown<.3","HB.string.state=='held'&&HB.G.shown>.9"): pg.wait_for_function(cond,timeout=90000); pg.screenshot(path=f'/tmp/q{k}.png'); k+=1
    print([e for e in pg.errs if 'WARN' not in e and 'INFO' not in e]); b.close()
I=[Image.open(f'/tmp/q{i}.png').convert('RGB') for i in range(k)]; w,h=I[0].size; o=Image.new('RGB',(w*k,h)); [o.paste(x,(w*i,0)) for i,x in enumerate(I)]; o.resize((2500,round(2500*h/w/k))).save('/tmp/look.jpg',quality=90)
