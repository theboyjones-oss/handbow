import http.server,threading,functools
from playwright.sync_api import sync_playwright
W='/home/claude/handbow/app/src/main/assets/www'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
def serve():
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=W)); threading.Thread(target=s.serve_forever,daemon=True).start(); return f'http://127.0.0.1:{s.server_port}/'
def chrome(p,cam=None,w=393,h=851,s=1.5,**k):
    a=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-background-networking']
    if cam: a+=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+cam]
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=a); c=b.new_context(viewport=dict(width=w,height=h),device_scale_factor=s,has_touch=True,is_mobile=True,**k); pg=c.new_page(); pg.errs=[]; pg.out=[]
    pg.on('pageerror',lambda e:pg.errs.append(str(e))); pg.on('console',lambda m:pg.errs.append(m.text) if m.type=='error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.on('request',lambda r:pg.out.append(r.url) if '127.0.0.1' not in r.url and not r.url.startswith(('blob','data')) else None); return b,pg
