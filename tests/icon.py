# Makes the app icon: the target close-up with one arrow in the gold, turned to face you squarely and centred exactly.
import sys,time,base64,io; sys.path.insert(0,'tests')
from srv import *
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
SEEN=0.685  # metres from the gold to the edge of what a phone shows: the whole face and its straw rim
with sync_playwright() as p:
    b,pg=chrome(p,w=1000,h=1000,s=1.5); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); pg.click('#tch'); time.sleep(.5)
    pts=E("""()=>{const s=HB.scene;HB.G.asleep=true;s.collect();s.wind.speed=0;s.shoot(1,0,-.0249,()=>{});for(let i=0;i<60;i++)s.stepArrows(.016);const q=s.arrows[0];q.shake=0;q.a.userData.body.rotation.set(0,0,0);q.a.userData.fat.scale.set(3,3,1);s.bits.visible=false;s.nb=0;
      s.plate.visible=true;s.wraps.forEach(m=>m.visible=false);[...s.flags,s.leaves,s.dust].forEach(m=>m.visible=false);q.dark.visible=true;q.dark.scale.y=2;const c=s.shut;c.fov=33;c.aspect=1;c.updateProjectionMatrix();c.updateMatrixWorld();
      s.r.clear();s.r.render(s.world,c);window.PNG=s.r.domElement.toDataURL('image/png');return [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>{const g=c.position.clone().set(x,1.35+y,-s.D).project(c);return [g.x,g.y]})}""")
    raw=Image.open(io.BytesIO(base64.b64decode(E("PNG").split(',')[1]))).convert('RGB'); b.close()
W=raw.width; a=np.array(raw); l,r=int(W*.183),int(W*.817); PAD=700
a=np.pad(a[:,l:r],((PAD,PAD),(PAD,PAD),(0,0)),mode='reflect')  # what lies past the picture's edge shows only for a moment as the icon moves
N=1296; k=N/2/(SEEN*1.5); A=[]; B=[]
for (x,y),(u,v) in zip([(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)],pts):
    X,Y=N/2+x*k,N/2-y*k; U,Vv=(u+1)/2*W-l+PAD,(1-v)/2*W+PAD; A+=[[X,Y,1,0,0,0,-U*X,-U*Y],[0,0,0,X,Y,1,-Vv*X,-Vv*Y]]; B+=[U,Vv]
f=Image.fromarray(a).transform((N,N),Image.PERSPECTIVE,np.linalg.solve(np.array(A),np.array(B)).tolist(),Image.BICUBIC)
for d,s in dict(mdpi=108,hdpi=162,xhdpi=216,xxhdpi=324,xxxhdpi=432).items(): f.resize((s,s),Image.LANCZOS).save(f'app/src/main/res/mipmap-{d}/ic_fore.png')
c=f.crop((N//6,N//6,N*5//6,N*5//6)); w=c.width; o=Image.new('RGB',(1500,640),'#d8dce0'); q=0
for s,rad in ((600,.5),(600,.24),(110,.5)):
    m=Image.new('L',(s*4,s*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,s*4-1,s*4-1),s*4*rad,fill=255); o.paste(c.resize((s,s),Image.LANCZOS),(20+q,20),m.resize((s,s),Image.LANCZOS)); q+=s+30
o.save('/tmp/look.jpg',quality=92)
t=np.array(c).astype(int); g=(t[:,:,2]>170)&(t[:,:,0]<110); ys,xs=np.nonzero(g); print('blue ring is off centre by',[round(float((np.percentile(v,.2)+np.percentile(v,99.8))/2-w/2)/w*100,2) for v in (xs,ys)],'% of the icon')
