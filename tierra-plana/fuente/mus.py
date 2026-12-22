import numpy as np,json,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100;tl=json.load(open('mx_tl.json'));D=tl[-1][1];n=int(D*SR);t=np.arange(n)/SR;rg=np.random.default_rng(3);o=np.zeros((n,2))
ch=[[38,50,57,62,65],[34,46,53,58,65],[41,48,57,60,65],[36,48,55,60,64]]
L=D/8
for i in range(8):
    a=max(0,i*L-1.5);b=min(D,(i+1)*L+1.5);m=(t>=a)&(t<b);q=t[m]-a;env=np.minimum(1,q/3)*np.minimum(1,(b-a-q)/3)
    for k,p in enumerate(ch[i%4] if i<7 else [38,50,57,62,66]):
        f=440*2**((p-69)/12)
        for c in (0,1):
            for dt in(-.004,.0,.005): 
                ph=rg.random()*6.28;w=sum(np.sin(2*np.pi*f*(1+dt*(1+.3*c))*h*q+ph*h)/h**1.9 for h in range(1,6));o[m,c]+=w*env*(.05 if k else .09)*(1+.25*np.sin(q*.6+k))
# sparse bells
for i in range(int(D/2.2)):
    s=int((i*2.2+.6)*SR);p=[74,77,81,69,72,76][rg.integers(6)];q=np.arange(int(3*SR))/SR;w=np.sin(2*np.pi*440*2**((p-69)/12)*q)*np.exp(-q*1.8)*.035*np.minimum(1,q/.01);e=min(n,s+len(w));pan=rg.random();o[s:e,0]+=w[:e-s]*pan;o[s:e,1]+=w[:e-s]*(1-pan)
# whoosh + sub hit on cuts
for a,_ in tl[1:]:
    q=np.arange(int(1.1*SR))/SR;w=rg.normal(size=len(q))*np.exp(-((q-.7)/.2)**2);w=sosfilt(butter(2,[250,2200],'band',fs=SR,output='sos'),w)*.16
    s=int((a-.7)*SR);o[s:s+len(w)]+=w[:n-s,None]
    q=np.arange(int(1.4*SR))/SR;w=np.sin(2*np.pi*(46*q+6*(1-np.exp(-q*8))))*np.exp(-q*3.2)*.35;s=int(a*SR);o[s:s+len(w)]+=w[:n-s,None]
ir=rg.normal(size=(int(2.5*SR),2))*np.exp(-np.arange(int(2.5*SR))/SR*2.4)[:,None];ir/=np.sqrt((ir**2).sum(0))
o=.7*o+.45*np.stack([fftconvolve(o[:,c],ir[:,c])[:n] for c in(0,1)],1);o*=np.minimum(1,t/1.)[:,None]*np.minimum(1,(D-t)/1.8)[:,None]
sf.write('mus.wav',o/abs(o).max()*.8,SR)
