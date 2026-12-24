import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
sh=[]
with sync_playwright() as p:
    b,pg=chrome(p,s=1.5); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)")
    # the icon: an arrow in the gold
    pg.click("#tch"); time.sleep(1); E("()=>{const s=HB.scene;for(const [y,q] of [[.004,.002],[-.012,.006],[.01,-.01]]){s.shoot(1,y,q-.0139,()=>{});for(let i=0;i<60;i++)s.stepArrows(.016)}}")
    def aim(y,p): E(f"()=>{{window.AIM='0,0,0,0'}}"); E(f"()=>{{const G=HB.G;Object.defineProperty(G,'yaw',{{get:()=>{y},set(){{}},configurable:true}});Object.defineProperty(G,'pitch',{{get:()=>{p}-.0139,set(){{}},configurable:true}})}}")
    for i,(y,q) in enumerate(((.28,0),(-.28,.05),(.12,0),(0,-.2))): aim(y,q); time.sleep(1.3); pg.screenshot(path=f'/tmp/t{i}.png'); sh.append(i)
    print(E("(()=>{const i=HB.scene.r.info;return [i.memory,i.render]})()"),pg.errs); b.close()
S=[Image.open(f'/tmp/t{i}.png').convert('RGB') for i in sh]; w,h=S[0].size; o=Image.new('RGB',(w*4,h)); [o.paste(x,(w*i,0)) for i,x in enumerate(S)]; o.resize((1572,851)).save('/tmp/look_b.jpg',quality=88)
