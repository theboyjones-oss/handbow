import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
s=float(sys.argv[1]) if len(sys.argv)>1 else 1.5
with sync_playwright() as p:
    b,pg=chrome(p,s=s); U=serve(); E=pg.evaluate; pg.goto(U); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)"); time.sleep(2.5); pg.screenshot(path='/tmp/s1.png')
    pg.click('#tch'); time.sleep(2.5); pg.screenshot(path='/tmp/s2.png')
    pg.mouse.move(200,300); pg.mouse.down(); pg.mouse.move(200,440,steps=3); time.sleep(1.5); pg.screenshot(path='/tmp/s3.png'); pg.mouse.move(190,620,steps=3); time.sleep(1.8); pg.screenshot(path='/tmp/s4.png'); pg.mouse.up(); pg.wait_for_function("HB.G.close",timeout=20000); time.sleep(.45); pg.screenshot(path='/tmp/s5.png'); print(E("[HB.G.scores,HB.G.last]"),pg.errs,pg.out); b.close()
S=[Image.open(f'/tmp/s{i}.png').convert('RGB') for i in range(1,6)]; w,h=S[0].size; o=Image.new('RGB',(w*5,h)); [o.paste(x,(w*i,0)) for i,x in enumerate(S)]; o.resize((1965,851)).save('/tmp/look.jpg',quality=90)
