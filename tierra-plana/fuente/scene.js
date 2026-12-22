import * as T from 'three';
const Q=new URLSearchParams(location.search),W=+Q.get('w')||1080,H=+Q.get('h')||1920;
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(W,H,false);document.body.append(R.domElement);
R.toneMapping=T.ACESFilmicToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;
const L=new T.TextureLoader();const tex=async(f,srgb)=>{const t=await L.loadAsync('/'+f);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t};
const [day,night,topo,water,clouds,moon,wn]=await Promise.all([tex('earth-blue-marble.jpg',1),tex('earth-night.jpg',1),tex('earth-topology.png'),tex('earth-water.png'),tex('earth_clouds_2048.png'),tex('moon_1024.jpg',1),tex('waternormals.jpg')]);
const V=(x,y,z)=>new T.Vector3(x,y,z),lerp=(a,b,k)=>a+(b-a)*k,cl=x=>Math.min(1,Math.max(0,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const NOISE=`float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.;a*=.5;}return s;}`;
const OUT='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const sm=(u,v,f,o={})=>new T.ShaderMaterial({uniforms:u,vertexShader:v,fragmentShader:f+OUT,...o});
const VS='varying vec2 vU;varying vec3 vN,vP,vO;void main(){vU=uv;vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const VH='varying vec2 vU;varying vec3 vN,vP,vO;';
// ---- shared pieces
function space(s,neb=1){
 const m=new T.Mesh(new T.SphereGeometry(900,48,32),sm({k:{value:neb}},VS,VH+NOISE+`uniform float k;void main(){vec3 d=normalize(vO);float a=fbm(d*2.6+3.),b=fbm(d*3.7+11.);float band=exp(-pow((d.y*.8+d.x*.45+(a-.5)*.5)*2.3,2.));
 vec3 c=vec3(.0006,.0010,.0035);c+=k*band*(vec3(.013,.004,.028)*a*a*2.2+vec3(.002,.008,.026)*b*b*2.);c+=k*vec3(.05,.012,.06)*pow(max(b-.45,0.),2.)*3.*band;gl_FragColor=vec4(c,1.);`,{side:T.BackSide,depthWrite:false}));m.renderOrder=-10;s.add(m);
 for(const [n,sz,o] of [[3200,1.7,.42],[500,2.7,.85],[70,4.5,1]]){const p=[],c=[];for(let i=0;i<n;i++){const v=V(rnd()*2-1,rnd()*2-1,rnd()*2-1);if(v.length()>1){i--;continue}v.normalize().multiplyScalar(800);p.push(v.x,v.y,v.z);const w=rnd();c.push(.75+.25*w,.82,1-.25*w)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  s.add(new T.Points(g,new T.PointsMaterial({size:sz*W/1080,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:o,map:sz>4?dot:null,depthWrite:false})))}}
function radial(stops){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),g=x.createRadialGradient(128,128,0,128,128,128);stops.forEach(([a,b])=>g.addColorStop(a,b));x.fillStyle=g;x.fillRect(0,0,256,256);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const dot=radial([[0,'#fff'],[.35,'rgba(255,255,255,.8)'],[1,'rgba(255,255,255,0)']]),halo=radial([[0,'rgba(255,255,255,1)'],[.06,'rgba(255,255,255,.75)'],[.16,'rgba(255,255,255,.26)'],[.4,'rgba(255,255,255,.07)'],[1,'rgba(255,255,255,0)']]);
const glow=(col,sz,o=1,dt=true)=>{const s=new T.Sprite(new T.SpriteMaterial({map:halo,color:col,blending:T.AdditiveBlending,transparent:true,opacity:o,depthWrite:false,depthTest:dt}));s.scale.setScalar(sz);return s};
function earth(r,sun,o={}){const g=new T.Group();
 const u={d:{value:day},n:{value:night},w:{value:water},t:{value:topo},c:{value:clouds},s:{value:sun.clone().normalize()},off:{value:0},det:{value:o.det||0},r:{value:r}};
 const m=new T.Mesh(new T.SphereGeometry(r,o.det?1000:256,o.det?700:160),sm(u,VS,VH+NOISE+`uniform sampler2D d,n,w,t,c;uniform vec3 s;uniform float off,det,r;void main(){vec3 N=normalize(vN),v=normalize(cameraPosition-vP);
 vec2 px=vec2(1./2048.,1./1024.);float hx=texture2D(t,vU+vec2(px.x,0.)).r-texture2D(t,vU-vec2(px.x,0.)).r,hy=texture2D(t,vU+vec2(0.,px.y)).r-texture2D(t,vU-vec2(0.,px.y)).r;
 vec3 tx=normalize(cross(vec3(0.,1.,0.),N)+1e-5),ty=cross(N,tx);vec3 B=normalize(N-tx*hx*1.6-ty*hy*1.6);
 float dn=0.;if(det>0.){vec3 q=vO/r*900.;dn=fbm(q);B=normalize(B+det*(vec3(fbm(q+5.),fbm(q+9.),fbm(q+13.))-.48));}
 float l0=dot(N,s),l=max(dot(B,s),0.),wt=texture2D(w,vU).r;vec3 a=texture2D(d,vU).rgb;a*=mix(1.,.55+dn,step(.001,det));
 float cs=texture2D(c,vU+vec2(off-.004,.002)).a,cc=texture2D(c,vU+vec2(off,0.)).a;
 vec3 col=a*l*2.5*(1.-.5*cs);vec3 h=normalize(s+v);col+=wt*vec3(1.,.85,.65)*pow(max(dot(N,h),0.),60.)*1.1*smoothstep(0.,.15,l0)*(1.-cc);
 col+=vec3(1.,.62,.28)*smoothstep(.12,.8,texture2D(n,vU).r)*smoothstep(.08,-.18,l0)*1.5*(1.-.6*cc);
 vec3 cl=vec3(1.)*max(l0+.04,0.)*1.9+vec3(.010,.014,.03);col=mix(col,cl,cc*.9*(1.-det));col*=1.-det*.9;
 float f=pow(1.-max(dot(N,v),0.),3.);vec3 at=mix(vec3(1.,.38,.16),vec3(.22,.5,1.),smoothstep(-.05,.35,l0));col+=at*f*smoothstep(-.2,.3,l0)*1.2;col+=vec3(.004,.007,.018);gl_FragColor=vec4(col,1.);`));
 g.add(m);
 g.add(new T.Mesh(new T.SphereGeometry(r*1.16,128,80),sm({s:u.s,r:{value:r}},VS,VH+`uniform vec3 s;uniform float r;void main(){vec3 v=normalize(vP-cameraPosition),c=(modelMatrixC*vec4(0.,0.,0.,1.)).xyz;vec3 o=cameraPosition-c;float b=dot(o,v);float d=sqrt(max(dot(o,o)-b*b,0.));vec3 q=normalize(o-min(b,0.)*v);if(b>0.)d=length(o);float h=(d/r-1.)/.16;float a=exp(-max(h,0.)*7.)*(1.-smoothstep(.6,1.,h))*exp(-max(b,0.)/r*9.);float l=dot(q,s);vec3 col=mix(vec3(1.,.35,.15),vec3(.2,.48,1.),smoothstep(-.1,.45,l));gl_FragColor=vec4(col*a*smoothstep(-.4,.5,l)*1.5,1.);`.replace('uniform float r;','uniform float r;uniform mat4 modelMatrixC;'),{side:T.BackSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false})));
 const am=g.children[1];am.material.uniforms.modelMatrixC={value:am.matrixWorld};g.u=u;g.surf=m;return g}
function human(col=0x05060c,rim=0x6f9cff,rs=.9){const g=new T.Group();
 const m=new T.MeshStandardMaterial({color:col,roughness:.75});m.onBeforeCompile=s=>{s.uniforms.rc={value:new T.Color(rim).multiplyScalar(rs)};s.fragmentShader='uniform vec3 rc;\n'+s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=rc*1.1*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),4.);\n#include <opaque_fragment>')};
 const cap=(r,l,x,y,z,p=g,sx=1,sz=1)=>{const e=new T.Mesh(new T.CapsuleGeometry(r,l,8,20),m);e.position.set(x,y,z);e.scale.set(sx,1,sz);e.castShadow=true;p.add(e);return e};
 // unit height ~1
 const tr=new T.Mesh(new T.LatheGeometry([[0,.45],[.07,.452],[.082,.5],[.074,.58],[.088,.68],[.108,.77],[.10,.81],[.062,.838],[.036,.862],[.034,.92]].map(a=>new T.Vector2(...a)),28),m);tr.scale.z=.62;tr.castShadow=true;g.add(tr);
 const hd=new T.Mesh(new T.SphereGeometry(.058,24,20),m);hd.position.y=.94;hd.scale.set(.88,1.15,1);hd.castShadow=true;g.add(hd);
 const J=(x,y,up,lo,r1,r2)=>{const a=new T.Group();a.position.set(x,y,0);g.add(a);cap(r1,up-r1,0,-up/2,0,a);const b=new T.Group();b.position.y=-up;a.add(b);cap(r2,lo-r2,0,-lo/2,0,b);return[a,b]};
 const l=J(-.045,.48,.235,.225,.041,.031),r=J(.045,.48,.235,.225,.041,.031),al=J(-.1,.79,.165,.17,.03,.024),ar=J(.1,.79,.165,.17,.03,.024);
 for(const q of[l,r])cap(.024,.06,0,-.222,.03,q[1]).rotation.x=Math.PI/2;
 al[0].rotation.z=-.09;ar[0].rotation.z=.09;
 g.walk=(p,a=.5)=>{const s=Math.sin(p);l[0].rotation.x=-s*a;r[0].rotation.x=s*a;l[1].rotation.x=Math.max(0,Math.cos(p))*a*1.3;r[1].rotation.x=Math.max(0,-Math.cos(p))*a*1.3;al[0].rotation.x=s*a*.8;ar[0].rotation.x=-s*a*.8;al[1].rotation.x=ar[1].rotation.x=-.35*a*2};
 return g}
const cam=(f=40,n=.1)=>new T.PerspectiveCamera(f,W/H,n,2000);
const additive=(c,o)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false});
const tube=(pts,r,mat,n=120)=>new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),n,r,8),mat);
function rock(r,det=5){const g=new T.IcosahedronGeometry(r,det*6);return g}
// ---- flat earth disc
function disc(sun,r=6){const g=new T.Group();const u={d:{value:day},c:{value:clouds},w:{value:water},s:{value:sun.clone().normalize()},t:{value:0},r:{value:r}};
 const top=new T.Mesh(new T.CircleGeometry(r,160),sm(u,VS,VH+NOISE+`uniform sampler2D d,c,w;uniform vec3 s;uniform float t,r;void main(){vec2 p=vO.xy/r;float q=length(p);float lon=atan(p.y,p.x)/6.2831853+.5;vec2 e=vec2(lon,1.-q*.93);
 vec4 k=textureGrad(d,e,vec2(.0006,0.),vec2(0.,.0006));float cc=textureGrad(c,e+vec2(t,0.),vec2(.0008,0.),vec2(0.,.0008)).a;float wt=textureGrad(w,e,vec2(.0008,0.),vec2(0.,.0008)).r;
 float l=max(s.y,0.)*.9+.25;vec3 col=k.rgb*l*2.3;vec3 v=normalize(cameraPosition-vP),h=normalize(s+v);float wv=fbm(vec3(vP.xz*6.,t*200.))-.48;col+=wt*vec3(1.,.8,.6)*pow(max(h.y+wv*.05,0.),70.)*.9;
 float ice=smoothstep(.915,.96,q+(fbm(vec3(p*22.,1.))-.5)*.07);col=mix(col,vec3(.75,.88,1.)*l*1.5*(.75+.5*fbm(vec3(p*40.,3.))),ice);col=mix(col,vec3(1.)*l*1.6,cc*.75*(1.-ice));gl_FragColor=vec4(col,1.);`));top.rotation.x=-Math.PI/2;g.add(top);
 // rocky underside
 const pr=[];for(let i=0;i<=60;i++){const k=i/60;pr.push(new T.Vector2(r*Math.pow(1-k,.62)*(1-.06*k)+.001,-k*r*.62))}
 const ge=new T.LatheGeometry(pr,220);const P=ge.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.atan2(z,x),k=-y/(r*.62);const n=(Math.sin(a*7)+Math.sin(a*13+1.7)+Math.sin(a*29+y*3)*.6+Math.sin(a*51+y*6)*.4)*.035*Math.min(1,k*6);P.setX(i,x*(1+n));P.setZ(i,z*(1+n));P.setY(i,y*(1+n*2.2))}ge.computeVertexNormals();
 const un=new T.Mesh(ge,sm({s:u.s},VS,VH+NOISE+`uniform vec3 s;void main(){vec3 q=vO*vec3(2.2,1.4,2.2);vec3 N=normalize(gl_FrontFacing?vN:-vN);N=normalize(N+.9*(vec3(fbm(q*2.),fbm(q*2.+4.),fbm(q*2.+8.))-.48));float f=fbm(q*1.6);vec3 a=mix(vec3(.09,.06,.055),vec3(.30,.20,.16),f);a*=.6+.8*fbm(vec3(vO.y*9.+f*3.,vO.xz*.6));
 float l=max(dot(N,s),0.);vec3 col=a*l*3.2+a*vec3(.25,.3,.7)*max(dot(N,normalize(vec3(-.8,-.2,.4))),0.)*1.6+a*.05;gl_FragColor=vec4(col,1.);`,{side:T.DoubleSide}));g.add(un);
 // waterfalls
 const fall=new T.Mesh(new T.CylinderGeometry(r*1.004,r*1.09,r*.42,220,1,true),sm({t:u.t},VS,VH+NOISE+`uniform float t;void main(){float a=vU.x*6.2831853;vec3 c=vec3(cos(a),sin(a),0.);float st=fbm(vec3(c.xy*26.,vU.y*1.6+t*160.));float m=smoothstep(.42,.62,fbm(vec3(c.xy*4.,2.)));float al=pow(vU.y,1.5)*smoothstep(.3,.7,st)*(.25+.75*m);gl_FragColor=vec4(vec3(.45,.72,1.)*al*.85,al);`,{transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));fall.position.y=-r*.21;g.add(fall);
 g.u=u;return g}
const S=[];
// 1 disc
S.push((()=>{const s=new T.Scene(),c=cam(38),sun=V(.75,.55,-.35);space(s);const d=disc(sun);s.add(d);const sg=glow(0xffc890,120,1);sg.position.copy(V(70,62,-260));s.add(sg);
 return{s,c,f(t,D){const u=t/D;d.rotation.y=.6+t*.09;d.u.t.value=t*.004;d.position.y=Math.sin(t*.7)*.12;const r=lerp(39,34,ss(0,1,u)),e=lerp(.2,.5,ss(0,1,u)),a=.35-t*.05;c.position.set(Math.sin(a)*r*Math.cos(e),r*Math.sin(e),Math.cos(a)*r*Math.cos(e));c.lookAt(0,-.7,0)}}})());
// 2 ship
S.push((()=>{const s=new T.Scene(),c=cam(46,.05),RR=62,sd=V(-.13,.06,-1).normalize();
 s.add(new T.Mesh(new T.SphereGeometry(900,48,32),sm({s:{value:sd}},VS,VH+NOISE+`uniform vec3 s;void main(){vec3 d=normalize(vO);float y=max(d.y,0.),g=max(dot(d,s),0.);vec3 c=mix(vec3(.040,.012,.055),vec3(.0012,.002,.012),smoothstep(0.,.42,y));c+=vec3(.75,.20,.06)*exp(-y*13.)*pow(g,7.)*.2;c+=vec3(1.,.45,.16)*pow(g,160.)*.4+vec3(1.,.8,.5)*smoothstep(.9993,.9996,g)*5.;float k=smoothstep(.45,.75,fbm(vec3(d.x*4.,d.y*20.,3.)));c+=k*vec3(.20,.05,.07)*exp(-y*6.)*.2*pow(g,3.);gl_FragColor=vec4(c,1.);`,{side:T.BackSide,depthWrite:false})));
 const st=[];for(let i=0;i<500;i++){const a=rnd()*6.28,y=.25+rnd()*.75,q=Math.sqrt(1-y*y);st.push(q*Math.cos(a)*800,y*800,q*Math.sin(a)*800)}const sgm=new T.BufferGeometry();sgm.setAttribute('position',new T.Float32BufferAttribute(st,3));s.add(new T.Points(sgm,new T.PointsMaterial({size:2*W/1080,sizeAttenuation:false,color:0xbfd0ff,transparent:true,opacity:.6,map:dot,depthWrite:false})));
 const g=new T.PlaneGeometry(110,110,300,300);g.rotateX(-Math.PI/2);const P=g.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i);P.setY(i,-(x*x+z*z)/(2*RR))}g.computeVertexNormals();
 const wu={n:{value:wn},s:{value:sd},t:{value:0}};s.add(new T.Mesh(g,sm(wu,VS,VH+`uniform sampler2D n;uniform vec3 s;uniform float t;void main(){vec3 a=texture2D(n,vP.xz*.11+vec2(t*.012,t*.02)).xzy*2.-1.,b=texture2D(n,vP.xz*.29-vec2(t*.02,-t*.015)).xzy*2.-1.;vec3 v=cameraPosition-vP;float ds=length(v);v/=ds;vec3 N=normalize(vN+vec3(a.x+b.x,0.,a.z+b.z)*.30/(1.+ds*.035));vec3 r=reflect(-v,N);r.y=abs(r.y);float g=max(dot(r,s),0.),f=.03+.97*pow(1.-max(dot(N,v),0.),5.);
 vec3 sky=mix(vec3(.05,.016,.065),vec3(.003,.005,.024),smoothstep(0.,.45,r.y))+vec3(.75,.2,.06)*exp(-r.y*7.)*pow(g,6.)*.4;vec3 c=mix(vec3(.002,.007,.022),sky,min(f*1.2,.9));c+=vec3(1.,.6,.3)*pow(g,260.)*1.1;gl_FragColor=vec4(c,1.);`)));
 // cliff + human
 const pts=[];const cg=new T.IcosahedronGeometry(1,40);const cp=cg.attributes.position;for(let i=0;i<cp.count;i++){let x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i);const n=Math.sin(x*5+z*3)*.08+Math.sin(z*9-y*7)*.06+Math.sin(x*17+y*13)*.025;y=Math.min(y,.25+n*.25);cp.setXYZ(i,x*(1+n)*1.5,y*1.1,z*(1+n)*.9)}cg.computeVertexNormals();const cm=new T.Mesh(cg,new T.MeshStandardMaterial({color:0x0b0b14,roughness:1}));cm.position.set(.75,.95,.25);s.add(cm);
 const h=human(0x030309,0xff9a66,.35);h.position.set(.5,1.24,.0);h.scale.setScalar(.95);h.rotation.y=Math.PI;s.add(h);s.add(new T.HemisphereLight(0x5a5aa0,0x100818,.6));const dl=new T.DirectionalLight(0xff9a60,2.5);dl.position.copy(sd).multiplyScalar(50);s.add(dl);
 // ship
 const sh=new T.Group();const hull=new T.Shape();hull.moveTo(-1.5,.75);hull.quadraticCurveTo(-1.35,.1,-1,-.1);hull.lineTo(1,-.1);hull.quadraticCurveTo(1.5,.2,1.9,.85);hull.quadraticCurveTo(.5,.5,-1.5,.75);const hg=new T.ExtrudeGeometry(hull,{depth:.7,bevelEnabled:true,bevelSize:.12,bevelThickness:.18,bevelSegments:5,curveSegments:20});hg.translate(0,0,-.35);const dk=new T.MeshStandardMaterial({color:0x2a1610,roughness:.8});sh.add(new T.Mesh(hg,dk));
 const sail=new T.MeshStandardMaterial({color:0xe8dccb,roughness:.9,side:T.DoubleSide,emissive:0xff9a60,emissiveIntensity:.10});
 for(const[x,hh]of[[-.75,2.9],[.15,3.7],[1,3]]){const m=new T.Mesh(new T.CylinderGeometry(.03,.05,hh,10),dk);m.position.set(x,.5+hh/2,0);sh.add(m);let y=.95;for(const[w,k]of[[1,.42],[.85,.3],[.62,.2]]){const a=hh*k*.86;const sg=new T.PlaneGeometry(w*.86,a,14,10);const q=sg.attributes.position;for(let i=0;i<q.count;i++){const X=q.getX(i)/(w*.86)*2,Y=q.getY(i)/a*2;q.setZ(i,.2*(1-X*X*.8)*(1-Y*Y*.7));q.setX(i,q.getX(i)*(1-.1*Y))}sg.computeVertexNormals();const e=new T.Mesh(sg,sail);e.position.set(x+.02,y+a/2,.04);sh.add(e);y+=a+.05}}
 s.add(sh);const sl=new T.DirectionalLight(0x8fa6ff,.45);sl.position.set(4,6,10);s.add(sl);
 return{s,c,f(t,D){const u=t/D;wu.t.value=t*2.4;const d=lerp(11,38,Math.pow(ss(-.1,.97,u),.9)),x=lerp(-1.3,-2.2,u);sh.position.set(x,-(x*x+d*d)/(2*RR)+Math.sin(t*1.6)*.03,-d);sh.rotation.set(-d/RR,.62,Math.sin(t*1.1)*.025,'XYZ');
  const z=ss(.22,.62,u),z2=ss(.18,.5,u);c.fov=lerp(46,12,z);c.position.set(lerp(.15,-.5,z2),lerp(2.05,2.15,z2*(1-z)),lerp(4.4,-2,z2));const hy=2.05-.291*(d-2)+.55;c.lookAt(lerp(-.1,x,z),lerp(1.7,hy,z),lerp(-6,-d,z));c.updateProjectionMatrix();h.visible=true}}})());
// 3 sticks
S.push((()=>{const s=new T.Scene(),c=cam(40);space(s,.9);const RR=12,sep=.42;
 const g=new T.SphereGeometry(RR,300,200);const sand=new T.MeshStandardMaterial({color:0xa87f52,roughness:1});sand.onBeforeCompile=q=>{q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;'+NOISE).replace('#include <color_fragment>','#include <color_fragment>\nfloat dn=fbm(vO*1.3);diffuseColor.rgb*=.35+.75*dn;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.25,.15),smoothstep(.5,.75,fbm(vO*.55+4.)));').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nfloat w1=sin(vO.x*9.+fbm(vO*1.1)*16.)*.10;normal=normalize(normal+vec3(w1,0.,0.)+.35*(vec3(fbm(vO*5.),fbm(vO*5.+3.),fbm(vO*5.+7.))-.48));')};
 const e=new T.Mesh(g,sand);e.receiveShadow=true;s.add(e);
 const at=(a,o)=>{const p=new T.Group();p.rotation.z=-a;const q=new T.Group();q.position.y=RR;p.add(q);q.add(o);s.add(p);return q};
 const stick=()=>{const m=new T.Mesh(new T.CylinderGeometry(.06,.07,2.4,16),new T.MeshStandardMaterial({color:0xf2dfc0,roughness:.5,emissive:0xffc890,emissiveIntensity:.4}));m.position.y=1.2;m.castShadow=true;const b=new T.Mesh(new T.CylinderGeometry(.26,.32,.16,24),new T.MeshStandardMaterial({color:0x8a6a48,roughness:.9}));b.position.y=.08;b.castShadow=b.receiveShadow=true;const k=new T.Group();k.add(m,b);return k};
 const A=-.17,B=A+sep;at(A,stick());at(B,stick());const h1=human(0x05050c,0x8fb0ff,.8),h2=human(0x05050c,0x8fb0ff,.8);h1.scale.setScalar(1.25);h2.scale.setScalar(1.25);h1.position.set(-1.0,0,.35);h2.position.set(-.95,0,.5);h1.rotation.y=1.4;h2.rotation.y=1.4;at(A,h1);at(B,h2);
 const sun=V(Math.sin(A),Math.cos(A),0);const dl=new T.DirectionalLight(0xffdcae,3.4);dl.position.copy(sun).multiplyScalar(40);dl.castShadow=true;dl.shadow.mapSize.set(4096,4096);Object.assign(dl.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:60});dl.shadow.bias=-.0004;dl.shadow.normalBias=.02;s.add(dl);s.add(new T.HemisphereLight(0x5570ff,0x1a0a30,.55));
 const rays=[];for(let i=-3;i<=5;i++){const m=new T.Mesh(new T.CylinderGeometry(.018,.018,16,6),additive(0xffc874,.4));m.rotation.z=-A;const px=V(Math.cos(A),-Math.sin(A),0).multiplyScalar(i*1.22+(i==0?0:0));m.userData.b=px;s.add(m);rays.push(m)}
 // highlighted shadow
 const sg=glow(new T.Color(5,2.6,1.),15,1);s.add(sg);
 return{s,c,f(t,D){const u=t/D;const o=sun.clone().multiplyScalar(RR);rays.forEach((m,i)=>{const x=m.userData.b.length()*Math.sign(m.userData.b.x);const surf=Math.sqrt(RR*RR-x*x);m.position.copy(m.userData.b).addScaledVector(sun,surf+8+.0);m.material.opacity=(.18+.22*Math.pow(.5+.5*Math.sin(t*2.2-i*.8),2))*ss(.25,.45,u)});sg.position.copy(sun).multiplyScalar(RR+8).add(V(0,0,-8));
  const k=ss(.1,1,u),a=lerp(-.55,.12,k),k2=ss(.70,.96,u),r=lerp(lerp(19,23,k),9.5,k2);const tg=V(lerp(-.9,.35,ss(.3,.7,u)),RR+lerp(1.4,1.2,k),0);tg.lerp(V(Math.sin(B)*RR+.75,Math.cos(B)*RR+.8,0),k2);c.position.set(tg.x+Math.sin(a)*r,tg.y+lerp(3.5,5.5,k),Math.cos(a)*r);c.lookAt(tg)}}})());
// 4 circumference
S.push((()=>{const s=new T.Scene(),c=cam(36);const sun=V(.35,.4,.9);space(s);const r=5,e=earth(r,sun);s.add(e);const sg=glow(0xffd9a0,60,0);s.add(sg);
 const G=new T.Group();s.add(G);const la=24*Math.PI/180,lb=(24+14)*Math.PI/180,P=(a,q)=>V(Math.cos(a)*q,Math.sin(a)*q,0);
 const lm=new T.MeshBasicMaterial({color:0xffb040,transparent:true,toneMapped:false});lm.depthTest=false;const l1=tube([P(la,0),P(la,r*.6),P(la,r*1.22)],.03,lm,4),l2=tube([P(lb,0),P(lb,r*.6),P(lb,r*1.22)],.03,lm,4);G.add(l1,l2);
 const wm=new T.MeshBasicMaterial({color:0xff8a20,transparent:true,depthWrite:false,toneMapped:false});wm.depthTest=false;wm.side=T.DoubleSide;const wd=new T.Mesh(new T.CircleGeometry(r,40,la,lb-la),wm);G.add(wd);
 const ring=new T.Mesh(new T.TorusGeometry(r*1.045,.045,12,400),new T.MeshBasicMaterial({color:0xffb040,toneMapped:false})),ring2=new T.Mesh(new T.TorusGeometry(r*1.045,.13,12,400),additive(0xff8030,.22));ring.rotation.z=ring2.rotation.z=la;G.add(ring,ring2);const hd=glow(0xffd090,2.6,1);G.add(hd);
 G.rotation.y=-.75;e.rotation.y=-1.29;
 return{s,c,f(t,D){const u=t/D;const w=ss(.02,.2,u);lm.opacity=.95*w*(1-ss(.85,1,u)*.4);wm.opacity=.4*w;const k=ss(.36,.9,u);const n=Math.floor(400*k)*12*6;ring.geometry.setDrawRange(0,1e9);const idx=ring.geometry.index.count;
  // torus indices ordered by radial then tubular: use clip via custom onBefore
  ring.material.userData.k.value=k;ring2.material.userData.k.value=k;ring.visible=ring2.visible=k>0.002;const a=la+k*6.2831853;hd.position.copy(P(a,r*1.045));hd.visible=k>0.002;hd.material.opacity=1-ss(.92,1,u)*.6;
  e.u.off.value=t*.002;const an=lerp(.12,-.3,ss(0,1,u)),d=lerp(28,33,ss(.15,.8,u));c.position.set(Math.sin(an)*d,lerp(3,5.5,u),Math.cos(an)*d);c.lookAt(0,0,0)},init(){for(const m of[ring,ring2]){const k={value:0};m.material.userData.k=k;m.material.onBeforeCompile=q=>{q.uniforms.kk=k;q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying float vA;').replace('#include <begin_vertex>','#include <begin_vertex>\nvA=uv.x;');q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying float vA;uniform float kk;').replace('#include <clipping_planes_fragment>','if(vA>kk)discard;')}}}}})());
// 5 eclipse
S.push((()=>{const s=new T.Scene(),c=cam(40);space(s,.8);const u5={m:{value:moon},p:{value:new T.Vector2()},t:{value:0}};const m=new T.Mesh(new T.SphereGeometry(4,160,100),sm(u5,VS,VH+NOISE+`uniform sampler2D m;uniform vec2 p;void main(){vec3 N=normalize(vN),v=normalize(cameraPosition-vP);float a=texture2D(m,vU).r,ax=texture2D(m,vU+vec2(.0012,0.)).r,ay=texture2D(m,vU+vec2(0.,.002)).r;vec3 B=normalize(N+vec3(a-ax,a-ay,0.)*2.2);float l=pow(max(dot(B,normalize(vec3(-.25,.25,1.))),0.),.7);float al=pow(a,1.25);
 float d=length(vP.xy-p);float sh=smoothstep(8.35,8.9,d);vec3 lit=al*l*vec3(1.,.96,.9)*1.75;float dp=smoothstep(8.8,1.,d);vec3 red=al*l*mix(vec3(.62,.17,.06),vec3(.20,.03,.02),dp);vec3 col=mix(red,lit,sh);col+=al*l*vec3(.05,.10,.16)*exp(-pow((d-8.65)*3.,2.));gl_FragColor=vec4(col,1.);`));s.add(m);m.rotation.y=-Math.PI/2;
 const hl=glow(0xbfd0ff,22,.30);hl.position.z=-5;s.add(hl);const hz=glow(0x4a6cff,17,.5);hz.position.set(0,-8.2,1);hz.scale.set(26,9,1);s.add(hz);
 const hg=new T.PlaneGeometry(40,20,200,60);const q=hg.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i);q.setZ(i,Math.exp(-x*x*.10)*1.1+Math.sin(x*1.1+1)*.2+Math.sin(x*3.1+y*2)*.04+Math.sin(x*7+y*5)*.015-y*y*.05)}hg.rotateX(-Math.PI/2);hg.computeVertexNormals();const hill=new T.Mesh(hg,new T.MeshStandardMaterial({color:0x0a0c18,roughness:1}));hill.position.set(0,-8.3,6);s.add(hill);s.add(new T.HemisphereLight(0x3a4a90,0x05050a,.7));const bl=new T.DirectionalLight(0x9db4ff,1.6);bl.position.set(0,6,-8);s.add(bl);
 const a=human(0x020207,0xa8bcff,.9),b=human(0x020207,0xa8bcff,.9);a.scale.setScalar(1.25);b.scale.setScalar(.82);a.position.set(-.3,-7.02,6);b.position.set(.42,-7.05,6);a.rotation.y=b.rotation.y=Math.PI;s.add(a,b);
 return{s,c,f(t,D){const u=t/D;const k=lerp(-13.2,-5.2,ss(-.05,1.05,u));u5.p.value.set(k*.86,-k*.42*-1);hl.material.opacity=lerp(.34,.12,u);hl.material.color.setRGB(lerp(.75,1,u),lerp(.82,.45,u),lerp(1,.3,u));c.position.set(0,-4.6,lerp(24,21.5,ss(0,1,u)));c.lookAt(0,-1.9,0)}}})());
// 6 gravity on disc
S.push((()=>{const s=new T.Scene(),c=cam(40),sun=V(.55,.65,.5);space(s);const r=6,d=disc(sun,r);s.add(d);d.rotation.y=2.2;s.add(new T.HemisphereLight(0x8090ff,0x201040,1));const dl=new T.DirectionalLight(0xffe0c0,2);dl.position.copy(sun);s.add(dl);
 const h=human(0x05060c,0xffb070,1.3);const hp=new T.Group();h.scale.setScalar(1.6);h.rotation.y=Math.PI/2;hp.add(h);s.add(hp);
 const core=glow(0xff9040,5,.9,false);core.position.y=-1.4;s.add(core);
 const fl=[];for(let i=0;i<22;i++){const a=i/22*6.283+.07;const f=q=>{const R0=r*1.02*(1-q);return V(Math.cos(a)*R0,.55*Math.pow(1-q,.5)*(.4+1.2*q)*(1-q*.6)-1.4*q*q*q+.12,Math.sin(a)*R0)};const pts=[];for(let j=0;j<=20;j++)pts.push(f(j/20));const k={value:0};const mt=sm({k,o:{value:1}},VS,VH+`uniform float k,o;void main(){float x=fract(vU.x*1.6-k);float a=pow(x,5.)*smoothstep(0.,.08,vU.x)*smoothstep(1.,.85,vU.x)+.07;gl_FragColor=vec4(vec3(1.,.55,.2)*a*1.5*o,1.);`,{transparent:true,blending:T.AdditiveBlending,depthWrite:false});s.add(tube(pts,.028,mt,60));fl.push([mt,i*.37])}
 return{s,c,f(t,D){const u=t/D;d.u.t.value=t*.004;const w=ss(.02,.92,u),x=lerp(.8,5.35,w);const tl=Math.pow(x/r,1.5)*.95;hp.position.set(x,.02,0);hp.rotation.z=-tl;h.walk(t*5.2*(1-.35*u),.5*(1-ss(.93,1,u)*.7));fl.forEach(([m,p])=>{m.uniforms.k.value=t*.42+p;m.uniforms.o.value=ss(.05,.25,u)});core.material.opacity=.5*ss(.05,.3,u)*(1+.15*Math.sin(t*3));
  const k=ss(0,1,u);c.position.set(lerp(1,6.4,k),lerp(6.2,3.2,k),lerp(23,14.5,k));c.lookAt(lerp(.4,5.0,k),lerp(-.6,.5,k),0)}}})());
// 7 pull back
S.push((()=>{const s=new T.Scene(),c=cam(42,.01),sun=V(-.25,.05,-1);space(s);const r=10,e=earth(r,sun,{det:.55});s.add(e);e.rotation.set(-.75,-1.92,0);const hh=.07;const h=human(0x020206,0xffb080,.25);h.scale.setScalar(hh);h.position.y=r-.0004;h.rotation.y=Math.PI;s.add(h);const sg=glow(0xffc48a,260,1);sg.position.copy(sun).multiplyScalar(560);s.add(sg);s.add(new T.HemisphereLight(0x5060a0,0x100818,.6));const dl=new T.DirectionalLight(0xffc090,3);dl.position.copy(sun);s.add(dl);
 return{s,c,f(t,D){const u=t/D;const k=ss(.18,1.02,u);const sk=ss(.35,.95,u),sv=V(lerp(-.12,-.8,sk),lerp(.03,.4,sk),lerp(-1,.55,sk)).normalize();if(sk>0&&sk<1){sv.set(lerp(-.12,-.8,sk)-Math.sin(sk*3.14)*.8,lerp(.03,.4,sk),lerp(-1,.55,sk)).normalize()}e.u.s.value.copy(sv);sg.position.copy(sv).multiplyScalar(560);dl.position.copy(sv);const d=.26*Math.pow(56/.26,k);const el=lerp(.10,.42,ss(.1,.9,k));const tg=V(0,lerp(r+.05,0,Math.pow(k,2.2)*.0+ss(.45,1,k)),0);e.u.det.value=.9*(1-ss(.15,.6,k));const a=lerp(.25,-.1,u);c.position.set(tg.x+Math.sin(a)*Math.cos(el)*d,Math.max(tg.y+Math.sin(el)*d,0),tg.z+Math.cos(a)*Math.cos(el)*d);const pl=c.position.length();if(pl<r+.02)c.position.multiplyScalar((r+.02)/pl);c.near=Math.max(.01,d*.02);c.updateProjectionMatrix();c.lookAt(tg)}}})());
// 8 finale
S.push((()=>{const s=new T.Scene(),c=cam(38),sun=V(.6,.05,.8);space(s,1.2);const e=earth(6.6,sun);e.position.set(0,.6,-24);s.add(e);
 const g=new T.IcosahedronGeometry(1,60),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const n=Math.sin(x*4+z*3)*.07+Math.sin(z*8-y*6)*.05+Math.sin(x*15+y*11+z*9)*.02;y=y>0?y*.22+n*.5*(1-Math.exp(-(x*x+z*z)*6)):y*1.1;p.setXYZ(i,x*(1+n)*4.4,y*1.6,z*(1+n)*3)}g.computeVertexNormals();const rk=new T.Mesh(g,new T.MeshStandardMaterial({color:0x4a4a5c,roughness:1,bumpMap:moon,bumpScale:3}));rk.position.set(0,-4.4,0);s.add(rk);
 const h=human(0x030308,0x86b4ff,1.3);h.scale.setScalar(1.15);h.position.set(0,-4.07,0);h.rotation.y=Math.PI;s.add(h);const dl=new T.DirectionalLight(0xffe8d0,3);dl.position.copy(sun);s.add(dl);s.add(new T.HemisphereLight(0x3a62c0,0x080810,.7));
 return{s,c,f(t,D){const u=t/D;e.rotation.set(.3,-1.2+t*.05,0);e.u.off.value=t*.002;c.position.set(lerp(.2,-.2,u),lerp(-2.9,-2.2,u),lerp(12,15.5,ss(0,1,u)));c.lookAt(0,lerp(-1.2,-.2,u),0)}}})());
S.forEach(x=>x.init&&x.init());
window.frame=(i,t,D)=>{const F=.22;R.toneMappingExposure=1.05*Math.min(1,(t+.03)/F)*((i<7)?Math.min(1,(D-t)/F):Math.min(1,(D-t)/.7));S[i].f(t,D);R.render(S[i].s,S[i].c);return R.domElement.toDataURL('image/jpeg',.95)};
window.ready=1;
