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
        const tt = Math.sqrt(t * t + .0012) - .0346; let v = p.h * (.80 * Math.pow(1 - tt, 1.45) + .20 * Math.pow(1 - tt * tt, 2)) * (1 - .46 * (1 - spur * spur) * Math.min(1, t * 2.4));
        if (v > best) { best = v; fut = p.f }
        sum += v * v * v; bw += v;
      }
      const base = .7 * best + .3 * Math.cbrt(sum);
      const hills = .34 + .42 * noise(x * .16 + 3, z * .16 + 8) + .2 * noise(x * .37, z * .37 + 20);
      const det = eroded(x * .62 + 90, z * .62 + 31, 8);
      const near = Math.min(1, Math.max(0, (z - Z0) / 5));
      const rg = ridged(x * .55 + 5, z * .55, 5) - .42; let h = Math.max(0, hills) * .55 * near + base * (1 + .17 * det * Math.min(1, base) + .30 * rg * Math.min(1, base * .6) * (1 - .6 * Math.min(1, base / 9))) + .17 * det * (.4 + Math.min(1, base * .5)) + .06 * ridged(x * 1.9, z * 1.9, 3) * Math.min(1.6, base); if (h < 0) h = 0;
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
    return { H, N, M, peaks };
  }
  return { build, src: build.toString() };
})();
/* Style trail, « Le Massif » : chaque sommet est une semaine de course, haute comme sa montée. En lignes dorées, les courses à venir. */
const MOODS = {
  jour:       { s0: '#090c28', s1: '#221c55', s2: '#6b3577', s3: '#d8655c', s4: '#ffb277', sun: '#ff8f55', sunI: 2.5, amb: '#5a5fb0', ambI: .66, haze: '#a65f78', hazeS: '#ffa66c', hz: .040, star: .45, moon: 0, side: 1, sx: .84, sy: .012, disc: 1, cloud: .75, line: '#ffd45e', exp: 1.0, hy: .40, shore: '#1a1230', deep: '#15102c' },
  nuit:       { s0: '#02040f', s1: '#050a22', s2: '#0a1638', s3: '#142656', s4: '#294a80', sun: '#a9c0ff', sunI: 1.05, amb: '#2a4180', ambI: .60, haze: '#1b3164', hazeS: '#33568f', hz: .034, star: 1, moon: 1, side: 0, sx: .80, sy: .26, disc: 0, cloud: .16, line: '#9fc0ff', exp: 1.0, hy: .40, shore: '#060a1a', deep: '#040817' },
  sortie:     { s0: '#122a58', s1: '#2c5290', s2: '#8088b8', s3: '#f0a08a', s4: '#ffd9a0', sun: '#ffb37a', sunI: 2.5, amb: '#7f9ad0', ambI: .74, haze: '#c597a6', hazeS: '#ffcb95', hz: .042, star: 0, moon: 0, side: 0, sx: .16, sy: .012, disc: 1, cloud: .8, line: '#ffe08a', exp: 1.0, hy: .40, shore: '#1c2036', deep: '#1a2442' },
  saison:     { s0: '#040a1f', s1: '#081a3c', s2: '#0f3560', s3: '#2b6d8e', s4: '#8fc3bd', sun: '#ffd9a0', sunI: 1.3, amb: '#4a78b0', ambI: .62, haze: '#1f4a6e', hazeS: '#5f9aa6', hz: .030, star: .55, moon: 0, side: 1, sx: .60, sy: -.03, disc: .30, cloud: .35, line: '#ffd23f', exp: 1.0, hy: .42, shore: '#06101f', deep: '#050d1c' },
  perf:       { s0: '#05204d', s1: '#0c3f82', s2: '#2a76bd', s3: '#7dbbe2', s4: '#e4f2f2', sun: '#fff1d6', sunI: 2.9, amb: '#6d9fd8', ambI: .78, haze: '#8fbadb', hazeS: '#dfeceb', hz: .026, star: 0, moon: 0, side: 1, sx: .86, sy: .20, disc: .8, cloud: .55, line: '#ffd45e', exp: 1.0, hy: .42, shore: '#0c2038', deep: '#0a2340' },
  entr:       { s0: '#04171d', s1: '#0b3638', s2: '#27685a', s3: '#a3ae62', s4: '#ffe39c', sun: '#ffd88a', sunI: 2.5, amb: '#4f9086', ambI: .68, haze: '#5b8b72', hazeS: '#ecd088', hz: .038, star: .22, moon: 0, side: 1, sx: .70, sy: .014, disc: 1, cloud: .6, line: '#ffe07a', exp: 1.0, hy: .42, shore: '#0a1f1e', deep: '#081a1b' },
  annee:      { s0: '#171240', s1: '#452a6c', s2: '#a14a7a', s3: '#ee8373', s4: '#ffc894', sun: '#ff9f78', sunI: 2.9, amb: '#7a6cc0', ambI: .68, haze: '#b8708e', hazeS: '#ffb486', hz: .032, star: .16, moon: 0, side: 1, sx: .95, sy: .02, disc: 1, cloud: .6, line: '#ffd45e', exp: 1.0, hy: .42, shore: '#20142f', deep: '#1d1534' }
};
const MONDE = {
  // montagnes au loin, dans la brume
  lointain: ` // chaînes lointaines, dans la brume
 {float X=(uv.x*asp+par*.35);float a1=.030+.105*fbm(vec2(X*2.3+3.,1.))+.030*fbm(vec2(X*9.,4.));float a2=.012+.090*fbm(vec2(X*3.4+17.,9.))+.026*fbm(vec2(X*13.,2.));
  vec3 hh=mix(haze,hazeS,exp(-abs(uv.x-sx)*2.)*.8);c=mix(c,mix(hh,s3,.35)*.96,smoothstep(0.,.0035,a1-e)*.62*bk);c=mix(c,hh*.86+s2*.05,smoothstep(0.,.003,a2-e)*.74*bk);}
`,
  // premier plan : la rive et ses sapins
  avant: `float prof(float x){float u=clamp((x-shx)/shw,0.,1.);return texture(tp,vec2(u,.5)).r;}
// hauteur de la rive (0 = haut de l'écran), en fraction de hauteur
float ground(float x){return sb-sa*prof(x)-.0016*vn(vec2((x-shx)*asp*90.,1.));}
float pines(float x,float y,float g){float H=1./px;float u=(x-shx)*asp/(H*15.);float best=0.;
 for(int k=-1;k<=1;k++){float id=floor(u)+float(k);float r=hs(vec2(id,3.7));float grove=smoothstep(.46,.60,fbm(vec2(id*.085+2.,7.)));if(r>grove*.95)continue;
  float h=H*(13.+27.*hs(vec2(id,9.1))*grove);float c=(id+.2+.6*hs(vec2(id,5.5)));float gx=ground(shx+c*H*15./asp);float v=(gx-y)/h;if(v<0.||v>1.)continue;float w=(.18+.18*hs(vec2(id,1.3)))*h/H/15.*1.25*(1.-v)*(.62+.38*(1.-fract(v*5.5)));best=max(best,smoothstep(w+.05,w-.03,abs(u-c)));}
 return best;}
`,
  scene: `vec3 scene(vec2 p){ // p.y : 0 en haut
 vec3 c=texture(tx,vec2(p.x,1.-p.y)).rgb;float g=ground(p.x);
 float a=smoothstep(-.6/px,.6/px,p.y-g);if(tree>.01&&p.y>g-.06)a=max(a,pines(p.x,p.y,g)*tree);
 vec3 sh=mix(shore,shore*1.35+hazeS*.03,exp(-(p.y-g)*46.)*.5);return mix(c,sh,a);}
`,
  programme(d, mk, common) {
    d.ter = mk(`layout(location=0) in vec3 a;uniform mat4 vp;uniform float grow;uniform vec4 box;out vec3 w;out vec2 uv;void main(){w=vec3(a.x,a.y*grow,a.z);uv=vec2((a.x-box.x)/(box.y-box.x),(a.z-box.z)/(box.w-box.z));gl_Position=vp*vec4(w,1);}`,
      common + `in vec3 w;in vec2 uv;out vec4 o;uniform sampler2D tn,tm;uniform vec3 cam,amb,line;uniform float sunI,ambI,hz,side,today,grow,fut,d0;
void main(){
 vec4 T=texture(tn,uv),M=texture(tm,uv);
 vec3 n;n.xz=T.xy*2.-1.;n.xz*=grow;n.y=sqrt(max(.04,1.-dot(n.xz,n.xz)));
 float mic=vn(w.xz*9.)+.5*vn(w.xz*21.);n=normalize(n+vec3((vn(w.xz*17.+3.)-.5)*.34,0.,(vn(w.xz*17.+9.)-.5)*.34));
 vec3 L=normalize(vec3(mix(-1.,1.,side),.42,-.46));
 float sh=mix(T.a,T.b,side);float dif=max(dot(n,L),0.)*sh;
 float alt=w.y,cav=clamp(M.r*1.9-.46,.25,1.28),nz=M.g;
 vec3 forest=vec3(.020,.036,.040),rock=mix(vec3(.105,.088,.095),vec3(.235,.195,.185),mic*.62),grass=vec3(.070,.072,.058);
 vec3 al=mix(forest,grass,smoothstep(.45,1.2,alt+nz*.7));al=mix(al,rock,smoothstep(.85,1.9,alt+(nz-.5)*1.1+(1.-n.y)*1.3));
 float sn=smoothstep(1.35,2.9,alt+(nz-.5)*1.5+(cav-.8)*.8)*smoothstep(.40,.66,n.y+.10*mic);
 al=mix(al,vec3(.86,.89,.95),sn);
 vec3 c=al*(sun*sunI*dif*1.75+amb*ambI*(.30+.62*n.y)*cav*cav+sun*.07*max(dot(n,normalize(vec3(-L.x,.2,-.6))),0.));
 vec3 v=w-cam;float d=length(v);vec3 dir=v/d;
 vec2 sp=gl_FragCoord.xy/res;float toS=exp(-abs(sp.x-sx)*2.2);vec3 hc=mix(haze,hazeS,toS*.75);
 float dd=max(d-d0,0.);float f=1.-exp(-dd*hz*(.50+1.9*exp(-max(alt,0.)*.75)));
 // brume dans les vallées
 float mist=smoothstep(1.15,.05,alt+.42*(fbm(w.xz*.34+vec2(time*.012,0.))-.5)*2.);
 f=clamp(f+mist*.40,0.,.985);
 // l'avenir : pas encore grimpé, en courbes de niveau lumineuses
 float ft=smoothstep(today-.15,today+.55,w.x)*fut;
 if(ft>0.){float k=alt*3.2;float fw=fwidth(k);float q=abs(fract(k-.5)-.5)/max(fw,1e-4);float li=1.-smoothstep(.55,1.45,q);li*=smoothstep(1.4,.35,fw);float k5=k/5.;float q5=abs(fract(k5-.5)-.5)/max(fwidth(k5),1e-4);float l5=1.-smoothstep(.8,2.,q5);
  float rim=pow(1.-max(dot(n,-dir),0.),2.2);vec3 g=mix(hc*.22+s1*.34,hc,f*.55)+line*(.02+.26*rim)*smoothstep(.15,1.6,alt);g+=line*(li*.75+l5*1.15)*smoothstep(.12,.7,alt)*(1.-f*.35);
  c=mix(c,g,ft);f=mix(f,mist*.55,ft);}
 c=mix(c,hc,f);
 o=vec4(tone(c),1);}`);
  },
  construire(d, peaks, fini) {
    const [NX, NZ] = d.opts.small ? [1200, 300] : [Math.round(1792 * (d.X1 + 12) / 104), 420], cfg = { NX, NZ, X0: d.X0, X1: d.X1, Z0: d.Z0, Z1: d.Z1, peaks, seed: 20270514 }, ok = r => { d.NX = NX; d.NZ = NZ; fini(r) };
    try {
      const w = new Worker(URL.createObjectURL(new Blob([Relief.src + ';onmessage=e=>{const r=build(e.data);postMessage(r,[r.H.buffer,r.N.buffer,r.M.buffer])}'], { type: 'text/javascript' })));
      w.onmessage = e => { ok(e.data); w.terminate() }; w.onerror = () => ok(Relief.build(cfg)); w.postMessage(cfg);
    } catch (e) { setTimeout(() => ok(Relief.build(cfg)), 30) }
  },
  charger(d, { H, N, M, peaks }) {
    const gl = d.gl, { NX, NZ, X0, X1, Z0, Z1 } = d, st = 2; d.peaks = peaks; if (d.vao) { gl.deleteVertexArray(d.vao); d.bufs.forEach(b => gl.deleteBuffer(b)); gl.deleteTexture(d.tn); gl.deleteTexture(d.tm) } d.bufs = [gl.createBuffer(), gl.createBuffer()];
    const mx = Math.floor((NX - 1) / st) + 1, mz = Math.floor((NZ - 1) / st) + 1, V = new Float32Array(mx * mz * 3), I = new Uint32Array((mx - 1) * (mz - 1) * 6);
    for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) { const q = (j * mx + i) * 3, a = i * st, b = j * st; let h = H[b * NX + a]; h = Math.max(h, H[Math.min(NZ - 1, b + 1) * NX + a] * .999, 0); V[q] = X0 + a * (X1 - X0) / (NX - 1); V[q + 1] = h; V[q + 2] = Z0 + b * (Z1 - Z0) / (NZ - 1) }
    let k = 0; for (let j = 0; j < mz - 1; j++) for (let i = 0; i < mx - 1; i++) { const a = j * mx + i, b = a + 1, c = a + mx, d = c + 1; I[k++] = a; I[k++] = c; I[k++] = b; I[k++] = b; I[k++] = c; I[k++] = d }
    d.vao = gl.createVertexArray(); gl.bindVertexArray(d.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, d.bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, V, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, d.bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); d.nI = k; gl.bindVertexArray(null);
    const tex = d => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NX, NZ, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 6); return t };
    d.tn = tex(N); d.tm = tex(M);
  },
  dessiner(d) {
    const gl = d.gl;
      d.uni(d.ter); const u = d.ter.u; gl.uniformMatrix4fv(u.vp, false, d.vp); gl.uniform3fv(u.cam, d.eye); gl.uniform4f(u.box, d.X0, d.X1, d.Z0, d.Z1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, d.tn); gl.uniform1i(u.tn, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, d.tm); gl.uniform1i(u.tm, 1);
      gl.bindVertexArray(d.vao); gl.drawElements(gl.TRIANGLES, d.nI, gl.UNSIGNED_INT, 0);
  }
};
