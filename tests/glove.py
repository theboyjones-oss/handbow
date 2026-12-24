import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
with sync_playwright() as p:
    b,pg=chrome(p,'/tmp/hand.y4m',s=1); U=serve(); E=pg.evaluate; pg.goto(U); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)"); pg.click('#go'); pg.wait_for_function("HB.G.mode=='play'",timeout=90000); k=0
    for c in ("HB.string.state=='held'&&HB.G.shown>.95","HB.string.state=='open'&&HB.G.hand&&HB.scene.fade>.9&&!HB.G.flying","HB.string.state=='held'&&HB.G.shown<.1&&HB.scene.held>.9","HB.string.state=='held'&&HB.G.shown>.4&&HB.G.shown<.8"): pg.wait_for_function(c,timeout=150000); pg.screenshot(path=f'/tmp/g{k}.png'); k+=1
    print(E("HB.tracker.now&&HB.tracker.now.hand&&HB.tracker.now.hand.side"),[e for e in pg.errs if 'WARN' not in e and 'INFO' not in e]); b.close()
S=[Image.open(f'/tmp/g{i}.png').convert('RGB') for i in range(4)]; w,h=S[0].size; o=Image.new('RGB',(w*4,h)); [o.paste(x,(w*i,0)) for i,x in enumerate(S)]; o.save('/tmp/look.jpg',quality=90)
