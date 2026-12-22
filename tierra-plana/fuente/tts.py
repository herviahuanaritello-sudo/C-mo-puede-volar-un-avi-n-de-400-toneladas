import numpy as np, soundfile as sf, json
L=[["¿Y si la Tierra fuera un disco, flotando en el espacio?"],
["Párate en la orilla del mar. Todo parece plano.","Pero mira ese barco: no se encoge hasta desaparecer.","Primero se esconde el casco, y al final, la vela."],
["Hace más de dos mil años, Eratóstenes lo midió con un palo.","A la misma hora, en Siena, el sol no daba sombra.","En Alejandría, sí."],
["Con el Sol tan lejos, eso solo encaja en una Tierra curva.","Y así calculó su tamaño: unos cuarenta mil kilómetros."],
["¿Otra pista? En cada eclipse lunar, la sombra de la Tierra sobre la Luna siempre es redonda."],
["Y en un disco, la gravedad tiraría hacia el centro.","Al acercarte al borde, sentirías que subes una montaña."],
["Entonces, ¿cuál es el verdadero misterio?","Que vemos un trozo tan pequeño del planeta, que la curva se esconde."],
["La Tierra no es plana.","Es que tú eres muy pequeño."]]
import sys
from piper import PiperVoice,SynthesisConfig
v=PiperVoice.load(sys.argv[1]+sys.argv[2]);SR=v.config.sample_rate;cfg=SynthesisConfig(length_scale=float(sys.argv[4]),noise_scale=.6)
out=[];pos=0;tl=[];subs=[]
def add(x):
    global pos
    out.append(x);pos+=len(x)
for i,sc in enumerate(L):
    s0=pos; add(np.zeros(int(SR*(.15 if i==0 else .3)),np.float32))
    for j,l in enumerate(sc):
        a=np.concatenate([c.audio_float_array for c in v.synthesize(l,cfg)]).astype(np.float32)
        k=np.where(abs(a)>.008)[0]; a=a[max(0,k[0]-600):k[-1]+1500]
        subs.append([pos/SR,(pos+len(a))/SR,l]); add(a)
        add(np.zeros(int(SR*(.26 if j<len(sc)-1 else .3)),np.float32))
    if i==7: add(np.zeros(int(SR*1.6),np.float32))
    tl.append([s0/SR,pos/SR])
sf.write(sys.argv[3]+'.wav',np.concatenate(out),SR);json.dump(tl,open(sys.argv[3]+'_tl.json','w'));json.dump(subs,open(sys.argv[3]+'_subs.json','w'))
print([round(b-a,1) for a,b in tl],pos/SR)
