import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
with sync_playwright() as p:
    b,pg=chrome(p,w=700,h=700,s=1); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); pg.click('#tch'); time.sleep(.5)
    E("""()=>{const s=HB.scene;HB.G.asleep=true;document.querySelectorAll('body > :not(canvas)').forEach(e=>e.style.display='none');s.shoot(1,.0012,-.0139,()=>{});for(let i=0;i<60;i++)s.stepArrows(.016);s.arrows[0].shake=0;s.bits.visible=false;s.wide=false;s.nb=0;}""")
    E("()=>{const s=HB.scene;const o=s.arrows[0];o.a.userData.fat.scale.set(2.6,2.6,1);const f=s.frame;s.plate.visible=true;s.wraps.forEach(m=>m.visible=false);[...s.flags,s.leaves,s.dust].forEach(m=>m.visible=false);o.dark.visible=true;o.dark.scale.y=2;const c=s.shut;c.fov=20;c.aspect=1;c.rotation.set(-.151,.30,0);c.updateProjectionMatrix();s.r.clear();s.r.render(s.world,c);window.PNG=s.r.domElement.toDataURL('image/png')}")
    import base64; open('/tmp/ic2.png','wb').write(base64.b64decode(E("PNG").split(',')[1])); b.close()
f=Image.open('/tmp/ic2.png').convert('RGB'); print(f.size)
for d,s in dict(mdpi=108,hdpi=162,xhdpi=216,xxhdpi=324,xxxhdpi=432).items(): f.resize((s,s),Image.LANCZOS).save(f'/home/claude/handbow/app/src/main/res/mipmap-{d}/ic_fore.png')
w=f.width; f.crop((w//6,w//6,w*5//6,w*5//6)).resize((400,400),Image.LANCZOS).save('/tmp/icon.png')
