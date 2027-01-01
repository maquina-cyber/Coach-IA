/* Moteur commun des décors : ciel, caméra, reflet dans l'eau, transitions. Chaque style ajoute son monde (MONDE) et ses ambiances (MOODS). */
const hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const COLK = ['s0', 's1', 's2', 's3', 's4', 'sun', 'amb', 'haze', 'hazeS', 'line', 'shore', 'deep'], NUMK = ['sunI', 'ambI', 'hz', 'star', 'moon', 'side', 'sx', 'sy', 'disc', 'cloud', 'exp', 'hy', 'win'];

class Decor {
  constructor(cv, peaks, today, opts = {}) {
    this.cv = cv; this.peaks = peaks; this.today = today; this.grow = 0; this.t = 0; this.ready = false; this.cbs = [];
    const gl = this.gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keep });
    if (!gl) { this.dead = true; return }
    { const d = (Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853; this.phase = opts.phase ?? d - Math.floor(d) } this.X0 = -12; this.X1 = 92; this.Z0 = 0; this.Z1 = 30; this.small = opts.small; this.fixeQ = opts.keep ? 1 : 0;
    this.opts = opts; this.essai = 0; this.initGL(); this.resize(); this.relief(peaks, today);
  }
  // construit (ou reconstruit) la montagne : peaks = un sommet par semaine ou par course à venir
  relief(peaks, today) {
    if (this.dead) return; const opts = this.opts, n = ++this.essai; this.today = today; this.X1 = Math.max(92, Math.min(106, Math.max(...peaks.map(p => p.x)) + 4));
    MONDE.construire(this, peaks, r => { if (n !== this.essai) return; MONDE.charger(this, r); this.ready = true; this.t0 = performance.now(); (opts.onready || (() => { }))(r.peaks); this.kick() });
  }
  initGL() {
    const gl = this.gl, mk = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) } gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name) } return { p, u } };
    const common = `
uniform vec3 s0,s1,s2,s3,s4,sun,haze,hazeS;uniform float sx,sy,asp,star,moon,disc,cloud,time,hy,ex,par,bk,ph,mr,win,fol;uniform vec2 res;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,b=.5;for(int i=0;i<5;i++){a+=b*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;b*=.5;}return a;}
vec3 tone(vec3 c){c*=ex;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 grad(float e){e=clamp(e,0.,1.);vec3 c=mix(s4,s3,smoothstep(0.,.16,e));c=mix(c,s2,smoothstep(.12,.36,e));c=mix(c,s1,smoothstep(.32,.66,e));return mix(c,s0,smoothstep(.6,1.,e));}
`;
    this.sky = mk(`const vec2 q[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));out vec2 uv;void main(){gl_Position=vec4(q[gl_VertexID],.9999,1);uv=q[gl_VertexID]*.5+.5;}`,
      common + `in vec2 uv;out vec4 o;
void main(){
 float y=1.-uv.y;                       // 0 en haut
 float e=(hy-y)/hy;                     // 0 à l'horizon, 1 tout en haut
 vec3 c=grad(e);
 vec2 d=vec2((uv.x-sx)*asp,(uv.y-(1.-hy)-sy));
 float r=length(d*vec2(.8,1.25));
 c+=sun*disc*(.42*exp(-r*4.2)*smoothstep(1.05,.15,e)+.85*exp(-r*12.));
 c+=vec3(1.,.90,.72)*disc*1.9*smoothstep(.0275,.0235,length(d));
 // nuages étirés
 if(cloud>.01){vec2 p=vec2(uv.x*asp*1.15+time*.0025,(e+.12)*5.2);float n=fbm(p*vec2(1.,2.6)+fbm(p*2.)*.55);float m=smoothstep(.50,.80,n)*smoothstep(.02,.22,e)*smoothstep(1.02,.42,e);
  float lit=fbm(p*vec2(1.,2.6)+vec2(.12*clamp((sx-uv.x)*4.,-1.,1.),-.16)+fbm(p*2.)*.55);vec3 cc=mix(s2*.75+s3*.12,sun*.85+s4*.35,clamp((n-lit)*3.2+.45,0.,1.)*exp(-abs(uv.x-sx)*1.1));c=mix(c,cc,m*cloud*.72);}
 // étoiles
 if(star>.01){vec2 g=vec2(uv.x*asp,uv.y)*res.y/ (res.y>1300.?5.2:3.6);float k=0.;vec2 id=floor(g/6.);vec2 f=g/6.-id-.5;float h=hs(id);if(h>.80){vec2 of=vec2(hs(id+3.1),hs(id+7.7))*.6-.3;float tw=.65+.35*sin(time*1.7+h*90.);k=smoothstep(.075+.085*pow(hs(id+1.3),4.),.0,length(f-of))*tw*(.22+.78*pow(hs(id+9.2),4.));}
  float mw=exp(-pow(abs((uv.x-.30)*asp*.62-(uv.y-.62)*.95),2.)*26.)*fbm(vec2(uv.x*asp,uv.y)*6.)*moon;
  c+=vec3(.82,.89,1.)*k*star*smoothstep(.18,.75,e)*1.7+vec3(.20,.28,.62)*mw*.20*smoothstep(.0,.4,e);}
 // lune
 if(moon>.01){vec2 m=vec2((uv.x-sx)*asp,uv.y-(1.-hy)-sy);float R=mr,l=length(m);float a=smoothstep(R,R*.95,l);vec2 mu=m/R;mu=mat2(.94,-.34,.34,.94)*mu;float te=cos(6.28318*ph)*sqrt(max(0.,1.-mu.y*mu.y));float lt=ph<.5?mu.x-te:-mu.x-te;float phz=smoothstep(-.10,.14,lt);float cr=.70+.30*smoothstep(.30,.62,fbm(mu*1.9+7.))+.16*fbm(mu*7.+2.);
  c=mix(c,vec3(.96,.93,.85)*cr*(.012+1.08*phz)*1.12,a*moon);c+=vec3(.36,.48,.86)*moon*(.26*exp(-l*9.)+.045*exp(-l*2.8));}
${MONDE.lointain} c=mix(c,haze,exp(-max(e,0.)*22.)*.25);
 c+=(hs(uv*res+fract(time))-.5)*.004;
 o=vec4(tone(c),1);}`);
    MONDE.programme(this, mk, common);
    this.fin = mk(`const vec2 q[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));out vec2 uv;void main(){gl_Position=vec4(q[gl_VertexID],0,1);uv=q[gl_VertexID]*.5+.5;}`,
      common + `in vec2 uv;out vec4 o;uniform sampler2D tx,tp;uniform float wl,sb,sa,px,tree,gl0,shx,shw;uniform vec3 shore,deep;
${MONDE.avant}${MONDE.scene}void main(){vec2 p=vec2(uv.x,1.-uv.y);vec3 c;
 if(p.y<wl){c=scene(p);}
 else{float d=(p.y-wl)/(1.-wl);float z=1./(d*3.2+.10);float n=vn(vec2(p.x*asp*34.*z*.35,z*26.-time*.55))-.5,n2=vn(vec2(p.x*asp*12.*z*.35+4.,z*11.-time*.28))-.5;
  vec2 q=vec2(p.x+(n*.010+n2*.012)*(.12+d*1.4),wl-(p.y-wl)*(.86)+(n*.012+n2*.018)*d);q.y=clamp(q.y,.002,wl);
  c=scene(q);float fr=mix(.80,.40,smoothstep(0.,.85,d));c=mix(deep,c,fr);c*=mix(1.,.60,smoothstep(.15,1.,d));
  c+=pow(max(0.,n+n2*.6),3.)*2.2*exp(-abs(p.x-sx)*5.)*disc*sun*.35*(1.-d);c+=.05*smoothstep(.0045,.0,p.y-wl)*hazeS;}
 c+=(hs(uv*res+fract(time))-.5)*.007;o=vec4(c,1);}`);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    this.vao0 = gl.createVertexArray();
  }
  profil(v) { // v : tableau 0..1, le relief de la dernière sortie longue
    const gl = this.gl; if (!gl) return; this.pv = v; this.tp && gl.deleteTexture(this.tp); const t = this.tp = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, v.length, 1, 0, gl.RED, gl.FLOAT, new Float32Array(v));
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  }
  // position (px) d'un point de la rive ; u : 0 = départ, 1 = arrivée
  rive(u) { const m = this.cur.m, n = this.pv.length - 1, k = Math.min(n, Math.max(0, u * n)), i = Math.floor(k), f = k - i, v = this.pv[i] * (1 - f) + this.pv[Math.min(n, i + 1)] * f; return [(m.shx + m.shw * u) * this.W, (m.sb - m.sa * v) * this.H] }
  targets() {
    const gl = this.gl, w = this.cv.width, h = this.cv.height; if (this.fw === w && this.fh === h) return; this.fw = w; this.fh = h;
    for (const o of [this.fb, this.fb2]) o && gl.deleteFramebuffer(o); for (const o of [this.rc, this.rd]) o && gl.deleteRenderbuffer(o); this.tx && gl.deleteTexture(this.tx);
    this.tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    this.fb2 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tx, 0);
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    this.rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rc);
    this.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rd);
  }
  resize() { const d = Math.min(devicePixelRatio || 1, this.small ? 2 : 1.5) * (this.q || 1), w = this.cv.clientWidth || innerWidth, h = this.cv.clientHeight || innerHeight; this.W = w; this.H = h; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.kick && this.kick() }
  // caméra : cx = semaine visée, span = largeur vue à la distance des sommets, y = hauteur, yaw = petit angle
  static mix(a, b, k) { return a + (b - a) * k }
  set(view, instant) {
    const c = { ...view.cam }, m = MOODS[view.mood]; const M = { hy: view.hy ?? m.hy };
    for (const k of COLK) M[k] = hex(m[k]); for (const k of NUMK) if (!(k in M)) M[k] = m[k] ?? 0; M.fut = 1; M.bk = view.bk ?? 1; M.wl = view.wl ?? .505; M.hs = view.hs ?? .468; M.sb = view.sb ?? .497; M.sa = view.sa ?? .040; M.tree = view.tree ?? 1; M.shx = view.shx ?? 0; M.shw = view.shw ?? 1; M.fol = view.fol ?? 0;
    for (const k of ['sx', 'sy']) if (view[k] != null) M[k] = view[k];
    if (!this.cur || instant) { this.cur = { c, m: M }; this.tr = null; this.mat() } else { this.tr = { from: { c: { ...this.cur.c }, m: { ...this.cur.m } }, to: { c, m: M }, t0: performance.now(), d: this.lent ? 500 : view.dur || 1900 } }
    this.kick();
  }
  mat() {
    const { c, m } = this.cur, asp = this.W / this.H, zc = 13, fov = c.fov || 30, tan = Math.tan(fov * Math.PI / 360); // fov horizontal
    const dist = c.span * (this.small ? Math.max(1, 9 * this.W / c.span / Math.max(90, m.wl * this.H - (c.top ?? 205))) : Math.max(c.k || .58, asp / 1.66)) / 2 / tan, yaw = (c.yaw || 0) * Math.PI / 180, tx = c.cx + (this.dx || 0), ty = c.ty || 0;
    const eye = [tx + Math.sin(yaw) * dist, c.y, zc - Math.cos(yaw) * dist];
    const f = [tx - eye[0], 0, zc - eye[2]], l = Math.hypot(f[0], f[2]); f[0] /= l; f[2] /= l; const pt = (c.pitch || 0) * Math.PI / 180;
    const F = [f[0] * Math.cos(pt), Math.sin(pt), f[2] * Math.cos(pt)], R = [-f[2] * -1, 0, f[0] * -1]; // droite
    const right = [f[2], 0, -f[0]], U = [right[2] * F[1] - 0 * F[2], right[0] * -F[2] * -1 * -1 + right[2] * F[0] * -1, 0];
    // base orthonormée (repère indirect volontaire : x vers la droite de l'écran = semaines qui avancent)
    const r = [f[2] >= 0 ? f[2] : f[2], 0, -f[0]], u = [-F[1] * f[0], Math.cos(pt), -F[1] * f[2]];
    const n = Math.max(.5, dist - 60), fr = dist + 60, sx = 1 / tan, sy = asp / tan, off = 1 - 2 * m.hy; // décalage d'objectif : l'horizon tombe à hy
    const A = (fr + n) / (fr - n), B = -2 * fr * n / (fr - n);
    const e = eye, dr = -(r[0] * e[0] + r[2] * e[2]), du = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), df = -(F[0] * e[0] + F[1] * e[1] + F[2] * e[2]);
    // clip = P * V  (colonnes)
    const row = (a, b, c, d) => [a, b, c, d];
    const X = [r[0] * sx, r[1] * sx, r[2] * sx, dr * sx], Y = [u[0] * sy + off * F[0], u[1] * sy + off * F[1], u[2] * sy + off * F[2], du * sy + off * df], Z = [F[0] * A, F[1] * A, F[2] * A, df * A + B], Wc = [F[0], F[1], F[2], df];
    this.eye = eye; this.d0 = dist - 7; return this.vp = new Float32Array([X[0], Y[0], Z[0], Wc[0], X[1], Y[1], Z[1], Wc[1], X[2], Y[2], Z[2], Wc[2], X[3], Y[3], Z[3], Wc[3]]);
  }
  project(x, y, z) { const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 * this.W + this.W / 2, this.H / 2 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5 * this.H, w] }
  uni(pr) {
    const gl = this.gl, { m } = this.cur, u = pr.u, f = (k, v) => u[k] != null && gl.uniform1f(u[k], v), v3 = (k, v) => u[k] != null && gl.uniform3fv(u[k], v); gl.useProgram(pr.p);
    for (const k of ['s0', 's1', 's2', 's3', 's4', 'sun', 'haze', 'hazeS', 'amb', 'line', 'shore', 'deep']) v3(k, m[k]);
    for (const k of ['sx', 'sy', 'star', 'moon', 'disc', 'cloud', 'hy', 'sunI', 'ambI', 'hz', 'side', 'fut', 'wl', 'sb', 'sa', 'tree', 'shx', 'shw', 'bk', 'win', 'fol']) f(k, m[k]); if (this.W < this.H) f('sy', Math.min(m.sy, .13 + m.moon * .2)); /* écran en hauteur : le soleil passe sous le titre */ if (pr === this.sky) f('hy', m.hs); f('ph', this.phase); f('mr', this.W < this.H ? .030 : .044); f('par', (this.cur.c.cx - 28) * .02); f('ex', m.exp); f('time', this.t); f('asp', this.W / this.H); f('today', this.today); f('grow', this.grow); f('d0', this.d0);
    u.res != null && gl.uniform2f(u.res, this.cv.width, this.cv.height);
  }
  frame(now) {
    if (this.dead) return; const gl = this.gl; this.t = now / 1000;
    if (this.tr) { let k = Math.min(1, Math.max(0, now - this.tr.t0) / this.tr.d); const e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, { from: a, to: b } = this.tr, c = {}, m = {}; for (const q in b.c) c[q] = Decor.mix(a.c[q] ?? b.c[q], b.c[q], e); for (const q in b.m) m[q] = Array.isArray(b.m[q]) ? b.m[q].map((v, i) => Decor.mix(a.m[q][i], v, e)) : Decor.mix(a.m[q], b.m[q], e); this.cur = { c, m }; if (k >= 1) this.tr = null }
    if (this.ready) { const k = Math.min(1, Math.max(0, now - this.t0) / (this.growMs ?? 2200)); this.grow = 1 - Math.pow(1 - k, 3.2); this.growing = k < 1 }
    if (this.hook) this.hook(this.cur.m); this.dx = (this.dx || 0) + ((this.vise || 0) - (this.dx || 0)) * .06;
    this.targets(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); this.mat();
    this.uni(this.sky); gl.bindVertexArray(this.vao0); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    if (this.ready) MONDE.dessiner(this);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb2); gl.blitFramebuffer(0, 0, this.fw, this.fh, 0, 0, this.fw, this.fh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); this.uni(this.fin); const u = this.fin.u, m = this.cur.m; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tx); gl.uniform1i(u.tx, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tp); gl.uniform1i(u.tp, 1);
    gl.uniform1f(u.px, this.H); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (const f of this.cbs) f(this);
  }
  kick(ms) {
    if (this.dead) return; const now = performance.now(); this.until = Math.max(this.until || 0, now + (ms ?? (this.lent ? 0 : this.small ? 2e4 : 1e12)));
    if (this.raf) return; let last = 0, sum = 0, cnt = 0;
    const loop = n => {
      const busy = this.tr || this.growing || !this.ready || this.court;
      if (!document.hidden && n > (this.repos || 0) && (busy ? n - last > 14 : n - last > 38)) { const dt = n - last; last = n; this.frame(n); if (this.lent && !this.tr) this.repos = n + Math.min(350, dt * 1.2); if (this.ready && dt < 5000 && !this.fixeQ) { sum += dt; cnt++; if ((cnt === 5 && sum / cnt > 170) || (cnt >= 24 && sum / cnt > 70)) { this.fixeQ = 1; this.lent = 1; this.onlent && this.onlent(); this.until = 0; this.q = sum / cnt > 170 ? .45 : .65; if (this.tr) this.tr.d = Math.min(this.tr.d, 600); this.resize() } else if (cnt >= 24) sum = cnt = 0 } }
      this.raf = busy || n < this.until ? requestAnimationFrame(loop) : 0;
    };
    this.raf = requestAnimationFrame(loop);
  }
}
