/* Style vélo, « Le Col » : chaque col est une semaine de vélo, haut comme sa montée, avec sa route en lacets.
   En lignes dorées, les rendez-vous à venir. Devant, la route, les tournesols et le peloton. */
const Relief = (() => {
  // calcul du relief, exécuté dans un worker pour ne pas bloquer la page
  function build(cfg) {
    const { NX, NZ, X0, X1, Z0, Z1, peaks, seed } = cfg;
    let s = seed; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
    const P = new Float32Array(65536); for (let i = 0; i < 65536; i++) P[i] = rnd() * 2 - 1;
    const h2 = (i, j) => P[((i * 374761 + j * 668265) ^ (i * 1274 + j * 912931 >> 3)) & 65535];
    let nx = 0, nz = 0; // dérivées
    const noise = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
      const u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), du = 30 * f * f * (f * (f - 2) + 1), dv = 30 * g * g * (g * (g - 2) + 1);
      const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1);
      const k1 = b - a, k2 = c - a, k4 = a - b - c + d;
      nx = du * (k1 + k4 * v); nz = dv * (k2 + k4 * u);
      return a + k1 * u + k2 * v + k4 * u * v;
    };
    // bruit « érodé » : les pentes déjà raides reçoivent moins de détail, ce qui creuse de vraies arêtes
    const eroded = (x, z, oct) => {
      let a = 0, b = 1, dx = 0, dz = 0;
      for (let o = 0; o < oct; o++) { const n = noise(x, z); dx += nx; dz += nz; a += b * n / (1 + dx * dx + dz * dz); b *= .5; const X = 1.6 * x - 1.2 * z, Z = 1.2 * x + 1.6 * z; x = X; z = Z }
      return a;
    };
    const ridged = (x, z, oct) => { let a = 0, b = .5, w = 1; for (let o = 0; o < oct; o++) { let n = 1 - Math.abs(noise(x, z)); n *= n * w; w = Math.min(1, n * 1.6); a += b * n; b *= .5; x = x * 2.03 + 7.1; z = z * 2.03 + 3.7 } return a };
    const H = new Float32Array(NX * NZ), F = new Float32Array(NX * NZ);
    const dX = (X1 - X0) / (NX - 1), dZ = (Z1 - Z0) / (NZ - 1);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = X0 + i * dX, z = Z0 + j * dZ;
      const wx = x + .75 * noise(x * .42 + 11, z * .42) + .22 * noise(x * 1.5, z * 1.5 + 5), wz = z + .75 * noise(x * .42 + 41, z * .42 + 9) + .22 * noise(x * 1.5 + 8, z * 1.5);
      let best = 0, sum = 0, fut = 0, bw = 0;
      for (const p of peaks) {
        const ddx = wx - p.x, ddz = (wz - p.z) * .82, r = Math.sqrt(ddx * ddx + ddz * ddz); if (r > p.r) continue;
        const t = r / p.r, an = Math.atan2(ddz, ddx);
        const spur = 1 - Math.abs(noise(Math.cos(an) * 1.7 + p.x * 3.1, Math.sin(an) * 1.7 + t * .9 + p.x)); // arêtes qui partent du sommet
        const tt = Math.sqrt(t * t + .0012) - .0346; let v = p.h * (.52 * Math.pow(1 - tt, 1.35) + .48 * Math.pow(1 - tt * tt, 2)) * (1 - .30 * (1 - spur * spur) * Math.min(1, t * 2.2));
        if (v > best) { best = v; fut = p.f }
        sum += v * v * v; bw += v;
      }
      const base = .7 * best + .3 * Math.cbrt(sum);
      const hills = .34 + .42 * noise(x * .16 + 3, z * .16 + 8) + .2 * noise(x * .37, z * .37 + 20);
      const det = eroded(x * .62 + 90, z * .62 + 31, 8);
      const near = Math.min(1, Math.max(0, (z - Z0) / 5));
      const rg = ridged(x * .55 + 5, z * .55, 5) - .42; let h = Math.max(0, hills) * .55 * near + base * (1 + .10 * det * Math.min(1, base) + .13 * rg * Math.min(1, base * .6) * (1 - .4 * Math.min(1, base / 9)) * (.5 + .5 * Math.min(1, base / 5))) + .09 * det * (.4 + Math.min(1, base * .5)) + .022 * ridged(x * 1.9, z * 1.9, 3) * Math.min(1.6, base); if (h < 0) h = 0;
      H[j * NX + i] = h; F[j * NX + i] = fut;
    }
    // les sommets doivent garder leur vraie hauteur : petite correction locale
    for (const p of peaks) {
      if (p.h < .5) continue; const ci = Math.round((p.x - X0) / dX), cj = Math.round((p.z - Z0) / dZ), R = Math.max(4, Math.round(1.1 / dX)); let m = 0, mi = ci, mj = cj;
      for (let j = Math.max(1, cj - R); j < Math.min(NZ - 1, cj + R); j++) for (let i = Math.max(1, ci - R); i < Math.min(NX - 1, ci + R); i++) if (H[j * NX + i] > m) { m = H[j * NX + i]; mi = i; mj = j }
      p.mx = X0 + mi * dX; p.mz = Z0 + mj * dZ; p.mh = m;
    }
    // normales, ombres portées (soleil à droite / à gauche), creux
    const N = new Uint8Array(NX * NZ * 4), M = new Uint8Array(NX * NZ * 4), k = .34;
    const SR = new Float32Array(NX * NZ), SL = new Float32Array(NX * NZ);
    for (let j = 0; j < NZ; j++) {
      let m = -1; for (let i = NX - 1; i >= 0; i--) { const q = j * NX + i; m = Math.max(m - k * dX, H[q]); SR[q] = Math.min(1, Math.max(0, 1 - (m - H[q]) * 5)) }
      m = -1; for (let i = 0; i < NX; i++) { const q = j * NX + i; m = Math.max(m - k * dX, H[q]); SL[q] = Math.min(1, Math.max(0, 1 - (m - H[q]) * 5)) }
    }
    const at = (i, j) => H[Math.min(NZ - 1, Math.max(0, j)) * NX + Math.min(NX - 1, Math.max(0, i))];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const q = j * NX + i, gx = (at(i + 1, j) - at(i - 1, j)) / (2 * dX), gz = (at(i, j + 1) - at(i, j - 1)) / (2 * dZ), l = 1 / Math.sqrt(gx * gx + gz * gz + 1);
      N[q * 4] = (-gx * l * .5 + .5) * 255; N[q * 4 + 1] = (-gz * l * .5 + .5) * 255;
      const sr = (SR[q] * 2 + SR[Math.max(0, j - 1) * NX + i] + SR[Math.min(NZ - 1, j + 1) * NX + i]) / 4, sl = (SL[q] * 2 + SL[Math.max(0, j - 1) * NX + i] + SL[Math.min(NZ - 1, j + 1) * NX + i]) / 4;
      N[q * 4 + 2] = sr * 255; N[q * 4 + 3] = sl * 255;
      const c = (at(i - 4, j) + at(i + 4, j) + at(i, j - 3) + at(i, j + 3)) / 4 - H[q], c2 = (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 4 - H[q];
      M[q * 4] = Math.max(0, Math.min(255, 128 + c * 330 + c2 * 700)); M[q * 4 + 1] = Math.max(0, Math.min(255, 128 + 110 * noise((X0 + i * dX) * 1.3, (Z0 + j * dZ) * 1.3 + 70)));
      M[q * 4 + 2] = F[q] ? 255 : 0; M[q * 4 + 3] = 255;
    }
    // les routes : pour chaque col, des lacets qui montent sur la face visible, du pied au sommet
    const routes = [], ordre = peaks.filter(p => p.h > 1.15).sort((a, b) => b.f - a.f || b.h - a.h).slice(0, 40), pris = [];
    const face = (x, y) => { const i = Math.round((x - X0) / dX); if (i < 0 || i >= NX) return -1; for (let j = 0; j < NZ; j++) if (H[j * NX + i] >= y) return Z0 + j * dZ; return -1 };
    for (const p of ordre) {
      const px = p.mx ?? p.x, top = (p.mh ?? p.h) * .985, pied = Math.max(.42, top * .10), n = Math.max(2, Math.min(6, Math.round(1.7 + p.h * .48))), L = [], S = 300;
      // demi-largeur disponible à chaque hauteur, sur la face
      const large = y => { let a = 0, b = 0; while (a < 4 && face(px - a - .1, y) >= 0 && Math.abs(face(px - a - .1, y) - face(px - a, y)) < 1.6) a += .1; while (b < 4 && face(px + b + .1, y) >= 0 && Math.abs(face(px + b + .1, y) - face(px + b, y)) < 1.6) b += .1; return [a, b] };
      const W = Array.from({ length: 25 }, (_, i) => large(pied + (top - pied) * i / 24)), wa = q => { const k = q * 24, i = Math.min(23, Math.floor(k)), f = k - i; return [W[i][0] + (W[i + 1][0] - W[i][0]) * f, W[i][1] + (W[i + 1][1] - W[i][1]) * f] };
      for (let i = 0; i <= S; i++) {
        const t = i / S, e = t + .62 / n / 12.5664 * Math.sin(t * n * 12.5664), y = pied + (top - pied) * Math.min(1, Math.max(0, e)), q = t * n, tri = 1 - 4 * Math.abs(q - Math.floor(q) - .5), s = Math.sin(tri * 1.5708), [a, b] = wa(Math.min(1, Math.max(0, e))), am = Math.min(1.9, .34 + p.r * .27) * (1 - t * .62), w = s < 0 ? Math.min(am, a * .74) : Math.min(am, b * .74), x = px + s * w * (1 - Math.pow(t, 7)), z = face(x, y);
        if (z < 0) { if (L.length > 24) break; L.length = 0; continue } L.push([x, y, z]);
      }
      if (L.length < 60) continue; if (pris.some(q => Math.abs(q[0] - px) < (p.f ? 1.2 : 1.3 + p.r * .34))) continue; pris.push([px, p.z]); routes.push({ L, f: p.f, h: p.h, but: p.but });
    }
    return { H, N, M, peaks, routes };
  }
  return { build, src: build.toString() };
})();
const MOODS = {
  jour:   { s0: '#0a3568', s1: '#2273ae', s2: '#74b6d4', s3: '#f4dfb0', s4: '#fff0c6', sun: '#ffe0a0', sunI: 2.9, amb: '#86b4dc', ambI: .80, haze: '#a9c3c4', hazeS: '#ffe9ba', hz: .022, star: 0, moon: 0, side: 1, sx: .82, sy: .10, disc: .9, cloud: .72, line: '#ffd45e', exp: 1.0, hy: .40, shore: '#16302a', deep: '#123450', win: 0 },
  nuit:   { s0: '#02060f', s1: '#051226', s2: '#0b2340', s3: '#163a58', s4: '#2f6076', sun: '#b0ccff', sunI: 1.10, amb: '#2a4c78', ambI: .62, haze: '#16324e', hazeS: '#2f5a74', hz: .026, star: 1, moon: 1, side: 0, sx: .80, sy: .26, disc: 0, cloud: .16, line: '#9fc0ff', exp: 1.0, hy: .40, shore: '#050e14', deep: '#040c18', win: 1 },
  sortie: { s0: '#1b2a5e', s1: '#4a5a9c', s2: '#b08ab0', s3: '#ffb27e', s4: '#ffe3a4', sun: '#ffc07c', sunI: 2.9, amb: '#8e96cc', ambI: .76, haze: '#c49a9c', hazeS: '#ffd097', hz: .028, star: 0, moon: 0, side: 0, sx: .17, sy: .035, disc: 1, cloud: .78, line: '#ffe08a', exp: 1.0, hy: .40, shore: '#22281f', deep: '#222a50', win: .25 },
  saison: { s0: '#040d22', s1: '#08244a', s2: '#0f4a72', s3: '#2f8492', s4: '#9ccfb4', sun: '#ffe0a0', sunI: 1.35, amb: '#4a86ac', ambI: .64, haze: '#1c5470', hazeS: '#62a6a0', hz: .024, star: .5, moon: 0, side: 1, sx: .60, sy: -.03, disc: .30, cloud: .35, line: '#ffd23f', exp: 1.0, hy: .42, shore: '#06161a', deep: '#051424', win: .4 },
  perf:   { s0: '#033a7a', s1: '#0d72c0', s2: '#48afe2', s3: '#aee2f2', s4: '#f2fbf2', sun: '#fff6de', sunI: 3.1, amb: '#8cc0ea', ambI: .86, haze: '#a4d2e4', hazeS: '#e8f6ee', hz: .017, star: 0, moon: 0, side: 1, sx: .86, sy: .22, disc: .8, cloud: .85, line: '#ffd45e', exp: 1.0, hy: .42, shore: '#10382c', deep: '#0b3a5e', win: 0 },
  entr:   { s0: '#0d1e33', s1: '#24506a', s2: '#6a9c98', s3: '#b7bd86', s4: '#ecd598', sun: '#ffe092', sunI: 2.8, amb: '#7aa8a4', ambI: .74, haze: '#759c8c', hazeS: '#d9c98e', hz: .026, star: 0, moon: 0, side: 1, sx: .72, sy: .035, disc: 1, cloud: .85, line: '#ffe07a', exp: 1.0, hy: .42, shore: '#182a20', deep: '#12283a', win: .1 },
  annee:  { s0: '#1c1444', s1: '#54307c', s2: '#b8587e', s3: '#ff9468', s4: '#ffd08a', sun: '#ffae74', sunI: 3.0, amb: '#8a78c4', ambI: .72, haze: '#b07884', hazeS: '#ffbf84', hz: .024, star: .14, moon: 0, side: 1, sx: .95, sy: .02, disc: 1, cloud: .7, line: '#ffd45e', exp: 1.0, hy: .42, shore: '#241c28', deep: '#22183c', win: .3 }
};
const MONDE = {
  // montagnes au loin, dans la brume
  lointain: ` // chaînes lointaines, dans la brume
 {float X=(uv.x*asp+par*.35);float a1=.030+.120*fbm(vec2(X*1.7+3.,1.))+.012*fbm(vec2(X*7.,4.));float a2=.012+.085*fbm(vec2(X*2.6+17.,9.))+.010*fbm(vec2(X*11.,2.));
  vec3 hh=mix(haze,hazeS,exp(-abs(uv.x-sx)*2.)*.8);c=mix(c,mix(hh,s3,.35)*.96,smoothstep(0.,.0035,a1-e)*.62*bk);c=mix(c,hh*.86+s2*.05,smoothstep(0.,.003,a2-e)*.74*bk);}
`,
  // premier plan : la route, les tournesols, les cyprès et le public du sommet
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
// tournesols, sur trois rangs ; v = hauteur au-dessus du sol (px)
vec4 fleurs(float X,float v,float s){float pas=6.4,u=X/pas+s*.41,id=floor(u);vec4 b=vec4(0.);for(int i=-1;i<=1;i++){float q=id+float(i),r=hs(vec2(q,3.+s));float pre=smoothstep(.50,.60,fbm(vec2(q*.030+7.,s*.3)));if(r>pre*1.05)continue;float f=(u-q-.5)*pas-(r-.5)*2.4,h=11.+4.*hs(vec2(q,6.+s))+s*2.6,bal=sin(time*1.2+q*.7)*.5;
  float ti=smoothstep(.85,.3,abs(f-bal*v/h))*step(0.,v)*step(v,h);float fe=smoothstep(2.4,1.4,length(vec2(abs(f)-2.,(v-h*.52)*1.5)));vec2 t=vec2(f-bal,v-h);float l=length(t),pe=smoothstep(3.5,2.7,l+.5*sin(atan(t.y,t.x)*9.)),co=smoothstep(1.7,1.2,l);
  vec3 c=mix(vec3(.24,.42,.14),vec3(.98,.76,.12),pe);c=mix(c,vec3(.30,.17,.06),co);float a=max(max(ti,fe),pe);if(a>.02)b=mix(b,vec4(c,1.),a);}return b;}
`,
  scene: `vec3 scene(vec2 p){ // p.y : 0 en haut
 vec3 c=texture(tx,vec2(p.x,1.-p.y)).rgb;float g=ground(p.x),k=1.+.5*fol,y=(p.y-g)*px/k,X=(p.x-shx)*asp*px/k,T=13.;if(y<-88.)return c;
 vec3 lum=mix(aff(haze),aff(hazeS),exp(-abs(p.x-sx)*2.6)*.8);float cl=dot(lum,vec3(.3,.5,.2)),jour=1.-moon,eclat=mix(.30,1.04,smoothstep(.10,.72,cl));vec3 teinte=mix(vec3(1.),lum/max(.12,cl),.40)*eclat;
 // talus derrière la route
 {float ta=5.+7.*fbm(vec2(X*.018+4.,2.))+1.6*vn(vec2(X*.6,1.));float m=smoothstep(-ta-.7,-ta+.7,y);vec3 v=mix(vec3(.16,.27,.10),vec3(.33,.42,.15),fbm(vec2(X*.05,y*.12)))*teinte*mix(.72,1.15,smoothstep(0.,-ta,y));c=mix(c,v,m*step(y,.5));}
 if(y<0.&&tree>.01){float v=-y;
  // cyprès et tilleuls
  {float u=X/88.+.31;for(int i=-1;i<=1;i++){float id=floor(u)+float(i);float r=hs(vec2(id,2.2));if(r<.55)continue;float cx=(id+.5+.5*(hs(vec2(id,5.))-.5)-u)*88.;vec2 q;float m,l;if(r>.76){float h=52.+22.*hs(vec2(id,8.));q=vec2(-cx,v-4.);float t=q.y/h,la=(5.6+2.*hs(vec2(id,9.)))*pow(max(0.,sin(3.1416*pow(clamp(t,0.,1.),.62))),.75);m=smoothstep(1.,-1.,abs(q.x)-la+1.8*(fbm(vec2(q.x*.5,q.y*.22)+id)-.5)*2.)*step(0.,t)*step(t,1.);l=clamp(.5+.09*q.x*sign(sx-p.x+.01)+.5*(fbm(vec2(q.x*.6,q.y*.3)+id)-.5),0.,1.);}
    else{float h=30.+12.*hs(vec2(id,8.)),ra=14.+6.*hs(vec2(id,9.));q=vec2(-cx,v-h);float fe=length(q*vec2(1.,1.15))-ra+5.*(fbm(q*.16+id)-.5)*2.;m=max(smoothstep(1.2,-1.2,fe),smoothstep(1.9,1.1,abs(q.x))*step(v,h)*step(0.,v));l=clamp(.5+.5*dot(normalize(q+.001),normalize(vec2((sx-p.x)*3.,.8)))+.5*(fbm(q*.30+id*3.)-.5),0.,1.);}
    vec3 fc=mix(vec3(.05,.13,.10),mix(vec3(.27,.45,.17),lum,.20),l*l)*mix(.40,1.12,jour)*eclat;c=mix(c,fc,m*tree);}}
  // public près de l'arche
  if(v<34.&&jour>.02){for(int i=0;i<2;i++){float s=float(1-i);vec4 q=gens(X*1.0+s*3.+400.,v-s*4.5-3.,s);float pr=smoothstep(.60,.74,fbm(vec2(X*.0022+9.,3.)));c=mix(c,q.rgb*teinte*mix(1.,.80,s),q.a*tree*jour*step(.5,pr));}}
  // champ de tournesols
  if(v<26.){for(int i=0;i<3;i++){float s=float(2-i);vec4 q=fleurs(X+s*37.,v-1.5-s*1.6,s);c=mix(c,q.rgb*teinte*mix(1.,.74,s*.5)*mix(.45,1.,jour),q.a*tree);}}}
 // la route
 if(y>=-.7){float a=smoothstep(-.7,.5,y);vec3 bi=mix(vec3(.17,.18,.215),lum*.62,.40)*mix(.50,1.,smoothstep(.08,.5,cl));bi*=.94+.12*vn(vec2(X*.8,y*3.));bi*=mix(.90,1.10,clamp(y/T,0.,1.));bi+=aff(sun)*disc*.18*exp(-abs(p.x-sx)*4.);
  bi=mix(bi,vec3(.94)*mix(.6,1.,eclat),(smoothstep(.75,.25,abs(y-T*.10))*.55+smoothstep(.95,.35,abs(y-T*.52))*step(fract(X/30.),.55)*.80));
  // accotement : herbe haute et fleurs, jusqu'à l'eau
  float bord=T+.9*vn(vec2(X*.9,3.))-1.1*vn(vec2(X*.35,8.)),mu=smoothstep(bord-.6,bord+.6,y);float br=vn(vec2(X*1.1+y*.25,y*.18));vec3 he=mix(vec3(.13,.24,.09),vec3(.36,.46,.16),br*mix(1.,.35,clamp((y-T)/14.,0.,1.)))*teinte*mix(.45,1.,jour);
  he*=mix(1.06,.62,clamp((y-T)/26.,0.,1.));{vec2 gr=vec2(X/7.5,y/6.);vec2 ce=floor(gr);float r=hs(ce+3.);vec2 fp=(fract(gr)-.5-.62*(vec2(hs(ce+9.),hs(ce+17.))-.5))*vec2(7.5,6.);float pr=smoothstep(.46,.62,fbm(vec2(X*.022+2.,y*.05)));if(r>1.-.42*pr)he=mix(he,(hs(ce+31.)>.62?vec3(.96,.94,.88):hs(ce+31.)>.30?vec3(.90,.28,.24):vec3(.64,.50,.90))*teinte,smoothstep(1.35,.55,length(fp))*.92*jour);}
  bi=mix(bi,he,mu);c=mix(c,bi,a);}
 return c;}
`,
  programme(d, mk, common) {
    // les routes : un ruban toujours tourné vers toi, jamais plus fin qu'un trait
    d.rou = mk(`layout(location=0) in vec3 a;layout(location=1) in vec4 b;uniform mat4 vp;uniform float grow,pas;out vec3 w;out vec2 q;out float fu;void main(){vec3 p=vec3(a.x,a.y*grow,a.z);float W=(vp*vec4(p,1)).w,h=max(b.w>.5?.042:.037,pas*W*.72);p.xy+=b.xy*h*b.z;w=p;q=vec2(b.z,0.);fu=b.w;vec4 c=vp*vec4(p,1),e=vp*vec4(p.xy,p.z-1.3,1);gl_Position=vec4(c.xy,e.z/e.w*c.w,c.w);}`,
      common + `in vec3 w;in vec2 q;in float fu;out vec4 o;uniform sampler2D tn;uniform vec4 box;uniform vec3 cam,amb,line;uniform float sunI,ambI,hz,today,d0,side,grow;
void main(){vec3 v=w-cam;float d=length(v);vec2 sp=gl_FragCoord.xy/res;vec3 hc=mix(haze,hazeS,exp(-abs(sp.x-sx)*2.2)*.75);float dd=max(d-d0,0.),f=1.-exp(-dd*hz*(.50+1.9*exp(-max(w.y,0.)*.75)));f=clamp(f+smoothstep(.9,.05,w.y)*.35,0.,.98);
 vec4 T=texture(tn,vec2((w.x-box.x)/(box.y-box.x),(w.z-box.z)/(box.w-box.z)));vec3 n;n.xz=(T.xy*2.-1.)*grow*.7;n.y=sqrt(max(.04,1.-dot(n.xz,n.xz)));vec3 L=normalize(vec3(mix(-1.,1.,side),.42,-.46));float dif=max(dot(n,L),0.)*mix(T.a,T.b,side);
 vec3 lu=sun*sunI*(.16+dif*1.15)+amb*ambI*(.42+.4*n.y);vec3 c=mix(vec3(.30,.295,.29),vec3(.62,.60,.565),smoothstep(.30,.75,abs(q.x)))*lu*mix(1.,.55,moon);if(fu>.5){c=line*1.25;f*=.35;}c=mix(c,hc,f*.92);o=vec4(tone(c),1);}`);
    d.pas = () => { const m = d.vp; return 2 / (d.W * Math.hypot(m[0], m[4], m[8])) };
    d.ter = mk(`layout(location=0) in vec3 a;uniform mat4 vp;uniform float grow;uniform vec4 box;out vec3 w;out vec2 uv;void main(){w=vec3(a.x,a.y*grow,a.z);uv=vec2((a.x-box.x)/(box.y-box.x),(a.z-box.z)/(box.w-box.z));gl_Position=vp*vec4(w,1);}`,
      common + `in vec3 w;in vec2 uv;out vec4 o;uniform sampler2D tn,tm;uniform vec3 cam,amb,line;uniform float sunI,ambI,hz,side,today,grow,fut,d0;
void main(){
 vec4 T=texture(tn,uv),M=texture(tm,uv);
 vec3 n;n.xz=T.xy*2.-1.;n.xz*=grow;n.y=sqrt(max(.04,1.-dot(n.xz,n.xz)));
 float mic=vn(w.xz*9.)+.5*vn(w.xz*21.);n=normalize(n+vec3((vn(w.xz*17.+3.)-.5)*.34,0.,(vn(w.xz*17.+9.)-.5)*.34));
 vec3 L=normalize(vec3(mix(-1.,1.,side),.42,-.46));
 float sh=mix(T.a,T.b,side);float dif=max(dot(n,L),0.)*sh;
 float alt=w.y,cav=clamp(M.r*1.9-.46,.25,1.28),nz=M.g;
 vec3 forest=mix(vec3(.020,.052,.036),vec3(.034,.074,.040),mic*.8),herbe=mix(vec3(.110,.170,.044),vec3(.175,.220,.062),nz+.3*(mic-.6)),rock=mix(vec3(.20,.18,.165),vec3(.40,.365,.33),mic*.62);
 float clair=vn(w.xz*vec2(.9,1.3)+11.)+.45*vn(w.xz*3.1+3.);float bois=smoothstep(.62,.80,clair+.16*(1.-n.y)-.10*smoothstep(3.,7.,alt));
 vec3 al=mix(herbe,forest,bois*(1.-smoothstep(4.4,6.6,alt+nz)));
 // au pied : prés, blés et lavandes
 {vec2 ch=floor(vec2(w.x*1.15+.4*w.z,w.z*.9));float q=hs(ch);vec3 cu=q<.30?vec3(.33,.27,.085):q<.42?vec3(.20,.13,.30):q<.70?vec3(.13,.21,.055):vec3(.085,.15,.050);al=mix(al,cu,(1.-smoothstep(.45,1.0,alt+.3*nz))*.72*(1.-bois*.7));}
 al=mix(al,rock,smoothstep(5.6,8.4,alt+(nz-.5)*2.2+(1.-n.y)*3.2));al=mix(al,rock*.9,smoothstep(.62,.34,n.y)*.55);
 float sn=smoothstep(8.6,10.,alt+(nz-.5)*1.4)*smoothstep(.40,.66,n.y);al=mix(al,vec3(.86,.89,.95),sn*.7);
 al=mix(al,vec3(dot(al,vec3(.3,.5,.2)))*vec3(.62,.86,1.10),.72*moon)*mix(1.,.62,moon);
 vec3 c=al*(sun*sunI*dif*1.95+amb*ambI*(.34+.70*n.y)*cav*cav+sun*.07*max(dot(n,normalize(vec3(-L.x,.2,-.6))),0.));
 vec3 v=w-cam;float d=length(v);vec3 dir=v/d;
 vec2 sp=gl_FragCoord.xy/res;float toS=exp(-abs(sp.x-sx)*2.2);vec3 hc=mix(haze,hazeS,toS*.75);
 float dd=max(d-d0,0.);float f=1.-exp(-dd*hz*(.50+1.9*exp(-max(alt,0.)*.75)));
 // brume dans les vallées
 float mist=smoothstep(1.15,.05,alt+.42*(fbm(w.xz*.34+vec2(time*.012,0.))-.5)*2.);
 f=clamp(f+mist*.40,0.,.985);
 // l'avenir : pas encore grimpé, en courbes de niveau lumineuses
 float ft=smoothstep(today-.15,today+.55,w.x)*fut;
 if(ft>0.){float k=alt*3.2;float fw=fwidth(k);float q=abs(fract(k-.5)-.5)/max(fw,1e-4);float li=1.-smoothstep(.55,1.45,q);li*=smoothstep(1.4,.35,fw);float k5=k/5.;float q5=abs(fract(k5-.5)-.5)/max(fwidth(k5),1e-4);float l5=1.-smoothstep(.8,2.,q5);
  float rim=pow(1.-max(dot(n,-dir),0.),2.2);vec3 g=mix(hc*.13+s1*.36,hc,f*.36)+line*(.02+.26*rim)*smoothstep(.15,1.6,alt);g+=line*(li*.75+l5*1.15)*smoothstep(.12,.7,alt)*(1.-f*.35);
  c=mix(c,g,ft);f=mix(f,mist*.55,ft);}
 c=mix(c,hc,f);
 o=vec4(tone(c),1);}`);
  },
  routes(d, R) {
    const gl = d.gl, V = []; if (d.vaoR) { gl.deleteVertexArray(d.vaoR); gl.deleteBuffer(d.bufR) }
    for (const r of R || []) { const L = r.L; L.forEach((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n; const g = [...p, -ty, tx, 1, r.f ? 1 : 0], h = [...p, -ty, tx, -1, r.f ? 1 : 0]; if (!i && V.length) V.push(...V.slice(-7), ...g); V.push(...g, ...h) }) }
    d.nR = V.length / 7; d.vaoR = gl.createVertexArray(); gl.bindVertexArray(d.vaoR); d.bufR = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, d.bufR); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindVertexArray(null);
  },
  construire(d, peaks, fini) {
    const [NX, NZ] = d.opts.small ? [1200, 300] : [Math.round(1792 * (d.X1 + 12) / 104), 420], cfg = { NX, NZ, X0: d.X0, X1: d.X1, Z0: d.Z0, Z1: d.Z1, peaks, seed: 20270514 }, ok = r => { d.NX = NX; d.NZ = NZ; fini(r) };
    try {
      const w = new Worker(URL.createObjectURL(new Blob([Relief.src + ';onmessage=e=>{const r=build(e.data);postMessage(r,[r.H.buffer,r.N.buffer,r.M.buffer])}'], { type: 'text/javascript' })));
      w.onmessage = e => { ok(e.data); w.terminate() }; w.onerror = () => ok(Relief.build(cfg)); w.postMessage(cfg);
    } catch (e) { setTimeout(() => ok(Relief.build(cfg)), 30) }
  },
  charger(d, { H, N, M, peaks, routes }) {
    const gl = d.gl, { NX, NZ, X0, X1, Z0, Z1 } = d, st = 2; d.peaks = peaks; if (d.vao) { gl.deleteVertexArray(d.vao); d.bufs.forEach(b => gl.deleteBuffer(b)); gl.deleteTexture(d.tn); gl.deleteTexture(d.tm) } d.bufs = [gl.createBuffer(), gl.createBuffer()];
    const mx = Math.floor((NX - 1) / st) + 1, mz = Math.floor((NZ - 1) / st) + 1, V = new Float32Array(mx * mz * 3), I = new Uint32Array((mx - 1) * (mz - 1) * 6);
    for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) { const q = (j * mx + i) * 3, a = i * st, b = j * st; let h = H[b * NX + a]; h = Math.max(h, H[Math.min(NZ - 1, b + 1) * NX + a] * .999, 0); V[q] = X0 + a * (X1 - X0) / (NX - 1); V[q + 1] = h; V[q + 2] = Z0 + b * (Z1 - Z0) / (NZ - 1) }
    let k = 0; for (let j = 0; j < mz - 1; j++) for (let i = 0; i < mx - 1; i++) { const a = j * mx + i, b = a + 1, c = a + mx, d = c + 1; I[k++] = a; I[k++] = c; I[k++] = b; I[k++] = b; I[k++] = c; I[k++] = d }
    d.vao = gl.createVertexArray(); gl.bindVertexArray(d.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, d.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, d.bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); d.nI = k; gl.bindVertexArray(null);
    const tex = d => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NX, NZ, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 6); return t };
    d.tn = tex(N); d.tm = tex(M); MONDE.routes(d, routes);
  },
  dessiner(d) {
    const gl = d.gl;
      d.uni(d.ter); const u = d.ter.u; gl.uniformMatrix4fv(u.vp, false, d.vp); gl.uniform3fv(u.cam, d.eye); gl.uniform4f(u.box, d.X0, d.X1, d.Z0, d.Z1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, d.tn); gl.uniform1i(u.tn, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, d.tm); gl.uniform1i(u.tm, 1);
      gl.bindVertexArray(d.vao); gl.drawElements(gl.TRIANGLES, d.nI, gl.UNSIGNED_INT, 0);
      if (d.nR) { d.uni(d.rou); const v = d.rou.u; gl.uniformMatrix4fv(v.vp, false, d.vp); gl.uniform3fv(v.cam, d.eye); gl.uniform1f(v.pas, d.pas()); gl.uniform1i(v.tn, 0); gl.uniform4f(v.box, d.X0, d.X1, d.Z0, d.Z1); gl.bindVertexArray(d.vaoR); gl.drawArrays(gl.TRIANGLE_STRIP, 0, d.nR) }
  }
};
