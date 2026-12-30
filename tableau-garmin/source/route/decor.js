/* Style route, « La Ligne bleue » : une ville. Chaque tour est une semaine de course, haute comme ses kilomètres.
   En lignes dorées, les courses à venir : des tours à construire. Devant, la route de course et sa ligne bleue. */
const MOODS = {
  jour:   { s0: '#08204f', s1: '#1c5495', s2: '#669bcb', s3: '#f6bf97', s4: '#ffe4b4', sun: '#ffc48c', sunI: 2.5, amb: '#7fa3dc', ambI: .72, haze: '#a49fbc', hazeS: '#ffd6a6', hz: .017, star: 0, moon: 0, side: 1, sx: .80, sy: .045, disc: 1, cloud: .62, line: '#ffd45e', exp: 1.0, hy: .40, shore: '#1b2338', deep: '#16274a', win: .16 },
  nuit:   { s0: '#02030d', s1: '#060b24', s2: '#0e183e', s3: '#212550', s4: '#54405f', sun: '#a9c0ff', sunI: .50, amb: '#2b3a78', ambI: .48, haze: '#1d234e', hazeS: '#40365e', hz: .014, star: .85, moon: 1, side: 0, sx: .80, sy: .26, disc: 0, cloud: .14, line: '#9fc0ff', exp: 1.0, hy: .40, shore: '#070a18', deep: '#050817', win: 1 },
  sortie: { s0: '#211d58', s1: '#5b428c', s2: '#c4708a', s3: '#ffa473', s4: '#ffdf9f', sun: '#ffb274', sunI: 2.7, amb: '#8f86cc', ambI: .72, haze: '#c78d9c', hazeS: '#ffc78f', hz: .018, star: 0, moon: 0, side: 0, sx: .17, sy: .030, disc: 1, cloud: .7, line: '#ffe08a', exp: 1.0, hy: .40, shore: '#241d3c', deep: '#221d48', win: .30 },
  saison: { s0: '#040826', s1: '#0c1f5e', s2: '#24409a', s3: '#6c67c2', s4: '#e2a0ae', sun: '#d6bfff', sunI: 1.15, amb: '#4f6ac8', ambI: .60, haze: '#33408a', hazeS: '#8b78bb', hz: .016, star: .5, moon: 0, side: 1, sx: .62, sy: -.03, disc: .28, cloud: .35, line: '#ffd23f', exp: 1.0, hy: .42, shore: '#0a1030', deep: '#070d2a', win: .72 },
  perf:   { s0: '#04306f', s1: '#1163b4', s2: '#47a1de', s3: '#a8dcf1', s4: '#eef9f5', sun: '#fff4dc', sunI: 2.9, amb: '#86b6ea', ambI: .82, haze: '#a6cfe8', hazeS: '#e4f3f0', hz: .012, star: 0, moon: 0, side: 1, sx: .86, sy: .22, disc: .8, cloud: .6, line: '#ffd45e', exp: 1.0, hy: .42, shore: '#12305a', deep: '#0b2c58', win: .03 },
  entr:   { s0: '#04172e', s1: '#0b4059', s2: '#2f868b', s3: '#8dbb98', s4: '#f2dca0', sun: '#ffe29a', sunI: 2.5, amb: '#5fa6a6', ambI: .70, haze: '#5f9a8e', hazeS: '#dcd29a', hz: .017, star: .1, moon: 0, side: 1, sx: .72, sy: .030, disc: 1, cloud: .5, line: '#ffe07a', exp: 1.0, hy: .42, shore: '#0c2a30', deep: '#082430', win: .22 },
  annee:  { s0: '#1a0f3f', s1: '#59266f', s2: '#bd4a74', s3: '#ff8567', s4: '#ffc887', sun: '#ff9f70', sunI: 2.9, amb: '#8a6cc4', ambI: .66, haze: '#bd6a86', hazeS: '#ffb482', hz: .016, star: .16, moon: 0, side: 1, sx: .95, sy: .02, disc: 1, cloud: .6, line: '#ffd45e', exp: 1.0, hy: .42, shore: '#26132f', deep: '#22133a', win: .42 }
};
const MONDE = {
  // la ville au loin, dans la brume
  lointain: ` {float X=(uv.x*asp+par*.35);float k1=floor(X*31.),k2=floor(X*47.+9.),q=vn(vec2(X*1.9+4.,5.)),aa=1.5/res.y/hy;
  float a1=.020+.110*pow(hs(vec2(k1,3.)),2.6)*q+.012*hs(vec2(floor(X*88.),1.)),a2=.012+.060*pow(hs(vec2(k2,8.)),2.)*vn(vec2(X*2.6+20.,2.))+.010*hs(vec2(floor(X*120.),4.));
  vec3 hh=mix(haze,hazeS,exp(-abs(uv.x-sx)*2.)*.8);c=mix(c,mix(hh,s3,.35)*.97,smoothstep(-aa,aa,a1-e)*.55*bk);
  float m2=smoothstep(-aa,aa,a2-e);c=mix(c,hh*.86+s2*.05,m2*.72*bk);vec2 fw=floor(vec2(X*300.,e*520.));c+=vec3(1.,.72,.40)*step(.86,hs(fw))*m2*win*.30*smoothstep(.0,.006,e);}
`,
  // premier plan : la route, la ligne bleue, le public, les lampadaires et les arbres du quai
  avant: `float prof(float x){float u=clamp((x-shx)/shw,0.,1.);return texture(tp,vec2(u,.5)).r;}
float ground(float x){return sb-sa*prof(x);}
vec3 aff(vec3 c){return pow(clamp(c,0.,1.),vec3(1./2.2));}
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;return smoothstep(r+.6,r-.4,length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)));}
vec3 maillot(float r){return r<.16?vec3(.96,.78,.12):r<.32?vec3(.12,.40,.98):r<.46?vec3(.93,.94,.97):r<.60?vec3(.92,.27,.24):r<.72?vec3(.12,.68,.56):r<.84?vec3(.98,.52,.18):vec3(.36,.38,.52);}
// un rang de spectateurs ; v = hauteur au-dessus du sol (px), X = position le long de la route (px)
vec4 gens(float X,float v,float s){float u=X/8.6+s*.47,id=floor(u),f=(fract(u)-.5)*8.6;float g=smoothstep(.40,.62,fbm(vec2(id*.034+3.1,s*.6+2.)));float r=hs(vec2(id,11.+s));if(r>g*1.02)return vec4(0.);
 float h=18.+5.*hs(vec2(id,4.+s)),r2=hs(vec2(id,7.+s));v-=r2>.55?abs(sin(time*(4.+r2*2.)+id*1.7))*2.2:0.;f-=(r2-.5)*2.;if(v<-3.||v>h+8.)return vec4(0.);
 float t=smoothstep(3.1,2.3,length(vec2(f,v-h+3.))),lar=3.5-.9*smoothstep(h*.45,h*.2,v),co=smoothstep(lar+.6,lar-.4,abs(f))*smoothstep(h-5.6,h-6.8,v+abs(f)*.5)*step(-3.,v);
 float br=0.;if(r2>.55){br=max(seg(vec2(f,v),vec2(-2.8,h-8.),vec2(-5.2,h+1.),.9),seg(vec2(f,v),vec2(2.8,h-8.),vec2(4.8,h+2.2),.9));}
 vec3 hab=mix(maillot(hs(vec2(id,21.+s))),vec3(.10,.12,.20),smoothstep(h*.46,h*.40,v));vec3 peau=mix(vec3(.88,.68,.52),vec3(.38,.25,.18),step(.62,hs(vec2(id,31.+s))));
 vec3 q=mix(hab,peau,max(t,br*.9));q=mix(q,vec3(.16,.12,.12),t*smoothstep(h-2.6,h-1.6,v));return vec4(q,max(max(t,co),br));}
`,
  scene: `vec3 scene(vec2 p){ // p.y : 0 en haut
 vec3 c=texture(tx,vec2(p.x,1.-p.y)).rgb;float g=ground(p.x),k=1.+.5*fol,y=(p.y-g)*px/k,X=(p.x-shx)*asp*px/k,T=16.;if(y<-92.)return c;
 vec3 lum=mix(aff(haze),aff(hazeS),exp(-abs(p.x-sx)*2.6)*.8);float cl=dot(lum,vec3(.3,.5,.2)),jour=1.-moon,eclat=mix(.34,1.02,smoothstep(.10,.72,cl));vec3 teinte=mix(vec3(1.),lum/max(.12,cl),.45)*eclat;
 if(y<0.&&tree>.01){float v=-y;
  // arbres du quai : tronc et couronne ronde
  {float u=X/96.+.31;for(int i=-1;i<=1;i++){float id=floor(u)+float(i);float r=hs(vec2(id,2.2));if(r<.46)continue;float cx=(id+.5+.34*(hs(vec2(id,5.))-.5)-u)*96.,h=44.+16.*hs(vec2(id,8.)),ra=15.+5.*hs(vec2(id,9.));vec2 q=vec2(-cx,v-h);
    float fe=length(q*vec2(1.,1.12))-ra+5.*(fbm(q*.16+id)-.5)*2.;float m=smoothstep(1.2,-1.2,fe);float tr=smoothstep(1.9,1.1,abs(q.x))*step(v,h);
    float l=clamp(.5+.5*dot(normalize(q+.001),normalize(vec2((sx-p.x)*3.,.8)))+.5*(fbm(q*.30+id*3.)-.5),0.,1.);vec3 fc=mix(vec3(.06,.13,.13),mix(vec3(.30,.47,.22),lum,.24),l*l)*mix(.42,1.12,jour)*eclat;fc+=vec3(1.,.62,.28)*win*.10*smoothstep(ra,-ra,q.y);
    c=mix(c,vec3(.10,.09,.10)*eclat,tr*tree);c=mix(c,fc,m*tree);}}
  // lampadaires
  {float u=X/192.,id=floor(u+.5),q=(u-id)*192.;float m=max(seg(vec2(q,v),vec2(0.,0.),vec2(0.,57.),.95),max(seg(vec2(q,v),vec2(0.,57.),vec2(9.,61.),.8),smoothstep(3.6,2.6,length(vec2(q-10.5,(v-59.5)*1.5)))));
   c=mix(c,vec3(.13,.15,.21)*eclat,m*tree);float dl=length(vec2(q-10.5,v-58.));c+=vec3(1.,.74,.42)*win*tree*(1.1*exp(-dl*.55)+.34*exp(-dl*.085));}
  // public, sur deux rangs, derrière les barrières
  if(v<34.&&jour>.02){for(int i=0;i<2;i++){float s=float(1-i);vec4 q=gens(X+s*3.,v-s*4.5,s);c=mix(c,q.rgb*teinte*mix(1.,.80,s),q.a*tree*jour);}}
  // barrières, avec leurs bâches de couleur
  if(v<12.){float b=X/42.,id=floor(b),f=fract(b)*42.,r=hs(vec2(id,17.));float ca=smoothstep(.9,.2,abs(v-11.))+smoothstep(.7,.1,abs(mod(f,4.2)-2.1))*step(v,11.)*.55+smoothstep(1.2,.4,min(f,42.-f))*step(v,11.6);
   vec3 mc=vec3(.62,.67,.76);float bache=step(1.8,f)*step(f,40.2)*step(1.6,v)*step(v,9.8)*step(.30,r);vec3 bc=r<.62?vec3(.08,.32,.93):r<.82?vec3(.96,.78,.14):vec3(.93,.95,.98);bc*=.92+.08*step(.5,fract(f/8.));
   c=mix(c,mix(mc,bc,bache)*teinte,clamp(max(ca*.8,bache),0.,1.)*tree*jour);}}
 // la route
 if(y>=-.7){float a=smoothstep(-.7,.5,y);vec3 bi=mix(vec3(.15,.17,.23),lum*.62,.42)*mix(.55,1.,smoothstep(.08,.5,cl));bi*=.94+.12*vn(vec2(X*.8,y*3.));bi*=mix(.90,1.10,clamp(y/T,0.,1.));bi+=aff(sun)*disc*.20*exp(-abs(p.x-sx)*4.);
  float tir=step(fract(X/34.),.52);bi=mix(bi,vec3(.93)*mix(.6,1.,eclat),smoothstep(.75,.25,abs(y-T*.17))*tir*.62);
  // la ligne bleue
  float lb=smoothstep(1.75,1.05,abs(y-T*.60));bi+=vec3(.02,.16,.60)*exp(-abs(y-T*.60)*.55)*.36;bi=mix(bi,vec3(.13,.47,1.)*mix(.86,1.1,eclat),lb*.96);
  // le bord du quai, puis son mur
  float mu=smoothstep(T-.5,T+.6,y);vec3 m=mix(aff(shore)*.86,lum*.34,.22)*(.90+.16*step(.06,fract(X/23.))*step(.5,1.-.5*step(T+7.,y)));m=mix(m,lum*.78,smoothstep(1.3,.4,abs(y-T-1.)));
  bi=mix(bi,m,mu);c=mix(c,bi,a);}
 return c;}
`,
  programme(d, mk, common) {
    d.ville = mk(`layout(location=0) in vec3 a;layout(location=1) in vec3 na;layout(location=2) in vec4 i0;layout(location=3) in vec4 i1;layout(location=4) in vec4 i2;uniform mat4 vp;uniform float grow;out vec3 w,n,lo;flat out vec3 nl;flat out vec4 g0,g1,g2;
void main(){float h=i1.y*grow,y=i1.x*grow+a.y*h*(1.-i2.x*(a.x+.5)),ct=cos(i2.w),st=sin(i2.w);vec2 q=vec2(a.x*i0.z,a.z*i0.w);w=vec3(i0.x+q.x*ct+q.y*st,y,i0.y-q.x*st+q.y*ct);nl=na;vec3 m=na;if(na.y>.5&&i2.x!=0.)m=normalize(vec3(i2.x*i1.y/i0.z,1.,0.));n=vec3(m.x*ct+m.z*st,m.y,m.z*ct-m.x*st);lo=vec3(a.x+.5,a.y,a.z+.5);g0=i0;g1=i1;g2=i2;gl_Position=vp*vec4(w,1);}`,
      common + `in vec3 w,n,lo;flat in vec3 nl;flat in vec4 g0,g1,g2;out vec4 o;uniform vec3 cam,amb,line;uniform float sunI,ambI,hz,side,grow,d0;
void main(){
 float ty=g1.w,sd=g1.z;vec3 L=normalize(vec3(mix(-1.,1.,side),.42,-.46)),v=w-cam;float d=length(v);vec3 dir=v/d;vec2 sp=gl_FragCoord.xy/res;float toS=exp(-abs(sp.x-sx)*2.2);vec3 hc=mix(haze,hazeS,toS*.75);
 float alt=w.y,dd=max(d-d0,0.),f=1.-exp(-dd*hz*(.50+1.9*exp(-max(alt,0.)*.75)));f=clamp(f+smoothstep(.95,.0,alt)*.30,0.,.985);
 bool front=abs(nl.y)<.5,cote=abs(nl.x)>.5;float la=cote?g0.w:g0.z,hu=(cote?lo.z-.5:lo.x-.5)*la,nb=max(2.,floor(la/(ty<.5?.15:.122)));vec2 ce=vec2((hu/la+.5)*nb,w.y/(ty<.5?.16:.142)),id=floor(ce)+(cote?vec2(40.,0.):vec2(0.)),q=fract(ce),fw=fwidth(ce);
 vec3 c;
 if(ty>2.5&&ty<4.5||ty>6.5){ // l'avenir : plans dorés
  float or=ty>6.5?.0:1.;vec2 e=front?vec2(min(lo.x,1.-lo.x)*g0.z+min(lo.z,1.-lo.z)*g0.w*0.,min(lo.y,1.-lo.y)*g1.y):vec2(min(lo.x,1.-lo.x)*g0.z,min(lo.z,1.-lo.z)*g0.w);if(front&&cote)e.x=min(lo.z,1.-lo.z)*g0.w;
  vec2 fe=max(fwidth(e),vec2(1e-4));float ar=max(1.-smoothstep(.9,2.1,e.x/fe.x),1.-smoothstep(.9,2.1,e.y/fe.y)),et=0.;if(front){float r=ce.y/3.;et=(1.-smoothstep(.6,1.5,abs(fract(r-.5)-.5)/max(fwidth(r),1e-4)))*smoothstep(.6,.2,fwidth(r));float r2=ce.x/2.;et=max(et,.6*(1.-smoothstep(.6,1.4,abs(fract(r2-.5)-.5)/max(fwidth(r2),1e-4)))*smoothstep(.6,.2,fwidth(r2)));}
  vec3 base=ty>6.5?mix(hc*.20+s1*.40,hc,f*.55):mix(hc*.10+s1*.34,hc,f*.30);vec3 li=ty>6.5?mix(line,hc*1.4,.80):line;c=base+li*(ty>6.5?ar*.16+et*.03:ar*1.35+et*.42+.05+.10*lo.y);if(ty>3.5&&ty<4.5)c=line*1.05;f*=ty>6.5?.8:.45;
 }else if(ty>4.5&&ty<5.5){ // rues, vues de loin
  c=vec3(.05,.055,.07)*(amb*ambI+sun*sunI*.25)+vec3(1.,.58,.25)*win*(.10+.5*pow(vn(w.xz*vec2(3.,2.)),6.));
 }else{
  float r=hs(vec2(sd*91.,3.));bool verre=ty>.5&&ty<1.5;
  vec3 al=verre?mix(vec3(.10,.125,.16),vec3(.24,.24,.245),r):ty>5.5?vec3(.05,.055,.07):r<.42?vec3(.40,.345,.275):r<.66?vec3(.34,.24,.19):r<.86?vec3(.43,.41,.385):vec3(.26,.27,.30);
  float dif=max(dot(n,L),0.),occ=mix(.40,1.,smoothstep(0.,1.3,alt));vec3 em=vec3(0.);
  if(front&&ty<2.5){
   float net=smoothstep(.95,.42,max(fw.x,fw.y));vec2 b=verre?vec2(.12,.15):vec2(.25,.27);float vi=smoothstep(b.x-fw.x*.7,b.x+fw.x*.3,q.x)*smoothstep(1.-b.x+fw.x*.7,1.-b.x-fw.x*.3,q.x)*smoothstep(b.y-fw.y*.7,b.y+fw.y*.3,q.y)*smoothstep(1.-b.y*.7+fw.y*.7,1.-b.y*.7-fw.y*.3,q.y);
   float couv=verre?.62:.30;vi=mix(couv,vi,net);
   // le ciel se reflète dans les vitres : la brume en bas, le bleu en haut, le soleil sur la face éclairée
   float mi=clamp(alt/8.+.16*(r-.5)+.05*sin(hu*9.+r*20.),0.,1.);vec3 env=mix(mix(s2,s3,.42)*.62,mix(s1,s2,.40)*1.02,smoothstep(-.12,.52,mi));env=mix(env,sun*sunI*.21+env*.55,dif*dif*(1.-moon)*.85);
   vec3 mur=al*(sun*sunI*dif*(1.18-.75*moon)+amb*ambI*(.34+.3*lo.y))*occ,vitre=mix(mur*.26,env,verre?.88:.40)*mix(.55,1.,occ);
   c=mix(mur,vitre,vi*(verre?.94:.80));if(verre)c*=1.+.10*(hs(id+sd*9.)-.5)*net;
   // arête claire à l'angle, joints d'étage
   c+=sun*sunI*.05*smoothstep(.035,.0,min(lo.x,1.-lo.x)*g0.z)*dif*(cote?0.:1.);
   // fenêtres allumées : chaque immeuble a son rythme et sa couleur
   float h1=hs(id+sd*vec2(37.,11.)),bur=hs(vec2(id.y,sd*71.)),chaud=step(.30,hs(vec2(sd*13.,5.))),pr=win*mix(.16,.44,hs(vec2(sd*29.,8.)))*(verre?1.:.92)*(.72+.75*step(.80,bur));float al1=mix(pr*.85,step(h1,pr),net),ec=.25+1.05*pow(hs(id+sd*5.),1.6);vec3 tl=mix(vec3(.66,.80,1.),mix(vec3(1.,.56,.20),vec3(1.,.74,.42),hs(id*1.7+sd)),chaud);
   em=tl*al1*vi*ec*mix(.50,1.0,win);
   // couronne lumineuse des grandes tours
   if(g2.z>.01){float hau=(g1.x+g1.y)-alt/max(grow,.01);em+=mix(vec3(1.,.80,.50),vec3(.34,.58,1.),step(.5,g2.y))*g2.z*(.10+1.1*win)*smoothstep(.17,.05,hau);}
  }else{c=al*(sun*sunI*dif*1.35+amb*ambI*(.40+.5*max(n.y,0.)))*occ;if(ty<.5&&n.y>.5)c=vec3(.15,.17,.20)*(sun*sunI*dif*1.4+amb*ambI*.95);if(ty>5.5&&lo.y>.93)em=vec3(1.,.16,.10)*(1.2+1.2*sin(time*2.+sd*40.))*(.3+win);}
  // toits de zinc
  if(ty<.5&&front){float hau=g1.y-alt/max(grow,.01);float z=smoothstep(.16,.13,hau);c=mix(c,vec3(.13,.155,.19)*(sun*sunI*dif*1.3+amb*ambI*.7),z);em*=1.-z*.8;}
  c+=em;c+=vec3(1.,.50,.18)*win*win*.30*exp(-alt*3.);
 }
 c=mix(c,hc,f);o=vec4(tone(c),1);}`);
    const gl = d.gl, F = [[[-.5, 0, -.5], [.5, 0, -.5], [.5, 1, -.5], [-.5, 1, -.5], [0, 0, -1]], [[.5, 0, -.5], [.5, 0, .5], [.5, 1, .5], [.5, 1, -.5], [1, 0, 0]], [[-.5, 0, .5], [-.5, 0, -.5], [-.5, 1, -.5], [-.5, 1, .5], [-1, 0, 0]], [[-.5, 1, -.5], [.5, 1, -.5], [.5, 1, .5], [-.5, 1, .5], [0, 1, 0]]], V = [];
    F.forEach(f => [0, 1, 2, 0, 2, 3].forEach(i => V.push(...f[i], ...f[4]))); d.cube = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, d.cube); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); d.nV = V.length / 6;
  },
  // une ville : une tour par semaine, des immeubles bas tout autour
  construire(d, peaks, fini) {
    let s = 20270411; const rn = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }, B = [];
    // type : 0 immeuble, 1 tour de verre, 2 tour de pierre, 3 plan doré, 4 or plein, 5 rue, 6 antenne, 7 plan pâle
    const bloc = (x, z, w, p, y, h, type, g, o = {}) => B.push(x, z, w, p, y, h, g, type, o.pente || 0, o.teinte || 0, o.cour || 0, o.angle || 0);
    const P = peaks.map(p => ({ ...p })), futur = d.today + .6, pleines = P.filter(p => !p.f).map(p => p.h).sort((a, b) => b - a), grand = pleines[5] || 99;
    P.forEach((p, i) => { const g = i => { const v = Math.sin((p.f ? 900 + p.c * 7.3 : p.s * 12.9898) + i * 78.233) * 43758.5453; return v - Math.floor(v) }, h = p.h, x = p.x, z = p.z; p.mx = x; p.mz = z; p.mh = h;
      const an = { angle: (g(12) > .5 ? 1 : -1) * (.40 + .16 * g(13)) }, C = Math.cos(an.angle), Z = Math.sin(an.angle);
      if (p.f) { const w = .60 + .04 * h, e = h > 2.2; bloc(x, z, w, w, 0, h * (e ? .70 : 1), 3, g(1), an); if (e) { bloc(x, z, w * .74, w * .74, h * .70, h * .22, 3, g(2), an); bloc(x, z, w * .44, w * .44, h * .92, h * .08, 3, g(3), an) }
        if (e && p.but) { const t = h + .55; bloc(x + w * .62, z, .045, .045, 0, t, 4, 0); bloc(x + w * .62 - .52, z, 1.55, .04, t - .16, .05, 4, 0); bloc(x + w * .62 + .34, z, .16, .10, t - .30, .16, 4, 0); bloc(x + w * .62 - .95, z, .012, .012, t - .75, .60, 4, 0); p.mh = t } return }
      if (h < .3) return; const w = Math.min(.72, .46 + .16 * g(1) + .014 * h), pr = .44 + .18 * g(2), k = g(3), ty = g(4) < .66 ? 1 : 2, top = h >= grand - 1e-6 && h > 2.4, o = { cour: h > 3 ? (top ? 1 : g(5) > .5 ? .5 : 0) : 0, teinte: g(6), ...an };
      if (h > 2.6 && k < .34) { bloc(x, z, w, pr, 0, h * .60, ty, g(7), an); bloc(x, z, w * .76, pr * .76, h * .60, h * .26, ty, g(7), an); bloc(x, z, w * .50, pr * .5, h * .86, h * .14, ty, g(7), o) }
      else if (h > 2 && k < .58) bloc(x, z, w * .92, pr, 0, h, 1, g(7), { ...o, pente: .11 });
      else if (h > 1.8 && k < .80) { bloc(x - w * .25 * C, z + w * .25 * Z, w * .47, pr, 0, h, ty, g(7), o); bloc(x + w * .26 * C, z - w * .26 * Z, w * .49, pr * .9, 0, h * .84, ty, g(8), an) }
      else { bloc(x, z, w, pr, 0, h * .965, ty, g(7), o); bloc(x, z, w * .55, pr * .55, h * .965, h * .035, 2, .1, an) }
      if (top) { bloc(x, z, .035, .035, h, .62, 6, g(9)); p.mh = h + .62 } });
    // le tissu de la ville
    const bruit = (a, b) => .5 + .25 * Math.sin(a * .31 + 1.3) * Math.cos(b * .27) + .25 * Math.sin(a * .117 + b * .2 + 2), x0 = -18, x1 = d.X1 + 8;
    for (let z = 3.4; z < 34; z += 1.02 + z * .012) for (let x = x0 + rn() * .5; x < x1; x += .50 + .34 * rn()) { const w = .40 + .30 * rn(), p = .55 + .3 * rn(), k = Math.pow(rn(), 2.4), fd = z > 20; let h = (z < 5.4 ? .24 + .26 * k : z < 10 ? .28 + .55 * k : fd ? .42 + 1.5 * k * bruit(x, z) + .5 * bruit(x, z) : .32 + .95 * k) * (.7 + .55 * bruit(x, z)); if (P.some(q => q.h > .3 && Math.abs(q.x - x) < .62 && Math.abs(q.z - z) < .75)) continue; if (rn() < .06) continue; const an = { angle: (rn() > .5 ? 1 : -1) * (.36 + .22 * rn()) }; x > futur ? bloc(x, z, w * .9, p * .9, 0, h * .8, 7, rn(), an) : bloc(x, z, w * .92, p * .92, 0, h, fd && k > .5 ? 1 : 0, rn(), an) }
    bloc((x0 + x1) / 2, 22, x1 - x0 + 60, 52, -.02, .02, 5, 0);
    setTimeout(() => fini({ peaks: P, B: new Float32Array(B) }), 20);
  },
  charger(d, { peaks, B }) {
    const gl = d.gl; d.peaks = peaks; if (d.vao) { gl.deleteVertexArray(d.vao); gl.deleteBuffer(d.inst) } d.vao = gl.createVertexArray(); d.inst = gl.createBuffer(); d.nB = B.length / 12; gl.bindVertexArray(d.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, d.cube); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, d.inst); gl.bufferData(gl.ARRAY_BUFFER, B, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(2 + i, 1) } gl.bindVertexArray(null);
  },
  dessiner(d) { const gl = d.gl, u = d.ville.u; d.uni(d.ville); gl.uniformMatrix4fv(u.vp, false, d.vp); gl.uniform3fv(u.cam, d.eye); gl.bindVertexArray(d.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, d.nV, d.nB) }
};
