import sys,time; sys.path.insert(0,'tests')
from srv import *
from PIL import Image
with sync_playwright() as p:
    b,pg=chrome(p,sys.argv[1] if len(sys.argv)>1 else '/tmp/hand.y4m',s=1); U=serve(); E=pg.evaluate; pg.goto(U); pg.wait_for_function("window.HB&&HB.G.mode=='home'",timeout=90000); E("HB.insets(28,16);HB.wind.on=false")
    E("()=>{window.LOG=[];const s=HB.string,o={...s.on};for(const k in o)s.on[k]=a=>{LOG.push([k,a&&a.power?+a.power.toFixed(2):a||'']);o[k](a)}}")
    pg.click('#go'); t0=time.time(); last=''; shots=[]; k=0
    while time.time()-t0<90:
        st=E("()=>{const t=HB.tracker,m=t&&t.now&&t.now.m;return [HB.G.mode,(document.querySelector('#sheet h2')||{}).textContent,HB.string.state,m?[+m.closed.toFixed(2),+m.z.toFixed(2)]:null,+HB.G.drawn.toFixed(2),document.querySelector('#hint').textContent,t?+t.fps.toFixed(0):0,t&&t.now?+t.now.ms.toFixed(0):0]}")
        key=str(st[:3]+[st[5]]+[round(st[4],1)]); 
        if key!=last: print(round(time.time()-t0,1),st); last=key; pg.screenshot(path=f'/tmp/h{k}.jpg',type='jpeg',quality=85); shots.append(k); k+=1
        if st[0]=='end': break
        time.sleep(.05)
    print(E("LOG"),E("[HB.G.cal,HB.G.scores]"),pg.errs[:5],'OUT',pg.out); b.close()
