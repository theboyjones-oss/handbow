import sys,time; sys.path.insert(0,'tests')
from srv import *
bad=0
with sync_playwright() as p:
    b,pg=chrome(p,w=360,h=640,s=1); E=pg.evaluate; pg.goto(serve()); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16)"); keys=E("[...document.querySelectorAll('.dist [data-d]')].map(b=>b.dataset.d)"); print(keys)
    for k in keys:
        E(f"HB.G.dist=isNaN('{k}')?'{k}':+'{k}';HB.scene.setRange(HB.G.dist)"); time.sleep(.4)
        for x,y in ((0,0),(.2,-.1),(-.35,.3),(.7,0)):
            r=E(f"new Promise(d=>HB.scene.shootFrom({{x:-.25,y:-.25}},{x},{y},d))"); w=max(0,10-int((x*x+y*y)**.5/.061)); g=abs(r['score']-w)<=(0 if x==0 else 1); bad+=not g; print('ok  ' if g else 'BAD ',k,(x,y),'wanted',w,'scored',r['score'])
    print(pg.errs); b.close()
print('BAD' if bad else 'all fine')
