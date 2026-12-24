import sys,time; sys.path.insert(0,'tests')
from srv import *
with sync_playwright() as p:
    b,pg=chrome(p); U=serve(); E=pg.evaluate; pg.goto(U); time.sleep(1.2); E("HB.insets(28,16)"); time.sleep(.6); pg.screenshot(path='/tmp/s1.png')
    pg.click('#tch'); time.sleep(.8); pg.screenshot(path='/tmp/s2.png')
    pg.mouse.move(200,300); pg.mouse.down(); pg.mouse.move(200,440,steps=5); time.sleep(.6); pg.screenshot(path='/tmp/s3.png'); pg.mouse.move(200,620,steps=5); time.sleep(.8); pg.screenshot(path='/tmp/s4.png'); pg.mouse.up(); time.sleep(1.1); pg.screenshot(path='/tmp/s5.png'); time.sleep(3)
    print(E("[HB.G.scores,HB.G.last]"),pg.errs,pg.out); b.close()
from PIL import Image
S=[Image.open(f'/tmp/s{i}.png').convert('RGB') for i in range(1,6)]; w,h=S[0].size; o=Image.new('RGB',(w*5,h)); [o.paste(x,(w*i,0)) for i,x in enumerate(S)]; o.resize((w*5*2//3,h*2//3)).save('/tmp/look.jpg',quality=90)
