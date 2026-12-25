# A second pretend camera film: six different real ways of closing a hand, at different distances. Run with the mediapipe venv.
import cv2,numpy as np,mediapipe as mp,sys
sys.path.insert(0,'tests'); import film
from mediapipe.tasks import python as T; from mediapipe.tasks.python import vision as V
h=V.HandLandmarker.create_from_options(V.HandLandmarkerOptions(base_options=T.BaseOptions(model_asset_path='www/vision/hand_full.task'),num_hands=1))
c=cv2.VideoCapture('/tmp/hands/asl.mp4'); F=[]
while 1:
    ok,f=c.read()
    if not ok: break
    F.append(f)
S=len(F)//30; kinds={}
for n,i in dict(hook=7,pinchup=14,pinch=13,cross=17,side=22,ball=28).items():
    f=F[i*S]; r=h.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(f,cv2.COLOR_BGR2RGB).copy())).hand_landmarks[0]; H,W=f.shape[:2]; P=np.array([(r[k].x*W,r[k].y*H) for k in (0,5,9,13,17)]); size=np.linalg.norm(P[0]-P[2]); g=f.astype(np.float32); bg=cv2.GaussianBlur(np.repeat(g[:,:60].mean(1,keepdims=True),W,1),(1,31),0); kinds[n]=(np.clip(g/bg,0,1),*P.mean(0),size)
def frame(kind,px,x=250,y=300):
    if kind in kinds: im,cx,cy,sz=kinds[kind]; a=film.room.copy()*film.put(im,cx,cy,px/sz,x,y); return np.clip(a+np.random.normal(0,2.5,a.shape),0,255).astype(np.uint8)
    return base(kind,px,x,y)
base=film.frame; film.frame=frame; plan=[(None,0,0,2)]
for n,near in zip(kinds,(190,150,210,120,170,140)): plan+=[('open',near*.9,near*.9,1.4),(n,near,near,.7),(n,near,78,.9),(n,78,78,1.5),('open',75,75,1.3)]
film.film(plan+plan[1:],'/tmp/grips.y4m'); print('ok',list(kinds))
