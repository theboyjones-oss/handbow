# Makes a pretend selfie-camera film out of a real fist and a real open hand.
import cv2,numpy as np,subprocess
W,H=480,640
c=cv2.VideoCapture('/tmp/hands/asl.mp4'); _,f=c.read(); f=f.astype(np.float32); bg=cv2.GaussianBlur(np.repeat(f[:, :60].mean(1,keepdims=True),f.shape[1],1),(1,31),0); fist=np.clip(f/bg,0,1)
h=cv2.imread('/tmp/hands/tensorflow_tfjs-models_master_hand-pose-detection_test_data_hands.jpg').astype(np.float32)/255; op=h[:, :355]
g=np.linspace(0,1,H)[:,None,None]; room=(np.array([188,176,164])*(1-g)+np.array([150,146,140])*g)*np.ones((H,W,3)); cv2.rectangle(room,(40,60),(170,250),(120,130,150),-1)
def put(im,cx,cy,k,x,y):
    M=np.float32([[k,0,x-cx*k],[0,k,y-cy*k]]); return cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_AREA if k<1 else 1,borderMode=cv2.BORDER_REPLICATE if 0 else 0,borderValue=(1,1,1))
def frame(kind,px,x=250,y=300):
    a=room.copy()
    if kind=='fist': a*=put(fist,335,560,px/205,x,y)
    if kind=='open': a*=put(op,165,265,px/175,x,y)
    return np.clip(a+np.random.normal(0,2.5,a.shape),0,255).astype(np.uint8)
def film(plan,out,fps=30):
    p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(fps),'-i','-','-pix_fmt','yuv420p',out],stdin=subprocess.PIPE)
    for kind,a,b,s in plan:
        n=int(s*fps)
        for i in range(n): p.stdin.write(frame(kind,a+(b-a)*i/max(1,n-1)).tobytes())
    p.stdin.close(); p.wait()
if __name__=='__main__':
    shot=[('open',200,200,1.0),('fist',215,215,1.0),('fist',215,88,.9),('fist',88,88,1.6),('open',88,88,.8)]
    film([(None,0,0,1.5)]+[('open',200,200,1.6),('fist',215,215,1.8),('fist',215,88,1.0),('fist',88,88,2.6),('open',88,88,1.2)]+shot*5,'/tmp/hand.y4m')
    cv2.imwrite('/tmp/film.png',np.hstack([frame('open',200),frame('fist',215),frame('fist',88),frame('open',88)]))
