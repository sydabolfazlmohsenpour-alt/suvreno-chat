"use strict";
/* =====================================================================
   Suvreno — بازی‌خونه‌ی سه‌بعدی (games3d.js)
   ✦ موتور سه‌بعدی سبک و بدون کتابخانه‌ی بیرونی (WebGL) + ۱۴ بازی‌ی سه‌بعدی.
   ✦ بعد از games.js لود می‌شود (از ابزارهای مشترکِ window.__SuvG استفاده می‌کند).
   ✦ سطح دسترسی: tier = "free" (۴ بازی) | "start" (+۵ بازی) | "plus" (+۵ بازی)
   ✦ اگر WebGL نباشد یا خطایی رخ بدهد فقط همان بازی پیام می‌دهد؛ چت و بقیه‌ی اپ دست‌نخورده می‌مانند.
   ===================================================================== */
(function () {
  try {
    const V = window.__SuvG;
    if (!V || !window.SuvArcade) { console.warn("games3d.js: helpers missing"); return; }
    const { clamp, rnd, ri } = V;
    const t = V.t, toFa = V.toFa, vib = V.vib;
/* ===================== موتور سه‌بعدی سبک (WebGL، بدون کتابخانه‌ی بیرونی) ===================== */
const EPS = 1e-6;
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const hex3 = (() => { const m = {}; return (h) => { let r = m[h]; if (!r) { const n = parseInt(String(h).slice(1), 16); r = m[h] = new Float32Array([(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]); } return r; }; })();
const hsl3 = (h, s, l) => { h = ((h % 360) + 360) % 360 / 360; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return new Float32Array([f(h + 1 / 3), f(h), f(h - 1 / 3)]); };

/* ----- ماتریس‌ها (ستون‌محور مثل WebGL) ----- */
function mPersp(o, fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); }
function mLook(o, ex, ey, ez, tx, ty, tz) {
  let fx = tx - ex, fy = ty - ey, fz = tz - ez; let l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
  let sx = fy * 0 - fz * 1, sy = fz * 0 - fx * 0, sz = fx * 1 - fy * 0; /* f × up(0,1,0) */
  sx = -fz; sy = 0; sz = fx; l = Math.hypot(sx, sz) || 1; sx /= l; sz /= l;
  const ux = sy * fz - sz * fy, uy = sz * fx - sx * fz, uz = sx * fy - sy * fx;
  o[0] = sx; o[1] = ux; o[2] = -fx; o[3] = 0; o[4] = sy; o[5] = uy; o[6] = -fy; o[7] = 0; o[8] = sz; o[9] = uz; o[10] = -fz; o[11] = 0;
  o[12] = -(sx * ex + sy * ey + sz * ez); o[13] = -(ux * ex + uy * ey + uz * ez); o[14] = (fx * ex + fy * ey + fz * ez); o[15] = 1;
}
const _t16 = new Float32Array(16);
function mMul(o, a, b) { const r = o === a || o === b ? _t16 : o; for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) r[c * 4 + rr] = a[rr] * b[c * 4] + a[4 + rr] * b[c * 4 + 1] + a[8 + rr] * b[c * 4 + 2] + a[12 + rr] * b[c * 4 + 3]; if (r !== o) o.set(r); return o; }
function mModel(o, px, py, pz, sx, sy, sz, ry, rx, rz) {
  const cy = Math.cos(ry), sy_ = Math.sin(ry), cx = Math.cos(rx), sx_ = Math.sin(rx), cz = Math.cos(rz), sz_ = Math.sin(rz);
  const r00 = cy * cz + sy_ * sx_ * sz_, r01 = -cy * sz_ + sy_ * sx_ * cz, r02 = sy_ * cx, r10 = cx * sz_, r11 = cx * cz, r12 = -sx_, r20 = -sy_ * cz + cy * sx_ * sz_, r21 = sy_ * sz_ + cy * sx_ * cz, r22 = cy * cx;
  o[0] = r00 * sx; o[1] = r10 * sx; o[2] = r20 * sx; o[3] = 0; o[4] = r01 * sy; o[5] = r11 * sy; o[6] = r21 * sy; o[7] = 0; o[8] = r02 * sz; o[9] = r12 * sz; o[10] = r22 * sz; o[11] = 0; o[12] = px; o[13] = py; o[14] = pz; o[15] = 1;
}
function mNormal(o, m) { /* وارون‌ترانهاده‌ی ۳×۳ بالایی (برای نورپردازی درست حتی با مقیاس نامساوی) */
  const a0 = m[0], a1 = m[1], a2 = m[2], b0 = m[4], b1 = m[5], b2 = m[6], c0 = m[8], c1 = m[9], c2 = m[10];
  const x0 = b1 * c2 - b2 * c1, x1 = b2 * c0 - b0 * c2, x2 = b0 * c1 - b1 * c0;
  let det = a0 * x0 + a1 * x1 + a2 * x2; det = Math.abs(det) < 1e-12 ? 1 : 1 / det;
  o[0] = x0 * det; o[1] = x1 * det; o[2] = x2 * det;
  o[3] = (c1 * a2 - c2 * a1) * det; o[4] = (c2 * a0 - c0 * a2) * det; o[5] = (c0 * a1 - c1 * a0) * det;
  o[6] = (a1 * b2 - a2 * b1) * det; o[7] = (a2 * b0 - a0 * b2) * det; o[8] = (a0 * b1 - a1 * b0) * det;
}

/* ----- ساخت مش‌ها (موقعیت + نرمال، شاخص ۱۶بیتی) ----- */
function buildMesh(gl, pos, idx) {
  const vbo = gl.createBuffer(), ibo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  return { vbo, ibo, n: idx.length };
}
function geoBox() {
  const p = [], ix = [], F = [[0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, -1], [0, -1, 0, 1, 0, 0, 0, 0, 1]];
  F.forEach((f, i) => { const n = [f[0], f[1], f[2]], u = [f[3], f[4], f[5]], v = [f[6], f[7], f[8]]; if (i === 4) { v[0] = 0; v[1] = 0; v[2] = -1; } if (i === 5) { v[0] = 0; v[1] = 0; v[2] = 1; }
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c) => p.push((n[0] + u[0] * c[0] + v[0] * c[1]) * 0.5, (n[1] + u[1] * c[0] + v[1] * c[1]) * 0.5, (n[2] + u[2] * c[0] + v[2] * c[1]) * 0.5, n[0], n[1], n[2]));
    const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  return [p, ix];
}
function geoSphere(sg, rg, noise) {
  const p = [], ix = [];
  for (let y = 0; y <= rg; y++) { const v = y / rg, th = v * Math.PI; for (let x = 0; x <= sg; x++) { const u = x / sg, ph = u * Math.PI * 2; let nx = Math.cos(ph) * Math.sin(th), ny = Math.cos(th), nz = Math.sin(ph) * Math.sin(th); let r = 0.5; if (noise) r *= 1 + noise(nx, ny, nz); p.push(nx * r, ny * r, nz * r, nx, ny, nz); } }
  for (let y = 0; y < rg; y++) for (let x = 0; x < sg; x++) { const a = y * (sg + 1) + x, b = a + sg + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  if (noise) { /* نرمال‌های درست برای مش دفرمه: از اختلاف همسایه‌ها */
    const V = (i) => [p[i * 6], p[i * 6 + 1], p[i * 6 + 2]]; const acc = new Float32Array(p.length / 6 * 3);
    for (let i = 0; i < ix.length; i += 3) { const a = V(ix[i]), b = V(ix[i + 1]), c = V(ix[i + 2]); const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]; for (let k = 0; k < 3; k++) { acc[ix[i + k] * 3] += nx; acc[ix[i + k] * 3 + 1] += ny; acc[ix[i + k] * 3 + 2] += nz; } }
    for (let i = 0; i < acc.length / 3; i++) { const l = Math.hypot(acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]) || 1; p[i * 6 + 3] = acc[i * 3] / l; p[i * 6 + 4] = acc[i * 3 + 1] / l; p[i * 6 + 5] = acc[i * 3 + 2] / l; } }
  return [p, ix];
}
function geoCyl(sg, topR) { /* استوانه/مخروط ارتفاع ۱ (از y=-0.5 تا 0.5)، شعاع پایین ۰٫۵ */
  const p = [], ix = [], tr = topR == null ? 0.5 : topR * 0.5; const sl = (0.5 - tr);
  for (let i = 0; i <= sg; i++) { const a = i / sg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let nx = c, ny = sl, nz = s; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; p.push(c * 0.5, -0.5, s * 0.5, nx, ny, nz, c * tr, 0.5, s * tr, nx, ny, nz); }
  for (let i = 0; i < sg; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  let b = p.length / 6; p.push(0, 0.5, 0, 0, 1, 0); for (let i = 0; i <= sg; i++) { const a = i / sg * Math.PI * 2; p.push(Math.cos(a) * tr, 0.5, Math.sin(a) * tr, 0, 1, 0); } for (let i = 0; i < sg; i++) ix.push(b, b + 2 + i, b + 1 + i);
  b = p.length / 6; p.push(0, -0.5, 0, 0, -1, 0); for (let i = 0; i <= sg; i++) { const a = i / sg * Math.PI * 2; p.push(Math.cos(a) * 0.5, -0.5, Math.sin(a) * 0.5, 0, -1, 0); } for (let i = 0; i < sg; i++) ix.push(b, b + 1 + i, b + 2 + i);
  return [p, ix];
}
function geoTorus(sg, tg, tube) { /* حلقه در صفحه‌ی XY، شعاع ۰٫۵ */
  const p = [], ix = [];
  for (let i = 0; i <= sg; i++) { const a = i / sg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); for (let j = 0; j <= tg; j++) { const b = j / tg * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b); const r = 0.5 + tube * cb; p.push(ca * r, sa * r, tube * sb, ca * cb, sa * cb, sb); } }
  for (let i = 0; i < sg; i++) for (let j = 0; j < tg; j++) { const a = i * (tg + 1) + j, b = a + tg + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  return [p, ix];
}
function geoDisc(sg) { const p = [0, 0, 0, 0, 1, 0], ix = []; for (let i = 0; i <= sg; i++) { const a = i / sg * Math.PI * 2; p.push(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0, 1, 0); } for (let i = 0; i < sg; i++) ix.push(0, i + 2, i + 1); return [p, ix]; }
function geoPlane() { return [[-0.5, 0, -0.5, 0, 1, 0, 0.5, 0, -0.5, 0, 1, 0, 0.5, 0, 0.5, 0, 1, 0, -0.5, 0, 0.5, 0, 1, 0], [0, 2, 1, 0, 3, 2]]; }
function geoWedge() { /* گُوِه/سطح شیب‌دار: قاعده‌ی مربعی، شیب از عقب (z=+) تا جلو (z=-) — برای بالِ هواپیما و دماغه */
  const A = [-0.5, -0.5, 0.5], B = [0.5, -0.5, 0.5], C = [0.5, -0.5, -0.5], D = [-0.5, -0.5, -0.5], E = [-0.5, 0.5, 0.5], F = [0.5, 0.5, 0.5];
  const p = [], ix = []; const tri = (a, b, c) => { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; const b0 = p.length / 6; [a, b, c].forEach((v) => p.push(v[0], v[1], v[2], n[0], n[1], n[2])); ix.push(b0, b0 + 1, b0 + 2); };
  tri(A, B, F); tri(A, F, E); tri(D, C, B); tri(D, B, A); tri(C, D, E); tri(C, E, F); tri(A, E, D); tri(B, C, F);
  return [p, ix];
}

/* ----- رندرر ----- */
const VS = "attribute vec3 aP;attribute vec3 aN;uniform mat4 uMV,uP;uniform mat3 uNM;uniform float uCurve,uBend;uniform vec3 uSc,uPos;varying vec3 vN,vV,vW;void main(){vec4 v=uMV*vec4(aP,1.0);vV=v.xyz;vN=uNM*aN;vW=aP*uSc+uPos;float d=max(-v.z,0.0);v.y-=uCurve*d*d;v.x+=uBend*d*d;gl_Position=uP*v;}";
const FS = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform vec3 uCol,uEmis,uSun,uSunCol,uAmbT,uAmbB,uFog,uPLp,uPLc,uPatCol,uUp;uniform float uFogD,uSpec,uAlpha,uUnlit,uPat,uPLr,uExp;varying vec3 vN,vV,vW;vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 vd=normalize(-vV);vec3 base=uCol;if(uPat>0.0){vec2 q=vW.xz/uPat;vec2 f=abs(fract(q-0.5)-0.5);float l=min(f.x,f.y);float k=1.0-smoothstep(0.0,0.045,l);base=mix(base,uPatCol,k*0.9);}vec3 bl=base*base;vec3 aT=uAmbT*uAmbT;vec3 aB=uAmbB*uAmbB;float ndl=dot(n,uSun);float nd=max(ndl,0.0);float wr=clamp((ndl+0.3)/1.3,0.0,1.0);vec3 amb=mix(aB,aT,dot(n,uUp)*0.5+0.5);float ndv=max(dot(n,vd),0.0);vec3 c=bl*(amb+uSunCol*uSunCol*mix(nd,wr,0.45)*1.2);if(uPLr>0.0){vec3 L=uPLp-vV;float dl=length(L);L/=max(dl,0.001);float at=clamp(1.0-dl/uPLr,0.0,1.0);at*=at;c+=bl*uPLc*uPLc*max(dot(n,L),0.0)*at*1.8;}float gl=mix(20.0,150.0,uSpec);vec3 h=normalize(uSun+vd);float sp=pow(max(dot(n,h),0.0),gl)*(gl+8.0)*0.03*uSpec*step(0.001,nd);c+=uSunCol*uSunCol*sp;float fr=pow(1.0-ndv,5.0);vec3 r=reflect(-vd,n);vec3 ev=mix(aB,aT,clamp(dot(r,uUp)*0.5+0.5,0.0,1.0));float rf=(0.03+0.97*fr)*uSpec*1.6;c+=ev*rf*mix(vec3(1.0),bl*2.0+0.15,uSpec*0.5);c+=aT*pow(1.0-ndv,3.0)*0.14*(1.0-uUnlit);c=aces(c*uExp);c=sqrt(c);c+=uEmis;c=mix(c,base+uEmis,uUnlit);float ff=1.0-exp(-pow(length(vV)*uFogD,2.0));c=mix(c,uFog,clamp(ff,0.0,1.0));gl_FragColor=vec4(c,uAlpha);}";
const SKVS = "attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,0.9999,1.0);}";
const SKFS = "precision mediump float;uniform vec3 uTop,uBot,uMid,uSunC;uniform float uHor,uSunS;uniform vec2 uSunP,uAsp;varying vec2 vP;void main(){float k=clamp((vP.y-uHor)*0.9,-1.0,1.0);vec3 c=k>0.0?mix(uBot,mix(uMid,uTop,clamp(k*1.4,0.0,1.0)),smoothstep(0.0,0.55,k)):mix(uBot,uBot*0.7,clamp(-k,0.0,1.0));vec2 d=(vP-uSunP)*uAsp;float r=length(d);float g=uSunS>0.0?exp(-r*3.2/uSunS)*0.55+(1.0-smoothstep(uSunS*0.1,uSunS*0.125,r))*1.2:0.0;c+=uSunC*g;gl_FragColor=vec4(c,1.0);}";
const PVS = "attribute vec3 aP;attribute vec4 aC;attribute float aS;uniform mat4 uV,uP;uniform float uPS,uCurve,uBend;varying vec4 vC;void main(){vec4 v=uV*vec4(aP,1.0);float d=max(-v.z,0.0);v.y-=uCurve*d*d;v.x+=uBend*d*d;gl_Position=uP*v;gl_PointSize=clamp(aS*uPS/max(-v.z,0.5),1.0,96.0);vC=aC;}";
const PFS = "precision mediump float;varying vec4 vC;void main(){float d=length(gl_PointCoord-0.5)*2.0;if(d>1.0)discard;float a=1.0-d;a*=a;gl_FragColor=vec4(vC.rgb*(0.6+0.8*a),vC.a*a);}";

function makeRenderer(canvas) {
  let gl = null;
  const attrs = { antialias: (window.devicePixelRatio || 1) < 1.6, alpha: false, depth: true, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false };
  try { gl = canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs); } catch {}
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("shader: " + gl.getShaderInfoLog(s)); return s; };
  const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link: " + gl.getProgramInfoLog(p)); return p; };
  const uni = (p, names) => { const o = {}; names.forEach((n) => { o[n] = gl.getUniformLocation(p, n); }); return o; };
  const P = prog(VS, FS), U = uni(P, ["uMV", "uP", "uNM", "uCurve", "uBend", "uSc", "uPos", "uCol", "uEmis", "uSun", "uSunCol", "uAmbT", "uAmbB", "uFog", "uPLp", "uPLc", "uPatCol", "uFogD", "uSpec", "uAlpha", "uUnlit", "uPat", "uPLr", "uUp", "uExp"]);
  const aP = gl.getAttribLocation(P, "aP"), aN = gl.getAttribLocation(P, "aN");
  const SK = prog(SKVS, SKFS), SU = uni(SK, ["uTop", "uBot", "uMid", "uSunC", "uHor", "uSunS", "uSunP", "uAsp"]);
  const skyBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const PP = prog(PVS, PFS), PU = uni(PP, ["uV", "uP", "uPS", "uCurve", "uBend"]);
  const paP = gl.getAttribLocation(PP, "aP"), paC = gl.getAttribLocation(PP, "aC"), paS = gl.getAttribLocation(PP, "aS");
  const MAXP = 1400, pbuf = gl.createBuffer(), pdata = new Float32Array(MAXP * 8);
  gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferData(gl.ARRAY_BUFFER, pdata.byteLength, gl.DYNAMIC_DRAW);
  const pp = { x: new Float32Array(MAXP), y: new Float32Array(MAXP), z: new Float32Array(MAXP), vx: new Float32Array(MAXP), vy: new Float32Array(MAXP), vz: new Float32Array(MAXP), life: new Float32Array(MAXP), max: new Float32Array(MAXP), size: new Float32Array(MAXP), r: new Float32Array(MAXP), g: new Float32Array(MAXP), b: new Float32Array(MAXP), grav: new Float32Array(MAXP), drag: new Float32Array(MAXP), n: 0 };

  const R = { gl, W: 1, H: 1, pr: 1, lost: false, draws: 0 };
  R.mesh = {};
  const mk = (n, g) => { R.mesh[n] = buildMesh(gl, g[0], g[1]); };
  mk("box", geoBox()); mk("sphere", geoSphere(18, 12)); mk("lsphere", geoSphere(10, 7)); mk("cyl", geoCyl(16)); mk("cone", geoCyl(16, 0)); mk("torus", geoTorus(28, 10, 0.07)); mk("fat", geoTorus(24, 10, 0.16)); mk("disc", geoDisc(20)); mk("plane", geoPlane()); mk("wedge", geoWedge());
  const mkRock = (seed) => { const f = (x, y, z) => Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed * 1.7) * 0.22 + Math.sin(z * 4.3 + seed * 2.3 + x * 1.3) * 0.16 + Math.sin((x + y + z) * 6 + seed) * 0.07; mk("rock" + seed, geoSphere(14, 10, f)); };
  mkRock(1); mkRock(2); mkRock(3);

  const view = new Float32Array(16), proj = new Float32Array(16), mv = new Float32Array(16), mdl = new Float32Array(16), nm = new Float32Array(9), v0 = new Float32Array(16), pv0 = new Float32Array(16);
  const env = { top: hex3("#0b1230"), mid: hex3("#1b2a63"), bot: hex3("#2a3d7a"), fog: hex3("#2a3d7a"), fogD: 0.012, sun: [0.4, 0.8, 0.45], sunCol: hex3("#fff2d6"), ambT: hex3("#6f86c8"), ambB: hex3("#262a3f"), curve: 0, bend: 0, sunDisc: null, hor: 0, plR: 0, plp: new Float32Array(3), plc: hex3("#ffb36b") };
  R.env = env;
  const cam = { x: 0, y: 3, z: 6, tx: 0, ty: 1, tz: -6, fov: 1.05, near: 0.2, far: 400, shake: 0 };
  R.cam = cam;
  let lastMesh = null, sunV = new Float32Array(3), cfov = 1.05;

  R.resize = (w, h, pr) => { R.W = w; R.H = h; R.pr = pr; canvas.width = Math.max(2, Math.floor(w * pr)); canvas.height = Math.max(2, Math.floor(h * pr)); canvas.style.width = w + "px"; canvas.style.height = h + "px"; gl.viewport(0, 0, canvas.width, canvas.height); };
  R.begin = () => {
    if (R.lost) return false;
    R.draws = 0; lastMesh = null; cSp = cAl = cUn = cPa = -1;
    const asp = canvas.width / canvas.height;
    let ex = cam.x, ey = cam.y, ez = cam.z;
    if (cam.shake > 0.001) { ex += (Math.random() - 0.5) * cam.shake; ey += (Math.random() - 0.5) * cam.shake; }
    mPersp(proj, cam.fov, asp, cam.near, cam.far); cfov = cam.fov;
    mLook(view, ex, ey, ez, cam.tx, cam.ty, cam.tz);
    /* خورشید/نور در فضای دید */
    const s = env.sun, l = Math.hypot(s[0], s[1], s[2]) || 1, sx = s[0] / l, sy = s[1] / l, sz = s[2] / l;
    sunV[0] = view[0] * sx + view[4] * sy + view[8] * sz; sunV[1] = view[1] * sx + view[5] * sy + view[9] * sz; sunV[2] = view[2] * sx + view[6] * sy + view[10] * sz;
    /* افق روی صفحه */
    const fx = cam.tx - ex, fy = cam.ty - ey, fz = cam.tz - ez, fl = Math.hypot(fx, fy, fz) || 1; const pitch = Math.asin(clamp(fy / fl, -1, 1)); env.hor = -Math.tan(pitch) / Math.tan(cam.fov / 2);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.clearColor(env.bot[0], env.bot[1], env.bot[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    /* آسمان */
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(SK);
    gl.uniform3fv(SU.uTop, env.top); gl.uniform3fv(SU.uBot, env.bot); gl.uniform3fv(SU.uMid, env.mid); gl.uniform1f(SU.uHor, clamp(env.hor, -1.5, 1.5)); gl.uniform2f(SU.uAsp, asp, 1);
    let sp = 0; if (env.sunDisc) { const d = env.sunDisc; const vx = view[0] * d.dir[0] + view[4] * d.dir[1] + view[8] * d.dir[2], vy = view[1] * d.dir[0] + view[5] * d.dir[1] + view[9] * d.dir[2], vz = view[2] * d.dir[0] + view[6] * d.dir[1] + view[10] * d.dir[2]; if (vz < -0.05) { const t = 1 / Math.tan(cam.fov / 2); gl.uniform2f(SU.uSunP, (vx / -vz) * t / asp, (vy / -vz) * t); gl.uniform3fv(SU.uSunC, d.col); sp = d.size; } }
    gl.uniform1f(SU.uSunS, sp); if (!sp) { gl.uniform2f(SU.uSunP, 9, 9); gl.uniform3fv(SU.uSunC, env.sunCol); }
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); const sl = gl.getAttribLocation(SK, "aP"); gl.enableVertexAttribArray(sl); gl.vertexAttribPointer(sl, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(sl);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    gl.useProgram(P); gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aN);
    gl.uniformMatrix4fv(U.uP, false, proj);
    gl.uniform3f(U.uUp, view[4], view[5], view[6]); gl.uniform1f(U.uExp, env.exp || 1.05); gl.uniform3fv(U.uSun, sunV); gl.uniform3fv(U.uSunCol, env.sunCol); gl.uniform3fv(U.uAmbT, env.ambT); gl.uniform3fv(U.uAmbB, env.ambB); gl.uniform3fv(U.uFog, env.fog); gl.uniform1f(U.uFogD, env.fogD);
    gl.uniform1f(U.uCurve, env.curve); gl.uniform1f(U.uBend, env.bend);
    if (env.plR > 0) { const p = env.plp; const px = view[0] * p[0] + view[4] * p[1] + view[8] * p[2] + view[12], py = view[1] * p[0] + view[5] * p[1] + view[9] * p[2] + view[13], pz = view[2] * p[0] + view[6] * p[1] + view[10] * p[2] + view[14]; gl.uniform3f(U.uPLp, px, py, pz); gl.uniform3fv(U.uPLc, env.plc); gl.uniform1f(U.uPLr, env.plR); } else gl.uniform1f(U.uPLr, 0);
    return true;
  };
  const NOPAT = hex3("#000000"); let cSp = -1, cAl = -1, cUn = -1, cPa = -1;
  /* رسم یک مش. o: {emis:[r,g,b]|Float32Array, spec, alpha, unlit, pat, patCol} */
  R.draw = (name, x, y, z, sx, sy, sz, ry, rx, rz, col, o) => {
    const m = R.mesh[name]; if (!m) return;
    mModel(mdl, x, y, z, sx, sy, sz, ry || 0, rx || 0, rz || 0); mMul(mv, view, mdl); mNormal(nm, mv);
    if (m !== lastMesh) { gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 24, 12); lastMesh = m; }
    gl.uniformMatrix4fv(U.uMV, false, mv); gl.uniformMatrix3fv(U.uNM, false, nm); gl.uniform3f(U.uSc, sx, sy, sz); gl.uniform3f(U.uPos, x, y, z);
    gl.uniform3fv(U.uCol, typeof col === "string" ? hex3(col) : col);
    if (o) { gl.uniform3fv(U.uEmis, o.emis ? (typeof o.emis === "string" ? hex3(o.emis) : o.emis) : NOPAT); const sp = o.spec == null ? 0.25 : o.spec, al = o.alpha == null ? 1 : o.alpha, un = o.unlit ? 1 : 0, pa = o.pat || 0; if (sp !== cSp) { gl.uniform1f(U.uSpec, sp); cSp = sp; } if (al !== cAl) { gl.uniform1f(U.uAlpha, al); cAl = al; } if (un !== cUn) { gl.uniform1f(U.uUnlit, un); cUn = un; } if (pa !== cPa) { gl.uniform1f(U.uPat, pa); cPa = pa; } if (pa) gl.uniform3fv(U.uPatCol, typeof o.patCol === "string" ? hex3(o.patCol) : (o.patCol || NOPAT)); }
    else { gl.uniform3fv(U.uEmis, NOPAT); if (cSp !== 0.25) { gl.uniform1f(U.uSpec, 0.25); cSp = 0.25; } if (cAl !== 1) { gl.uniform1f(U.uAlpha, 1); cAl = 1; } if (cUn !== 0) { gl.uniform1f(U.uUnlit, 0); cUn = 0; } if (cPa !== 0) { gl.uniform1f(U.uPat, 0); cPa = 0; } }
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); R.draws++;
  };
  /* سایه‌ی نرم زیر اجسام (قرص تیره‌ی نیمه‌شفاف) */
  const SH = new Float32Array([0, 0, 0]);
  R.shadow = (x, y, z, rx, rz, a) => { gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); for (let k = 0; k < 3; k++) { const f = 1 - k * 0.26; R.draw("disc", x, y + 0.02 + k * 0.004, z, rx * 2 * f, 1, rz * 2 * f, 0, 0, 0, SH, { alpha: a * 0.42, unlit: true }); } gl.depthMask(true); gl.disable(gl.BLEND); };
  /* رسمِ سطحِ داخلی (برای موج‌های انفجار که دوربین داخلشان قرار می‌گیرد) */
  R.inner = (on) => { gl.cullFace(on ? gl.FRONT : gl.BACK); };
  R.glowMode = (on) => { if (on) { gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); } else { gl.depthMask(true); gl.disable(gl.BLEND); } };
  R.alphaMode = (on) => { if (on) { gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else { gl.depthMask(true); gl.disable(gl.BLEND); } };

  /* ذرات */
  R.emit = (x, y, z, vx, vy, vz, life, size, r, g, b, grav, drag) => { if (pp.n >= MAXP) return; const i = pp.n++; pp.x[i] = x; pp.y[i] = y; pp.z[i] = z; pp.vx[i] = vx; pp.vy[i] = vy; pp.vz[i] = vz; pp.life[i] = life; pp.max[i] = life; pp.size[i] = size; pp.r[i] = r; pp.g[i] = g; pp.b[i] = b; pp.grav[i] = grav || 0; pp.drag[i] = drag || 0; };
  R.burst = (x, y, z, n, speed, life, size, c, grav) => { for (let k = 0; k < n; k++) { const a = Math.random() * 6.2832, e = Math.random() * 2 - 1, s = Math.sqrt(1 - e * e), sp = speed * (0.3 + Math.random() * 0.7); R.emit(x, y, z, Math.cos(a) * s * sp, e * sp, Math.sin(a) * s * sp, life * (0.5 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), c[0], c[1], c[2], grav || 0, 1.2); } };
  R.pclear = () => { pp.n = 0; };
  R.pstep = (dt, scroll) => {
    const n = pp.n; let j = 0; const sc = scroll || 0;
    for (let i = 0; i < n; i++) {
      const l = pp.life[i] - dt; if (l <= 0) continue;
      const k = 1 - pp.drag[i] * dt; pp.vx[i] *= k; pp.vz[i] *= k; pp.vy[i] = pp.vy[i] * k - pp.grav[i] * dt;
      if (j !== i) { pp.x[j] = pp.x[i]; pp.y[j] = pp.y[i]; pp.z[j] = pp.z[i]; pp.vx[j] = pp.vx[i]; pp.vy[j] = pp.vy[i]; pp.vz[j] = pp.vz[i]; pp.max[j] = pp.max[i]; pp.size[j] = pp.size[i]; pp.r[j] = pp.r[i]; pp.g[j] = pp.g[i]; pp.b[j] = pp.b[i]; pp.grav[j] = pp.grav[i]; pp.drag[j] = pp.drag[i]; }
      pp.life[j] = l; pp.x[j] += pp.vx[j] * dt; pp.y[j] += pp.vy[j] * dt; pp.z[j] += (pp.vz[j] + sc) * dt; j++;
    }
    pp.n = j;
  };
  R.pdraw = () => {
    const n = pp.n; if (!n) return;
    for (let i = 0; i < n; i++) { const a = pp.life[i] / pp.max[i], o = i * 8; pdata[o] = pp.x[i]; pdata[o + 1] = pp.y[i]; pdata[o + 2] = pp.z[i]; pdata[o + 3] = pp.r[i]; pdata[o + 4] = pp.g[i]; pdata[o + 5] = pp.b[i]; pdata[o + 6] = Math.min(1, a * 1.6); pdata[o + 7] = pp.size[i] * (0.35 + 0.65 * a); }
    drawPoints(pbuf, pdata, n, view);
  };
  function drawPoints(buf, data, n, V) {
    gl.useProgram(PP); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.uniformMatrix4fv(PU.uV, false, V); gl.uniformMatrix4fv(PU.uP, false, proj); gl.uniform1f(PU.uPS, canvas.height / (2 * Math.tan(cfov / 2))); gl.uniform1f(PU.uCurve, V === view ? env.curve : 0); gl.uniform1f(PU.uBend, V === view ? env.bend : 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); if (data) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 8));
    gl.enableVertexAttribArray(paP); gl.enableVertexAttribArray(paC); gl.enableVertexAttribArray(paS);
    gl.vertexAttribPointer(paP, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(paC, 4, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(paS, 1, gl.FLOAT, false, 32, 28);
    gl.drawArrays(gl.POINTS, 0, n); R.draws++;
    gl.disableVertexAttribArray(paP); gl.disableVertexAttribArray(paC); gl.disableVertexAttribArray(paS);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.useProgram(P); gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aN); lastMesh = null;
  }
  /* ستاره‌ها: ثابت نسبت به دوربین (فقط چرخش) */
  R.makeStars = (n, rad) => { const d = new Float32Array(n * 8); for (let i = 0; i < n; i++) { const a = Math.random() * 6.2832, e = Math.random() * 2 - 1, s = Math.sqrt(1 - e * e), o = i * 8, br = 0.5 + Math.random() * 0.5, tint = Math.random(); d[o] = Math.cos(a) * s * rad; d[o + 1] = e * rad; d[o + 2] = Math.sin(a) * s * rad; d[o + 3] = 0.8 + 0.2 * tint * br; d[o + 4] = 0.85 + 0.1 * br; d[o + 5] = 1; d[o + 6] = br; d[o + 7] = 0.4 + Math.random() * 1.1; } const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return { buf: b, n, data: null }; };
  R.drawStars = (st) => { v0.set(view); v0[12] = 0; v0[13] = 0; v0[14] = 0; gl.useProgram(PP); drawPoints(st.buf, null, st.n, v0); };
  R.end = () => { /* جای قلاب‌های آینده */ };
  R.destroy = () => { try { Object.keys(R.mesh).forEach((k) => { gl.deleteBuffer(R.mesh[k].vbo); gl.deleteBuffer(R.mesh[k].ibo); }); gl.deleteBuffer(pbuf); gl.deleteBuffer(skyBuf); gl.deleteProgram(P); gl.deleteProgram(SK); gl.deleteProgram(PP); const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } catch {} };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); R.lost = true; if (R.onLost) R.onLost(); });
  /* توابع کمکی نمایشی */
  R.project = (x, y, z) => { const vx = view[0] * x + view[4] * y + view[8] * z + view[12], vy = view[1] * x + view[5] * y + view[9] * z + view[13], vz = view[2] * x + view[6] * y + view[10] * z + view[14]; if (vz > -0.05) return null; const t = 1 / Math.tan(cam.fov / 2), asp = canvas.width / canvas.height; return [((vx / -vz) * t / asp * 0.5 + 0.5) * R.W, (0.5 - (vy / -vz) * t * 0.5) * R.H]; };
  return R;
}

const bx = (R, x, y, z, w, h, d, c, o, ry) => R.draw("box", x, y + h / 2, z, w, h, d, ry || 0, 0, 0, c, o);
/* ===================== اجرای بازی سه‌بعدی (حلقه، اندازه‌ی تطبیقی، ورودی، پاک‌سازی) ===================== */
function injectCss() {
  if (document.getElementById("g3css")) return;
  const s = document.createElement("style"); s.id = "g3css";
  s.textContent = ".g3-pop{position:absolute;left:50%;top:34%;transform:translate(-50%,0);font-weight:900;font-size:22px;pointer-events:none;z-index:3;text-shadow:0 2px 12px rgba(0,0,0,.55);animation:g3pop .9s ease-out forwards;white-space:nowrap}@keyframes g3pop{0%{opacity:0;transform:translate(-50%,10px) scale(.6)}18%{opacity:1;transform:translate(-50%,0) scale(1.12)}100%{opacity:0;transform:translate(-50%,-46px) scale(1)}}" +
    ".g3-joy{position:absolute;bottom:22px;width:112px;height:112px;border-radius:50%;border:2px solid rgba(255,255,255,.28);background:rgba(255,255,255,.07);z-index:3;pointer-events:none;touch-action:none}.g3-joy i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.4);border:2px solid rgba(255,255,255,.6)}" +
    ".g3-btn{position:absolute;z-index:3;border-radius:50%;border:2px solid rgba(255,255,255,.45);background:rgba(255,255,255,.14);color:#fff;font-weight:900;font-family:inherit;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none}.g3-btn:active,.g3-btn.on{background:rgba(255,255,255,.32)}" +
    ".g3-hud2{position:absolute;left:0;right:0;top:6px;z-index:3;display:flex;justify-content:center;gap:10px;pointer-events:none;font-weight:800;font-size:13px;text-shadow:0 1px 8px rgba(0,0,0,.7)}.g3-hud2 span{padding:3px 10px;border-radius:999px;background:rgba(0,0,0,.35)}" +
    ".g3-bar{position:absolute;left:12px;right:12px;bottom:8px;height:8px;border-radius:6px;background:rgba(255,255,255,.14);z-index:3;overflow:hidden;pointer-events:none}.g3-bar b{display:block;height:100%;width:0;border-radius:6px;background:linear-gradient(90deg,#2de2c8,#ffc857)}" +
    ".g3-ret{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid #7fffe6;border-radius:50%;z-index:3;pointer-events:none;box-shadow:0 0 12px #2de2c8;display:none}.g3-ret:before,.g3-ret:after{content:'';position:absolute;background:#7fffe6}.g3-ret:before{left:50%;top:-7px;width:2px;height:48px;margin-left:-1px;opacity:.55}.g3-ret:after{top:50%;left:-7px;height:2px;width:48px;margin-top:-1px;opacity:.55}" +
    ".g3-vig{position:absolute;inset:0;z-index:1;pointer-events:none;background:radial-gradient(ellipse at 50% 46%,transparent 56%,rgba(0,0,8,.46))}" +
    ".g3-flash{position:absolute;inset:0;z-index:2;pointer-events:none;opacity:0;background:radial-gradient(transparent 40%,rgba(255,60,60,.65))}.g3-mini{position:absolute;right:8px;top:8px;z-index:3;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.45);pointer-events:none}";
  document.head.appendChild(s);
}
function run3d(stage, api, def, make) {
  injectCss();
  const S = V.shell(stage, api, def);
  const cv = V.el("canvas", "svg-cv"); S.body.appendChild(cv); S.body.appendChild(V.el("div", "g3-vig"));
  const G = { R: null, S, W: 1, H: 1, t: 0, ts: 1, keys: {}, body: S.body, cv, quality: 1, prMax: 1 };
  let hooks = {}, raf = 0, alive = true, broken = false, last = 0, dirty = true, ro = null, ema = 0.016, slow = 0, fast = 0, qT = 0, fc = 0, shakeV = 0;
  const showMsg = (ic, ttl) => { S.state = "over"; const ov = S.root.querySelector(".svg-ov"); if (ov) { ov.className = "svg-ov show"; ov.innerHTML = '<div class="svg-card"><div class="svg-ic">' + ic + "</div><h3>" + ttl + '</h3><button type="button" class="svg-btn alt" data-a="exit">' + V.t("بازگشت به بازی‌ها", "Back to games") + "</button></div>"; } };
  const fail = (e) => { if (broken || !alive) return; broken = true; try { console.warn("game3d error (" + def.id + "):", e && e.message || e); } catch {} showMsg("🛠️", V.t("یه مشکل کوچیک پیش اومد", "Something went wrong")); };
  let R = null;
  try { R = makeRenderer(cv); } catch (e) { console.warn("renderer:", e && e.message || e); R = null; }
  if (!R) { showMsg("🕹️", V.t("این بازی سه‌بعدیه و گوشی/مرورگرت WebGL رو پشتیبانی نمی‌کنه", "This is a 3D game and your browser doesn't support WebGL")); return { destroy() { alive = false; S.dead = true; } }; }
  G.R = R; R.onLost = () => fail("webgl context lost");
  G.prMax = Math.min(window.devicePixelRatio || 1, 1.75);
  const markDirty = () => { dirty = true; };
  try { if (typeof ResizeObserver === "function") { ro = new ResizeObserver(markDirty); ro.observe(S.body); } } catch {}
  window.addEventListener("resize", markDirty); window.addEventListener("orientationchange", markDirty);
  function fit(force) {
    if (!dirty && !force) return G.W > 2;
    const r = S.body.getBoundingClientRect(), w = Math.floor(r.width), h = Math.floor(r.height);
    if (w < 8 || h < 8) return false;
    dirty = false;
    const pr = Math.max(0.5, G.prMax * G.quality);
    if (w === G.W && h === G.H && Math.abs(pr - R.pr) < 0.01) return true;
    G.W = w; G.H = h; R.resize(w, h, pr);
    if (hooks.resize) { try { hooks.resize(w, h); } catch (e) { console.warn(def.id, e); } }
    return true;
  }
  G.pop = (txt, color) => { try { S.body.querySelectorAll(".g3-pop").forEach((n) => n.remove()); const d = V.el("div", "g3-pop", txt); if (color) d.style.color = color; S.body.appendChild(d); setTimeout(() => { try { d.remove(); } catch {} }, 950); } catch {} };
  G.shake = (v) => { shakeV = Math.max(shakeV, v); };
  G.flash = (() => { let d = null, to = 0; return (a) => { try { if (!d) { d = V.el("div", "g3-flash"); S.body.appendChild(d); } d.style.transition = "none"; d.style.opacity = String(a == null ? 0.8 : a); void d.offsetWidth; d.style.transition = "opacity .55s"; d.style.opacity = "0"; } catch {} }; })();
  fit(true);
  try { hooks = make(G) || {}; } catch (e) { fail(e); hooks = {}; }
  G.hooks = hooks; try { if (window.__G3_DEBUG) window.__g3 = G; } catch {}
  S.onStart = () => { try { G.t = 0; G.ts = 1; R.pclear(); R.cam.shake = 0; shakeV = 0; if (hooks.reset) hooks.reset(); } catch (e) { fail(e); } };
  function frame(ts) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden || broken || R.lost) { last = ts; return; }
    if (!(++fc % 20)) dirty = true;
    if (!fit()) return;
    let dt = last ? (ts - last) / 1000 : 0.016; last = ts; if (!(dt > 0)) dt = 0.016; if (dt > 0.1) dt = 0.1;
    /* کیفیت تطبیقی: اگر کُند شد، وضوح پایین می‌آید؛ اگر روان بود کم‌کم برمی‌گردد */
    if (S.state === "playing") {
      ema += (dt - ema) * 0.08; qT += dt;
      if (ema > 0.029) { if (++slow > 20 && qT > 1) { G.quality = Math.max(0.55, G.quality - 0.12); slow = 0; qT = 0; dirty = true; } fast = 0; }
      else if (ema < 0.019) { slow = 0; if (++fast > 240 && qT > 3 && G.quality < 1) { G.quality = Math.min(1, G.quality + 0.07); fast = 0; qT = 0; dirty = true; } }
      else { slow = Math.max(0, slow - 1); fast = 0; }
    }
    G.t += dt;
    try {
      const sdt = Math.min(dt, 0.05) * G.ts;
      if (S.state === "playing") { if (hooks.update) hooks.update(sdt, dt); } else if (hooks.idle) hooks.idle(dt);
      R.pstep(sdt, hooks.pscroll ? hooks.pscroll() : 0);
      shakeV = Math.max(0, shakeV - dt * 2.4); R.cam.shake = shakeV;
      if (hooks.draw && R.begin()) { hooks.draw(R, G); R.pdraw(); }
    } catch (e) { fail(e); }
  }
  raf = requestAnimationFrame(frame);
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const ptr = (name) => (e) => { if (S.state !== "playing" || !hooks[name] || broken) return; try { const p = pos(e); hooks[name](p[0], p[1], e); } catch (er) { fail(er); } };
  const onDown = (e) => { try { cv.setPointerCapture(e.pointerId); } catch {} ptr("down")(e); };
  const onMove = ptr("move"), onUp = (e) => { ptr("up")(e); };
  cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp);
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  const onKey = (e) => { G.keys[e.code] = true; if (S.state !== "playing" || !hooks.key || broken) return; try { if (hooks.key(e) === true) e.preventDefault(); } catch (er) { fail(er); } };
  const onKeyUp = (e) => { G.keys[e.code] = false; };
  const onBlur = () => { G.keys = {}; };
  window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKeyUp); window.addEventListener("blur", onBlur);
  return {
    destroy() {
      alive = false; S.dead = true;
      try { cancelAnimationFrame(raf); } catch {}
      try { if (ro) ro.disconnect(); } catch {}
      window.removeEventListener("resize", markDirty); window.removeEventListener("orientationchange", markDirty);
      window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp); window.removeEventListener("blur", onBlur);
      try { if (hooks.destroy) hooks.destroy(); } catch {}
      try { R.onLost = null; R.destroy(); } catch {}
    }
  };
}
function def3d(def, make) {
  let inst = null;
  return Object.assign({ order: 10 }, def, {
    mount(stage, api) { inst = run3d(stage, api, def, make); },
    unmount() { if (inst) { try { inst.destroy(); } catch {} inst = null; } }
  });
}
/* ===================== ۱) دونده‌ی نئونی ۳بعدی (رایگان) ===================== */
V.reg(def3d({ id: "runner3d", tier: "free", emoji: "🏃", title: "دونده‌ی نئونی ۳بعدی", titleEn: "Neon Runner 3D", desc: "بدو، بپر، سُر بخور!", descEn: "Run, jump, slide!",
  how: "برای عوض‌کردن خط، انگشتت رو به چپ/راست بکش. بالا = پرش، پایین = سُر خوردن. از مانع‌ها فرار کن و سکه‌ها رو جمع کن!", howEn: "Swipe left/right to change lane, up to jump, down to slide. Dodge obstacles and collect coins!" }, (G) => {
  const R = G.R, E = R.env, LX = [-2.4, 0, 2.4];
  let lane, px, py, vy, slide, speed, dist, coins, objs, blds, acc, bAcc, dead, deadT, sx, sy, st, bob, ring, nextTier;
  const COL = { road: "#141a33", obs: "#ff5a6b", beam: "#ffb02e", wall: "#7a3cff", train: "#2f6bff" };
  const hs = hex3("#ff5a6b"), ems = hex3("#ff2a45"), emb = hex3("#ffb02e"), emw = hex3("#6a2cff"), emt = hex3("#1b50ff"), emc = hex3("#ffb300"), emd = hex3("#2de2c8");
  function spawnBuild(z) { const side = Math.random() < 0.5 ? -1 : 1; blds.push({ x: side * rnd(8, 15), z, w: rnd(4, 8), h: rnd(8, 34), d: rnd(6, 11), hue: pick3(), win: rnd(0.2, 0.9) }); }
  const pick3 = () => [hex3("#00e5ff"), hex3("#ff2fa8"), hex3("#ffd22e"), hex3("#7a5cff")][ri(0, 3)];
  function spawnRow(z) {
    const k = Math.random(), hard = clamp(dist / 900, 0, 1);
    const free = ri(0, 2);
    if (k < 0.2 + 0.1 * (1 - hard)) { /* خط سکه‌ی آزاد */
      for (let i = 0; i < 6; i++) objs.push({ k: "coin", x: LX[free], y: 1.0, z: z - i * 2.2, w: 0.7, h: 0.7, d: 0.7 });
    } else if (k < 0.42) { /* مانعِ پرشی روی همه‌ی خط‌ها + سکه‌ی هوایی */
      for (let l = 0; l < 3; l++) objs.push({ k: "low", x: LX[l], y: 0, z, w: 2.0, h: 0.9, d: 0.7 });
      for (let i = -2; i <= 2; i++) objs.push({ k: "coin", x: LX[1], y: 1.5 + 1.2 * (1 - Math.abs(i) / 2), z: z - i * 1.4, w: 0.7, h: 0.7, d: 0.7 });
    } else if (k < 0.58) { /* تیرِ بالایی روی همه‌ی خط‌ها: سُر بخور */
      for (let l = 0; l < 3; l++) objs.push({ k: "beam", x: LX[l], y: 1.25, z, w: 2.2, h: 0.7, d: 0.7 });
      for (let i = 0; i < 3; i++) objs.push({ k: "coin", x: LX[1], y: 0.8, z: z - 2 - i * 1.8, w: 0.7, h: 0.7, d: 0.7 });
    } else if (k < 0.8) { /* دیوار/قطار در یک یا دو خط */
      const two = Math.random() < 0.35 + 0.35 * hard;
      for (let l = 0; l < 3; l++) { if (l === free) continue; if (!two && l !== (free + 1) % 3) continue; const train = Math.random() < 0.45; objs.push(train ? { k: "train", x: LX[l], y: 0, z: z - 3, w: 2.1, h: 2.7, d: 9 } : { k: "wall", x: LX[l], y: 0, z, w: 2.1, h: 3.2, d: 1.0 }); }
      for (let i = 0; i < 4; i++) objs.push({ k: "coin", x: LX[free], y: 1.0, z: z - i * 2.2, w: 0.7, h: 0.7, d: 0.7 });
    } else { /* ترکیبی: مانعِ کوتاه در دو خط، تیر در خطِ آخر */
      for (let l = 0; l < 3; l++) { if (l === free) objs.push({ k: "beam", x: LX[l], y: 1.25, z, w: 2.2, h: 0.7, d: 0.7 }); else objs.push({ k: "low", x: LX[l], y: 0, z, w: 2.0, h: 0.9, d: 0.7 }); }
    }
  }
  function die() { dead = true; deadT = 0; G.ts = 0.3; G.shake(0.9); G.flash(0.85); R.burst(px, py + 0.7, 0, 46, 9, 1.0, 0.55, hex3("#ffc857"), 8); R.burst(px, py + 0.7, 0, 30, 6, 0.9, 0.5, hex3("#2de2c8"), 6); vib(60); }
  function go(d) { if (dead) return; lane = clamp(lane + d, 0, 2); }
  function jump() { if (dead) return; if (py <= 0.01) { vy = 10; slide = 0; } }
  function sld() { if (dead) return; if (py > 0.05) vy = -16; slide = 0.75; }
  function init() {
    lane = 1; px = 0; py = 0; vy = 0; slide = 0; speed = 14; dist = 0; coins = 0; objs = []; blds = []; acc = 0; bAcc = 0; dead = false; deadT = 0; st = null; bob = 0; ring = 0;
    for (let z = -120; z < 8; z += 9) spawnBuild(z);
  }
  init();
  return {
    pscroll: () => (dead ? 0 : speed),
    reset() { init(); G.S.setMid("🪙 0"); G.S.setScore(0); },
    idle(dt) { ring += dt; },
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 0.55) { G.ts = 1; G.S.over(G.S.score, t("مسافت: ", "Distance: ") + toFa(Math.floor(dist)) + t(" متر", " m")); } }
      if (!dead) { speed = Math.min(36, 14 + dist * 0.011); dist += speed * dt; }
      const mv = dead ? 0 : speed * dt;
      px = damp(px, LX[lane], 16, dt);
      vy -= 30 * dt; py += vy * dt; if (py <= 0) { py = 0; vy = 0; }
      if (slide > 0) slide -= dt; bob += dt * speed * 0.55; ring += dt * 6;
      if (!dead) {
        acc += mv; const gap = Math.max(17, 31 - speed * 0.5);
        if (acc >= gap) { acc -= gap; spawnRow(-115); }
        bAcc += mv; if (bAcc >= 10) { bAcc -= 10; spawnBuild(-125); }
      }
      const top = py + (slide > 0 ? 0.85 : 1.6);
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]; o.z += mv;
        if (o.z > 9) { objs.splice(i, 1); continue; }
        if (dead) continue;
        const half = o.d / 2;
        if (o.z - half < 0.55 && o.z + half > -0.55 && Math.abs(o.x - px) < o.w / 2 + 0.32) {
          if (o.k === "coin") { if (Math.abs(o.y - (py + 0.8)) < 1.1) { coins++; objs.splice(i, 1); G.S.setMid("🪙 " + toFa(coins)); R.burst(o.x, o.y, o.z, 8, 4, 0.5, 0.35, hex3("#ffd23e"), 0); vib(5); } continue; }
          const y0 = o.y, y1 = o.y + o.h;
          if (py < y1 - 0.12 && top > y0 + 0.05) { die(); }
        }
      }
      for (let i = blds.length - 1; i >= 0; i--) { blds[i].z += mv; if (blds[i].z > 20) blds.splice(i, 1); }
      if (!dead) G.S.setScore(Math.floor(dist) + coins * 10);
      if (!dead && Math.random() < 0.5) R.emit(px + rnd(-0.2, 0.2), py + 0.15, 0.4, rnd(-0.5, 0.5), rnd(0.3, 1.2), 3, 0.4, 0.22, 0.2, 0.9, 0.85, 0, 1);
    },
    draw(R, G) {
      E.top = hex3("#0a0630"); E.mid = hex3("#5a1f8c"); E.bot = hex3("#ff6a7d"); E.fog = hex3("#b04a7e"); E.fogD = 0.0125; E.curve = 0.0026; E.bend = 0;
      E.sun = [-0.3, 0.7, 0.5]; E.sunCol = hex3("#ffe0c0"); E.ambT = hex3("#8d7bd0"); E.ambB = hex3("#2a1a45");
      E.sunDisc = { dir: [0, 0.09, -1], col: hex3("#ffb37a"), size: 0.7 };
      const cam = R.cam, fovT = 1.0 + (speed ? (speed - 14) / 22 * 0.2 : 0);
      cam.fov = damp(cam.fov, fovT, 3, 0.016); cam.x = px * 0.6; cam.y = 4.3; cam.z = 8.8; cam.tx = px * 0.35; cam.ty = 1.3; cam.tz = -12;
      /* زمین تاریکِ اطراف با شبکه‌ی نئونی که با سرعت می‌لغزد */
      R.draw("plane", 0, -0.62, -90 + (dist % 4), 260, 1, 300, 0, 0, 0, "#120a26", { pat: 4, patCol: "#6a1f8f", spec: 0 });
      /* جاده */
      bx(R, 0, -0.5, -70, 8.6, 0.5, 190, COL.road, { spec: 0.35 });
      bx(R, -4.55, -0.5, -70, 0.35, 0.75, 190, "#20284f", { emis: emd });
      bx(R, 4.55, -0.5, -70, 0.35, 0.75, 190, "#20284f", { emis: emd });
      const off = (dist % 6);
      for (let k = 0; k < 20; k++) { const z = -k * 6 + off; bx(R, -1.2, 0.0, z, 0.12, 0.02, 2.6, "#cfe", { emis: hex3("#9fe8ff"), unlit: true }); bx(R, 1.2, 0.0, z, 0.12, 0.02, 2.6, "#cfe", { emis: hex3("#9fe8ff"), unlit: true }); }
      /* ساختمان‌ها */
      for (let i = 0; i < blds.length; i++) { const b = blds[i]; bx(R, b.x, 0, b.z, b.w, b.h, b.d, "#1a1f45", { spec: 0.1 }); const sgn = b.x < 0 ? 1 : -1; bx(R, b.x + sgn * (b.w / 2 + 0.02), b.h * 0.15, b.z, 0.06, b.h * b.win, b.d * 0.7, "#fff", { emis: b.hue, unlit: true }); }
      /* موانع و سکه‌ها */
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.k === "coin") { R.draw("cyl", o.x, o.y, o.z, 0.62, 0.1, 0.62, 0, 1.5708, G.t * 4, "#ffc400", { emis: emc, spec: 0.9 }); continue; }
        if (o.k === "low") { bx(R, o.x, 0, o.z, o.w, o.h, o.d, COL.obs, { emis: ems, spec: 0.3 }); bx(R, o.x, o.h * 0.55, o.z - o.d / 2 - 0.01, o.w * 0.92, 0.1, 0.02, "#fff", { emis: hex3("#fff"), unlit: true }); }
        else if (o.k === "beam") { bx(R, o.x, o.y, o.z, o.w, o.h, o.d, COL.beam, { emis: emb }); bx(R, o.x - o.w / 2 + 0.1, 0, o.z, 0.14, o.y, 0.14, "#555a78", {}); bx(R, o.x + o.w / 2 - 0.1, 0, o.z, 0.14, o.y, 0.14, "#555a78", {}); }
        else if (o.k === "wall") bx(R, o.x, 0, o.z, o.w, o.h, o.d, COL.wall, { emis: emw, spec: 0.5 });
        else bx(R, o.x, 0, o.z, o.w, o.h, o.d, COL.train, { emis: emt, spec: 0.6 });
      }
      /* سووی */
      const sq = slide > 0 ? 0.55 : 1, st2 = py > 0.05 ? 1.12 : 1, bobY = py > 0 ? 0 : Math.abs(Math.sin(bob)) * 0.1;
      const cy = py + 0.42 * sq + bobY;
      R.draw("sphere", px, cy, 0, 0.8 * (2 - sq) * 0.9, 0.8 * sq * st2, 0.8 * (2 - sq) * 0.9, 0, 0, 0, "#2de2c8", { spec: 0.9, emis: hex3("#04362f") });
      R.draw("fat", px, cy, 0, 1.05, 1.05, 1.05, 0.5, 1.45, ring, "#ffc857", { spec: 0.9, emis: hex3("#4a3000") });
      R.draw("lsphere", px - 0.17, cy + 0.08 * sq, -0.4, 0.22, 0.26 * sq, 0.18, 0, 0, 0, "#fff", { unlit: true }); R.draw("lsphere", px + 0.17, cy + 0.08 * sq, -0.4, 0.22, 0.26 * sq, 0.18, 0, 0, 0, "#fff", { unlit: true });
      R.draw("lsphere", px - 0.17, cy + 0.07 * sq, -0.5, 0.11, 0.14 * sq, 0.08, 0, 0, 0, "#062", { unlit: true }); R.draw("lsphere", px + 0.17, cy + 0.07 * sq, -0.5, 0.11, 0.14 * sq, 0.08, 0, 0, 0, "#062", { unlit: true });
      R.shadow(px, 0, 0, 0.55 * (1 - Math.min(py, 2) * 0.12), 0.55 * (1 - Math.min(py, 2) * 0.12), 0.45);
    },
    down(x, y) { sx = x; sy = y; st = performance.now(); },
    move(x, y) {
      if (sx == null) return; const dx = x - sx, dy = y - sy;
      if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) { go(dx > 0 ? 1 : -1); sx = x; sy = y; st = null; }
      else if (dy < -24 && Math.abs(dy) > Math.abs(dx)) { jump(); sx = x; sy = y; st = null; }
      else if (dy > 24 && Math.abs(dy) > Math.abs(dx)) { sld(); sx = x; sy = y; st = null; }
    },
    up() { if (st != null) jump(); sx = sy = null; st = null; },
    key(e) {
      const k = e.code;
      if (k === "ArrowLeft" || k === "KeyA") { go(-1); return true; } if (k === "ArrowRight" || k === "KeyD") { go(1); return true; }
      if (k === "ArrowUp" || k === "KeyW" || k === "Space") { jump(); return true; } if (k === "ArrowDown" || k === "KeyS") { sld(); return true; }
    }
  };
}));
/* ===================== ۲) برج سه‌بعدی (رایگان) ===================== */
V.reg(def3d({ id: "stack3d", tier: "free", emoji: "🏗️", title: "برج سه‌بعدی", titleEn: "Sky Tower 3D", desc: "بلوک‌ها رو دقیق روی هم بذار، تا آسمون!", descEn: "Stack blocks perfectly — reach the sky!",
  how: "بلوک متحرک رو با یک ضربه روی برج رها کن. هرچی دقیق‌تر بیفته، برجت پهن‌تر می‌مونه. ضربه‌ی کاملِ پشت‌سرهم، بلوک رو بزرگ‌تر می‌کنه!", howEn: "Tap to drop the moving block onto the tower. The more precise, the wider your tower stays. Chain perfect drops to grow the block!" }, (G) => {
  const R = G.R, E = R.env, BH = 0.7;
  let stack, cur, dir, axis, speed, pieces, level, combo, camY, dead, deadT, hueBase, shown;
  const colOf = (i) => hsl3(hueBase + i * 9, 0.62, 0.58);
  function init() {
    hueBase = ri(0, 330); level = 0; combo = 0; dead = false; deadT = 0; pieces = []; camY = 3; speed = 4.2; axis = 0; dir = 1;
    stack = [{ x: 0, z: 0, w: 4, d: 4, y: 0, c: colOf(0) }];
    next();
  }
  function next() {
    const top = stack[stack.length - 1]; level = stack.length;
    axis = level % 2; speed = Math.min(11, 4.4 + level * 0.14);
    cur = { x: top.x, z: top.z, w: top.w, d: top.d, y: level * BH, c: colOf(level), t: 0 };
    if (axis === 0) cur.x = -6.5 * dir; else cur.z = -6.5 * dir;
    cur.pos = -6.5 * dir; cur.dirv = dir;
  }
  function drop() {
    if (dead) return;
    const top = stack[stack.length - 1];
    let size, off;
    if (axis === 0) { off = cur.x - top.x; size = top.w; } else { off = cur.z - top.z; size = top.d; }
    const ad = Math.abs(off);
    if (ad >= size) { /* خطا */ pieces.push({ x: cur.x, y: cur.y, z: cur.z, w: cur.w, d: cur.d, vx: 0, vy: 0, vz: 0, ax: 0, az: 0, avx: 0.8, avz: 0.6, c: cur.c, life: 3 }); cur = null; dead = true; deadT = 0; G.shake(0.5); G.ts = 0.6; vib(40); return; }
    let perfect = ad < 0.16;
    const nb = { x: cur.x, z: cur.z, w: cur.w, d: cur.d, y: cur.y, c: cur.c };
    if (perfect) { combo++; nb.x = top.x; nb.z = top.z; if (combo >= 3) { if (axis === 0) nb.w = Math.min(4.2, nb.w + 0.25); else nb.d = Math.min(4.2, nb.d + 0.25); } G.pop(combo >= 3 ? t("عالی! بزرگ‌تر شد ✨", "Perfect! Grown ✨") : t("دقیق!", "Perfect!"), "#ffe38a"); R.burst(nb.x, nb.y + BH, nb.z, 18, 4, 0.7, 0.4, hex3("#ffe38a"), 0); vib(8); }
    else {
      combo = 0;
      if (axis === 0) {
        const l = Math.max(cur.x - cur.w / 2, top.x - top.w / 2), r = Math.min(cur.x + cur.w / 2, top.x + top.w / 2);
        nb.w = r - l; nb.x = (l + r) / 2; nb.z = top.z; nb.d = top.d;
        const cutW = cur.w - nb.w, cutX = off > 0 ? r + cutW / 2 : l - cutW / 2;
        pieces.push({ x: cutX, y: cur.y, z: cur.z, w: cutW, d: cur.d, vx: off > 0 ? 1.8 : -1.8, vy: 0, vz: 0, ax: 0, az: 0, avx: 0, avz: off > 0 ? -2.2 : 2.2, c: cur.c, life: 2.5 });
      } else {
        const l = Math.max(cur.z - cur.d / 2, top.z - top.d / 2), r = Math.min(cur.z + cur.d / 2, top.z + top.d / 2);
        nb.d = r - l; nb.z = (l + r) / 2; nb.x = top.x; nb.w = top.w;
        const cutD = cur.d - nb.d, cutZ = off > 0 ? r + cutD / 2 : l - cutD / 2;
        pieces.push({ x: cur.x, y: cur.y, z: cutZ, w: cur.w, d: cutD, vx: 0, vy: 0, vz: off > 0 ? 1.8 : -1.8, ax: 0, az: 0, avx: off > 0 ? 2.2 : -2.2, avz: 0, c: cur.c, life: 2.5 });
      }
    }
    stack.push(nb); dir = -dir; G.S.setScore(stack.length - 1 + combo * 0); G.S.setMid(combo >= 2 ? "🔥 ×" + toFa(combo) : "");
    next();
  }
  function endIt() { G.ts = 1; G.S.over(stack.length - 1, t("طبقه: ", "Floors: ") + toFa(stack.length - 1)); }
  init();
  if (window.__G3_DEBUG) G.dbg = { cur: () => cur, top: () => stack[stack.length - 1], axis: () => axis, drop, n: () => stack.length };
  return {
    reset() { init(); G.S.setScore(0); G.S.setMid(""); },
    idle(dt) { if (cur) { cur.t += dt; } },
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 1.2) endIt(); }
      if (cur) { const lim = 6.5; if (axis === 0) { cur.x += dir === 0 ? 0 : cur.dirv * speed * dt; if (cur.x > lim) { cur.x = lim; cur.dirv = -1; } if (cur.x < -lim) { cur.x = -lim; cur.dirv = 1; } } else { cur.z += cur.dirv * speed * dt; if (cur.z > lim) { cur.z = lim; cur.dirv = -1; } if (cur.z < -lim) { cur.z = -lim; cur.dirv = 1; } } }
      for (let i = pieces.length - 1; i >= 0; i--) { const p = pieces[i]; p.vy -= 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.ax += p.avx * dt; p.az += p.avz * dt; p.life -= dt; if (p.y < -25) pieces.splice(i, 1); }
    },
    draw(R, G) {
      const h = (stack.length) * BH, k = clamp(stack.length / 60, 0, 1);
      E.top = hsl3(hueBase + 220 - k * 60, 0.45, 0.1 + k * 0.08); E.mid = hsl3(hueBase + 240 - k * 40, 0.4, 0.26); E.bot = hsl3(hueBase + 20, 0.38, 0.5 - k * 0.1); E.fog = E.bot; E.fogD = 0.018; E.curve = 0; E.bend = 0;
      E.sun = [0.5, 0.9, 0.3]; E.sunCol = hex3("#fff1d6"); E.ambT = hex3("#a9b8e8"); E.ambB = hex3("#3a3550"); E.sunDisc = null;
      camY = damp(camY, h + 3.2, 3, 0.016);
      const ang = 0.78 + Math.sin(G.t * 0.25) * 0.08, rad = 15;
      R.cam.x = Math.sin(ang) * rad; R.cam.z = Math.cos(ang) * rad; R.cam.y = camY + 3.5 - (dead ? 0 : 0); R.cam.tx = 0; R.cam.ty = camY - 0.6; R.cam.tz = 0; R.cam.fov = 0.9 + (dead ? Math.min(0.5, deadT * 0.4) : 0);
      R.draw("plane", 0, -0.5 - 0.01, 0, 120, 1, 120, 0, 0, 0, "#0f1530", { pat: 3, patCol: "#2f4ea0", spec: 0.05 });
      for (let i = 0; i < stack.length; i++) { const b = stack[i]; if (b.y < camY - 22) continue; bx(R, b.x, b.y - BH, b.z, b.w, BH * 0.96, b.d, b.c, { spec: 0.5, emis: i === stack.length - 1 && combo ? hex3("#262010") : undefined }); }
      if (cur) { bx(R, cur.x, cur.y - BH, cur.z, cur.w, BH * 0.96, cur.d, cur.c, { spec: 0.6, emis: hex3("#161616") }); }
      for (let i = 0; i < pieces.length; i++) { const p = pieces[i]; R.draw("box", p.x, p.y - BH / 2, p.z, p.w, BH * 0.96, p.d, 0, p.ax, p.az, p.c, { spec: 0.3 }); }
      if (!dead) R.shadow(stack[stack.length - 1].x, -0.48, stack[stack.length - 1].z, stack[stack.length - 1].w * 0.65, stack[stack.length - 1].d * 0.65, 0.25);
    },
    pscroll: () => 0,
    down() { drop(); },
    key(e) { if (e.code === "Space" || e.code === "Enter" || e.code === "ArrowDown") { drop(); return true; } }
  };
}));
/* ===================== ۳) توپ غلتان آسمانی (رایگان) ===================== */
V.reg(def3d({ id: "roller3d", tier: "free", emoji: "🔮", title: "توپ غلتان آسمانی", titleEn: "Sky Roller 3D", desc: "روی مسیر معلق بغلت، از شکاف‌ها بپر!", descEn: "Roll along the floating track — jump the gaps!",
  how: "انگشتت رو چپ و راست بکش تا توپ هدایت بشه. برای پریدن از شکاف و مانع، روی صفحه ضربه بزن یا انگشتت رو بالا بکش. نیفتی!", howEn: "Drag left/right to steer. Tap or swipe up to jump over gaps and blocks. Don't fall!" }, (G) => {
  const R = G.R, E = R.env, TS = 2.4, COLS = 5;
  let rows, genI, pathC, bx0, by, bz, vy, vx, tx, speed, gems, dist, falling, fallT, over, sx0, sbx, st, deco, spin, lastDown;
  const row = (tiles, extra) => Object.assign({ tiles, obs: [], gem: -1, warn: false }, extra || {});
  const full = () => [true, true, true, true, true];
  function gen() {
    const hard = clamp(dist / 700, 0, 1);
    const kind = Math.random();
    if (genI < 7) { rows.push(row(full())); genI++; return; }
    if (kind < 0.3) { /* مسیر پهن با مانع */
      const n = ri(4, 7);
      for (let i = 0; i < n; i++) { const r = row(full()); if (i > 0 && i % 2 === 1 && Math.random() < 0.55 + 0.3 * hard) { const c = ri(0, 4); r.obs.push({ c, k: Math.random() < 0.5 ? "block" : "spike" }); if (Math.random() < 0.3 * hard) r.obs.push({ c: (c + ri(1, 3)) % 5, k: "block" }); } if (Math.random() < 0.35) r.gem = ri(0, 4); rows.push(r); genI++; }
    } else if (kind < 0.55) { /* باریک */
      const w = hard > 0.5 ? 2 : 3, n = ri(5, 9);
      for (let i = 0; i < n; i++) { pathC = clamp(pathC + ri(-1, 1) * (Math.random() < 0.45 ? 1 : 0), 0, COLS - w); const tl = [false, false, false, false, false]; for (let c = pathC; c < pathC + w; c++) tl[c] = true; const r = row(tl); if (Math.random() < 0.4) r.gem = pathC + ri(0, w - 1); rows.push(r); genI++; }
    } else if (kind < 0.8) { /* شکاف (نیاز به پرش) */
      const g = hard > 0.55 && Math.random() < 0.5 ? 2 : 1;
      const w = rows[rows.length - 1].tiles;
      rows.push(row(full(), { warn: true })); genI++;
      for (let i = 0; i < g; i++) { rows.push(row([false, false, false, false, false])); genI++; }
      rows.push(row(full())); genI++; rows.push(row(full())); genI++;
    } else { /* زیگ‌زاگ */
      const n = ri(3, 5);
      for (let i = 0; i < n; i++) { for (let k = 0; k < 2; k++) { const tl = [false, false, false, false, false]; const c0 = i % 2 ? 0 : 2; for (let c = c0; c < c0 + 3; c++) tl[c] = true; const r = row(tl); if (k === 1 && Math.random() < 0.5) r.gem = c0 + 1; rows.push(r); genI++; } }
    }
  }
  const zOf = (i) => -i * TS, xOf = (c) => (c - 2) * TS;
  function tileAt(x, z) { const i = Math.round(-z / TS), c = Math.round(x / TS) + 2; if (i < 0 || c < 0 || c > 4) return null; const r = rows[i]; if (!r || !r.tiles[c]) return null; if (Math.abs(x - xOf(c)) > TS / 2 + 0.05 || Math.abs(z - zOf(i)) > TS / 2 + 0.05) return null; return r; }
  function init() {
    rows = []; genI = 0; pathC = 1; dist = 0; gems = 0; bx0 = 0; by = 0.01; bz = 0; vy = 0; vx = 0; tx = 0; speed = 9; falling = false; fallT = 0; over = false; spin = 0; sx0 = null; st = 0; lastDown = 0;
    deco = []; for (let i = 0; i < 18; i++) deco.push({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(14, 40), y: rnd(-6, 8), z: -rnd(0, 160), s: rnd(2, 7), a: rnd(0, 6), k: ri(1, 3) });
    while (rows.length < 40) gen();
  }
  function jump() { if (over || falling) return; if (by <= 0.06) { vy = 9.2; } }
  init();
  return {
    pscroll: () => 0,
    reset() { init(); G.S.setScore(0); G.S.setMid("💎 0"); },
    idle(dt) { spin += dt; },
    update(dt, rdt) {
      spin += dt * speed * 0.7;
      if (G.keys.ArrowLeft || G.keys.KeyA) tx -= 9 * dt; if (G.keys.ArrowRight || G.keys.KeyD) tx += 9 * dt; tx = clamp(tx, -5.4, 5.4);
      speed = Math.min(21, 9 + dist * 0.0075);
      if (!falling) { bz -= speed * dt; dist = -bz; } else { fallT += rdt; bz -= speed * 0.6 * dt; }
      const ox = bx0; bx0 = damp(bx0, tx, 13, dt); vx = (bx0 - ox) / Math.max(dt, 0.001);
      vy -= 26 * dt; by += vy * dt;
      if (!falling) {
        const tile = tileAt(bx0, bz);
        if (by <= 0 && vy <= 0) { if (tile) { by = 0; vy = 0; } else if (by < -0.25) { falling = true; fallT = 0; G.shake(0.4); } }
        if (tile) { for (let k = 0; k < tile.obs.length; k++) { const o = tile.obs[k]; if (Math.abs(bx0 - xOf(o.c)) < 0.75 && Math.abs(bz - zOf(Math.round(-bz / TS))) < 0.7 && by < (o.k === "spike" ? 0.75 : 0.65)) { falling = true; fallT = 0; vy = 6; R.burst(bx0, by + 0.5, bz, 24, 6, 0.7, 0.4, hex3("#ff5a6b"), 6); G.shake(0.7); G.flash(0.7); vib(50); } } }
      }
      /* الماس‌ها */
      const gi = Math.round(-bz / TS); for (let i = gi - 1; i <= gi + 1; i++) { const r = rows[i]; if (r && r.gem >= 0 && Math.abs(bx0 - xOf(r.gem)) < 1.0 && Math.abs(bz - zOf(i)) < 1.0 && by < 1.8) { r.gem = -1; gems++; G.S.setMid("💎 " + toFa(gems)); R.burst(xOf(0) + (r.gx || 0), 1, zOf(i), 10, 4, 0.5, 0.3, hex3("#7ff4ff"), 0); vib(6); } }
      while (rows.length < gi + 40) gen();
      if (falling && by < -14 || falling && fallT > 1.4) { if (!over) { over = true; G.S.over(G.S.score, t("مسافت: ", "Distance: ") + toFa(Math.floor(dist)) + t(" متر", " m")); } }
      if (!over) G.S.setScore(Math.floor(dist * 0.6) + gems * 5);
      if (!falling && Math.random() < 0.6) R.emit(bx0 + rnd(-0.2, 0.2), by + 0.12, bz + 0.6, rnd(-0.3, 0.3), rnd(0.2, 0.8), 2, 0.35, 0.22, 0.4, 0.9, 1, 0, 1);
      if (falling) vy = Math.max(vy, -30);
    },
    draw(R, G) {
      E.top = hex3("#090622"); E.mid = hex3("#5b2a96"); E.bot = hex3("#ff8a66"); E.fog = hex3("#8a4a9a"); E.fogD = 0.0125; E.curve = 0; E.bend = 0;
      E.sun = [-0.4, 0.8, 0.3]; E.sunCol = hex3("#ffe6cf"); E.ambT = hex3("#9a86d8"); E.ambB = hex3("#33204f");
      E.sunDisc = { dir: [0.1, 0.1, -1], col: hex3("#ffb98a"), size: 0.9 };
      const cam = R.cam; cam.fov = 1.0 + (speed - 9) / 12 * 0.14; cam.x = bx0 * 0.55; cam.y = (falling ? Math.max(by, -1) : 0) * 0.4 + 4.6; cam.z = bz + 8.6; cam.tx = bx0 * 0.3; cam.ty = 0.2; cam.tz = bz - 9;
      const gi = Math.round(-bz / TS);
      for (let i = deco.length - 1; i >= 0; i--) { const d = deco[i]; R.draw("rock" + d.k, d.x, d.y, bz - 120 + ((d.z - bz) % 160) * 1, d.s, d.s * 0.8, d.s, d.a + G.t * 0.1, 0.3, 0, "#5a4a78", { spec: 0.1 }); }
      for (let i = Math.max(0, gi - 4); i < gi + 36 && i < rows.length; i++) {
        const r = rows[i]; if (!r) continue; const z = zOf(i);
        for (let c = 0; c < COLS; c++) {
          if (!r.tiles[c]) continue; let c2 = c; while (c2 + 1 < COLS && r.tiles[c2 + 1]) c2++;
          const w = (c2 - c + 1) * TS, x = (xOf(c) + xOf(c2)) / 2, a = i % 2 === 0;
          R.draw("box", x, -0.3, z, w * 0.985, 0.6, TS * 0.96, 0, 0, 0, r.warn ? (a ? "#ff9a4a" : "#ff7a3a") : (a ? "#5a6cff" : "#4a58e0"), { spec: 0.35, emis: r.warn ? hex3("#4a2000") : hex3("#0a1030"), pat: 0 });
          c = c2;
        }
        for (let k = 0; k < r.obs.length; k++) { const o = r.obs[k], x = xOf(o.c); if (o.k === "block") bx(R, x, 0, z, 1.3, 0.8, 1.3, "#ff4f6a", { emis: hex3("#6a0a20"), spec: 0.4 }); else R.draw("cone", x, 0.6, z, 1.2, 1.2, 1.2, 0, 0, 0, "#ff3a52", { emis: hex3("#7a0a20"), spec: 0.6 }); }
        if (r.gem >= 0) R.draw("box", xOf(r.gem), 1.1 + Math.sin(G.t * 3 + i) * 0.15, z, 0.55, 0.55, 0.55, G.t * 2 + i, 0.7, 0.6, "#7ff4ff", { emis: hex3("#1a8a9a"), spec: 0.9 });
      }
      const sq = 1;
      R.draw("sphere", bx0, by + 0.5, bz, 1, 1, 1, 0, spin, 0, "#2de2c8", { spec: 1.0, emis: hex3("#06382f") });
      R.draw("fat", bx0, by + 0.5, bz, 1.02, 1.02, 1.02, spin * 0.5, 0, spin * 0.3, "#ffc857", { spec: 0.9, emis: hex3("#4a3000") });
      if (!falling || by > -0.2) R.shadow(bx0, 0, bz, 0.5 * (1 - Math.min(by, 2) * 0.12), 0.5 * (1 - Math.min(by, 2) * 0.12), tileAt(bx0, bz) ? 0.4 : 0);
    },
    down(x, y) { sx0 = x; sbx = tx; st = performance.now(); lastDown = y; },
    move(x, y) { if (sx0 == null) return; tx = clamp(sbx + (x - sx0) / G.W * 12, -5.4, 5.4); if (lastDown - y > 38) { jump(); lastDown = y; } },
    up(x) { if (sx0 != null && Math.abs(x - sx0) < 14 && performance.now() - st < 280) jump(); sx0 = null; },
    key(e) { if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { jump(); return true; } if (e.code === "ArrowLeft" || e.code === "ArrowRight" || e.code === "KeyA" || e.code === "KeyD") return true; }
  };
}));
/* ===================== ۴) پرواز در حلقه‌ها (Start) ===================== */
V.reg(def3d({ id: "ring3d", tier: "start", emoji: "🛩️", title: "پرواز در حلقه‌ها", titleEn: "Ring Flyer 3D", desc: "از وسط حلقه‌های نورانی رد شو!", descEn: "Fly through the glowing rings!",
  how: "انگشتت رو بکش تا هواپیما بالا/پایین/چپ/راست بره. از وسط حلقه‌ها رد شو تا امتیاز بگیری؛ پشت‌سرهم رد شدن امتیاز رو چند برابر می‌کنه. به صخره‌ها نخور! ۳ جون داری.", howEn: "Drag to steer the plane. Fly through the rings for points — chain them for a multiplier. Avoid the rocks! You have 3 lives." }, (G) => {
  const R = G.R, E = R.env;
  let px, py, vx, vy, tx, ty, speed, rings, rocks, orbs, hills, clouds, lives, combo, passed, dist, acc, lastRing, inv, boost, dead, deadT, sx, sy, bx, by, roll, strk;
  const lim = { x: 9.5, y0: 1.6, y1: 11 };
  function spawnRing() { const prev = lastRing || { x: 0, y: 6 }; const x = clamp(prev.x + rnd(-8, 8), -8, 8), y = clamp(prev.y + rnd(-4.5, 4.5), 2.6, 10); lastRing = { x, y }; rings.push({ x, y, z: -190, r: Math.max(1.9, 2.8 - passed * 0.018), done: false, hue: (passed * 22) % 360 }); if (Math.random() < 0.55) { const ox = x + (Math.random() < 0.5 ? -1 : 1) * rnd(4.5, 8), oy = clamp(y + rnd(-3, 3), 2, 10.5); rocks.push({ x: ox, y: oy, z: -190 + rnd(10, 22), r: rnd(1.1, 2.0), a: rnd(0, 6), k: ri(1, 3) }); } if (Math.random() < 0.5) orbs.push({ x: clamp(x + rnd(-3, 3), -8.5, 8.5), y: clamp(y + rnd(-2.5, 2.5), 2, 10.5), z: -190 + 14, got: false }); }
  function init() { px = 0; py = 6; vx = 0; vy = 0; tx = 0; ty = 6; speed = 26; rings = []; rocks = []; orbs = []; lives = 3; combo = 0; passed = 0; dist = 0; acc = 0; lastRing = null; inv = 0; boost = 0; dead = false; deadT = 0; sx = null; roll = 0; strk = 0;
    hills = []; for (let i = 0; i < 16; i++) hills.push({ x: (i % 2 ? 1 : -1) * rnd(22, 70), z: -rnd(0, 200), s: rnd(10, 30), h: rnd(8, 26) });
    clouds = []; for (let i = 0; i < 10; i++) clouds.push({ x: rnd(-70, 70), y: rnd(17, 32), z: -rnd(0, 200), s: rnd(3, 7) });
    for (let i = 0; i < 4; i++) { spawnRing(); rings[rings.length - 1].z = -60 - i * 38; } }
  function hurt() { if (inv > 0 || dead) return; lives--; combo = 0; inv = 1.4; G.S.setLives(lives); G.shake(0.8); G.flash(0.8); R.burst(px, py, -1, 30, 8, 0.8, 0.5, hex3("#ff8a4a"), 4); vib(50); if (lives <= 0) { dead = true; deadT = 0; G.ts = 0.35; R.burst(px, py, 0, 60, 12, 1.1, 0.7, hex3("#ffd23e"), 5); } }
  init();
  return {
    pscroll: () => (dead ? 0 : speed + boost * 10),
    reset() { init(); G.S.setScore(0); G.S.setLives(3); },
    idle(dt) { roll += dt; },
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 0.7) { G.ts = 1; G.S.over(G.S.score, t("حلقه‌ها: ", "Rings: ") + toFa(passed)); } }
      speed = Math.min(46, 26 + dist * 0.0032); boost = Math.max(0, boost - dt); const sp = speed + boost * 10, mv = dead ? 0 : sp * dt; dist += mv; inv = Math.max(0, inv - dt);
      if (G.keys.ArrowLeft || G.keys.KeyA) tx -= 14 * dt; if (G.keys.ArrowRight || G.keys.KeyD) tx += 14 * dt; if (G.keys.ArrowUp || G.keys.KeyW) ty += 9 * dt; if (G.keys.ArrowDown || G.keys.KeyS) ty -= 9 * dt;
      tx = clamp(tx, -lim.x, lim.x); ty = clamp(ty, lim.y0, lim.y1);
      const ox = px; px = damp(px, tx, 7, dt); py = damp(py, ty, 7, dt); vx = (px - ox) / Math.max(dt, 0.001); roll = damp(roll, clamp(-vx * 0.06, -0.9, 0.9), 8, dt);
      acc += mv; if (acc >= 36) { acc -= 36; spawnRing(); }
      for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i], pz = r.z; r.z += mv; if (!r.done && pz < 0 && r.z >= 0) { r.done = true; const d = Math.hypot(px - r.x, py - r.y); if (d < r.r * 1.05) { passed++; combo++; const pts = 10 * Math.min(combo, 10); G.S.setScore(G.S.score + pts); G.pop("+" + toFa(pts) + (combo > 1 ? " ×" + toFa(combo) : ""), combo > 4 ? "#ffd23e" : "#7fffe6"); R.burst(r.x, r.y, 0, 26, 7, 0.7, 0.45, hsl3(r.hue, 0.9, 0.6), 0); vib(10); if (combo % 5 === 0) boost = 1.4; } else { combo = 0; G.pop(t("از دست رفت!", "Missed!"), "#ff9a8a"); hurt(); } } if (r.z > 14) rings.splice(i, 1); }
      for (let i = rocks.length - 1; i >= 0; i--) { const r = rocks[i], pz = r.z; r.z += mv; r.a += dt * 0.5; if (pz < 0.6 && r.z > -0.6 && Math.hypot(px - r.x, py - r.y) < r.r + 0.85) { hurt(); r.z = 99; } if (r.z > 14) rocks.splice(i, 1); }
      for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.z += mv; if (!o.got && Math.abs(o.z) < 1.1 && Math.hypot(px - o.x, py - o.y) < 1.5) { o.got = true; G.S.setScore(G.S.score + 5); boost = Math.max(boost, 0.8); R.burst(o.x, o.y, 0, 12, 5, 0.5, 0.35, hex3("#ffd23e"), 0); vib(5); } if (o.z > 14 || o.got) orbs.splice(i, 1); }
      for (let i = 0; i < hills.length; i++) { const h = hills[i]; h.z += mv; if (h.z > 30) { h.z -= 220; h.x = (h.x > 0 ? 1 : -1) * rnd(22, 70); } }
      for (let i = 0; i < clouds.length; i++) { const c = clouds[i]; c.z += mv * 0.6; if (c.z > 30) { c.z -= 230; c.x = rnd(-60, 60); } }
      strk += dt; if (!dead && strk > 0.025) { strk = 0; R.emit(px + rnd(-14, 14), py + rnd(-5, 7), -60, 0, 0, 0, 0.45, 0.18, 1, 1, 1, 0, 0); }
      if (!dead) R.emit(px + rnd(-0.1, 0.1), py + 0.05, 1.6, rnd(-0.2, 0.2), rnd(-0.2, 0.2), 4, 0.35, 0.5, 1, 0.65, 0.25, 0, 1);
    },
    draw(R, G) {
      E.top = hex3("#14307c"); E.mid = hex3("#d9805f"); E.bot = hex3("#ffd9a8"); E.fog = hex3("#f0c79a"); E.fogD = 0.0072; E.curve = 0.0006; E.bend = 0;
      E.sun = [-0.4, 0.55, 0.5]; E.sunCol = hex3("#fff0d6"); E.ambT = hex3("#a7c0ff"); E.ambB = hex3("#7a6a60");
      E.sunDisc = { dir: [-0.15, 0.1, -1], col: hex3("#ffc78a"), size: 1.0 };
      const cam = R.cam; cam.fov = 1.0 + (boost > 0 ? 0.16 : 0); cam.x = px * 0.7; cam.y = py * 0.6 + 3.0; cam.z = 9.5; cam.tx = px * 0.6; cam.ty = py * 0.6 + 3.2; cam.tz = -22;
      R.draw("plane", 0, 0, -80 + ((dist % 6)), 260, 1, 320, 0, 0, 0, "#2f6f58", { pat: 6, patCol: "#4fcf9a", spec: 0 });
      for (let i = 0; i < hills.length; i++) { const h = hills[i]; R.draw("cone", h.x, h.h / 2 - 0.5, h.z, h.s, h.h, h.s, 0, 0, 0, "#4a6a86", { spec: 0.05 }); }
      for (let i = 0; i < clouds.length; i++) { const c = clouds[i]; R.draw("sphere", c.x, c.y, c.z, c.s * 1.6, c.s * 0.6, c.s * 1.1, 0, 0, 0, "#ffe9d6", { unlit: true }); R.draw("sphere", c.x + c.s * 0.7, c.y + c.s * 0.1, c.z, c.s, c.s * 0.5, c.s * 0.8, 0, 0, 0, "#ffffff", { unlit: true }); }
      for (let i = 0; i < rocks.length; i++) { const r = rocks[i]; R.draw("rock" + r.k, r.x, r.y, r.z, r.r * 2, r.r * 2, r.r * 2, r.a, r.a * 0.6, 0, "#8a7766", { spec: 0.1 }); }
      for (let i = 0; i < orbs.length; i++) { const o = orbs[i]; R.draw("sphere", o.x, o.y + Math.sin(G.t * 4 + i) * 0.15, o.z, 0.9, 0.9, 0.9, 0, 0, 0, "#ffd23e", { emis: hex3("#6a4a00"), spec: 1 }); }
      for (let i = 0; i < rings.length; i++) { const r = rings[i]; const c = hsl3(r.hue, 0.9, 0.58), ec = hsl3(r.hue, 0.9, 0.28); R.draw("fat", r.x, r.y, r.z, r.r * 2, r.r * 2, r.r * 2, 0, 0, 0, c, { emis: ec, spec: 0.9 }); if (!r.done && r.z > -90) R.draw("torus", r.x, r.y, r.z, r.r * 2.3, r.r * 2.3, r.r * 2.3, 0, 0, 0, c, { emis: c, unlit: true, alpha: 0.35 }); }
      /* هواپیما */
      const bl = inv > 0 && Math.floor(G.t * 14) % 2 === 0; if (!dead && !bl) {
        const cr = Math.cos(roll), sr = Math.sin(roll), K = 1.5, part = (ox, oy, oz, sx2, sy2, sz2, mesh, col, o) => R.draw(mesh, px + (ox * cr - oy * sr) * K, py + (ox * sr + oy * cr) * K, oz * K, sx2 * K, sy2 * K, sz2 * K, -vx * 0.012, 0, roll, col, o);
        part(0, 0, 0, 0.95, 0.8, 3.4, "sphere", "#f4f7ff", { spec: 0.9 });
        part(0, 0.32, -0.4, 0.55, 0.38, 1.1, "sphere", "#2de2c8", { spec: 1, emis: hex3("#03352c") });
        part(0, -0.05, 0.1, 5.4, 0.1, 1.15, "box", "#e8eefc", { spec: 0.6 });
        part(0, 0.0, 0.1, 5.4, 0.04, 0.4, "box", "#2de2c8", { emis: hex3("#04362d") });
        part(0, 0.5, 1.4, 0.1, 0.9, 0.8, "box", "#ffc857", { emis: hex3("#4a3000") });
        part(0, 0.05, 1.5, 2.0, 0.07, 0.55, "box", "#e8eefc", {});
        part(0, 0, 1.75, 0.55, 0.5, 0.35, "sphere", "#ffb060", { emis: hex3("#ff7a20"), unlit: true });
      }
      R.shadow(px, 0, 0, 2.4, 2.4, clamp(0.45 - py * 0.03, 0.1, 0.4));
    },
    down(x, y) { sx = x; sy = y; bx = tx; by = ty; },
    move(x, y) { if (sx == null) return; tx = clamp(bx + (x - sx) / G.W * 26, -lim.x, lim.x); ty = clamp(by - (y - sy) / G.H * 15, lim.y0, lim.y1); },
    up() { sx = null; },
    key(e) { if (/^(Arrow|Key[WASD])/.test(e.code)) return true; }
  };
}));
/* ===================== ۵) مار نئونی سه‌بعدی (Start) ===================== */
V.reg(def3d({ id: "snake3d", tier: "start", emoji: "🐍", title: "مار نئونی ۳بعدی", titleEn: "Neon Snake 3D", desc: "از پشتِ سرِ مار، سیب‌های نورانی رو بخور", descEn: "Chase glowing apples from behind the snake",
  how: "دوربین پشتِ سرِ مار قرار داره. نیمه‌ی چپ صفحه = بچرخ چپ، نیمه‌ی راست = بچرخ راست (یا کلیدهای ← →). سیب‌ها رو بخور و بزرگ شو؛ به دیوار و دُم خودت نخور! سیب طلایی امتیاز بیشتر داره.", howEn: "The camera follows behind the snake. Tap the left half to turn left, the right half to turn right (or use ← →). Eat apples to grow; don't hit the walls or your tail! Golden apples score more." }, (G) => {
  const R = G.R, E = R.env, N = 15, CS = 1.4, OFF = (N - 1) / 2;
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; /* بالا، راست، پایین، چپ در شبکه */
  let cells, dir, queue, stepT, prog, lastTail, apple, gold, goldT, eaten, dead, deadT, camYaw;
  const wx = (c) => (c - OFF) * CS, wz = (r) => (r - OFF) * CS;
  const occupied = (c, r) => cells.some((s) => s[0] === c && s[1] === r);
  function place() { for (let k = 0; k < 200; k++) { const c = ri(0, N - 1), r = ri(0, N - 1); if (!occupied(c, r) && !(apple && apple[0] === c && apple[1] === r)) return [c, r]; } return [0, 0]; }
  function init() { cells = [[7, 10], [7, 11], [7, 12]]; dir = 0; queue = []; stepT = 0; prog = 0; lastTail = cells[cells.length - 1].slice(); apple = null; apple = place(); gold = null; goldT = 0; eaten = 0; dead = false; deadT = 0; camYaw = 0; }
  const interval = () => Math.max(0.085, 0.19 - cells.length * 0.0028);
  function turn(d) { if (dead) return; if (queue.length < 2) queue.push(d); }
  function die() { dead = true; deadT = 0; G.ts = 0.4; G.shake(0.7); G.flash(0.7); vib(60); const h = cells[0]; R.burst(wx(h[0]), 0.8, wz(h[1]), 40, 8, 1, 0.5, hex3("#ff5a6b"), 4); }
  function step() {
    if (queue.length) { const d = queue.shift(); dir = (dir + d + 4) % 4; }
    const h = cells[0], nx = h[0] + DIRS[dir][0], ny = h[1] + DIRS[dir][1];
    if (nx < 0 || ny < 0 || nx >= N || ny >= N) { die(); return; }
    const tail = cells[cells.length - 1];
    let ate = false, ateGold = false;
    if (nx === apple[0] && ny === apple[1]) ate = true; if (gold && nx === gold[0] && ny === gold[1]) { ate = true; ateGold = true; }
    for (let i = 0; i < cells.length - (ate ? 0 : 1); i++) if (cells[i][0] === nx && cells[i][1] === ny) { die(); return; }
    lastTail = ate ? tail.slice() : tail.slice();
    cells.unshift([nx, ny]); if (!ate) cells.pop();
    if (ate) {
      eaten++; if (ateGold) { gold = null; G.S.setScore(G.S.score + 50); G.pop("+۵۰ 🌟", "#ffd23e"); } else { G.S.setScore(G.S.score + 10); apple = place(); if (eaten % 5 === 0 && !gold) { gold = place(); goldT = 7; } }
      R.burst(wx(nx), 0.8, wz(ny), 20, 5, 0.6, 0.4, ateGold ? hex3("#ffd23e") : hex3("#ff7a8a"), 0); vib(8);
    }
    G.S.setMid("🍎 " + toFa(eaten));
  }
  init();
  return {
    pscroll: () => 0,
    reset() { init(); G.S.setScore(0); G.S.setMid("🍎 0"); },
    idle(dt) { camYaw += dt * 0.15; },
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 0.7) { G.ts = 1; G.S.over(G.S.score, t("طول: ", "Length: ") + toFa(cells.length)); } return; }
      stepT += dt; prog = clamp(stepT / interval(), 0, 1);
      while (stepT >= interval() && !dead) { stepT -= interval(); step(); }
      prog = clamp(stepT / interval(), 0, 1);
      if (gold) { goldT -= dt; if (goldT <= 0) gold = null; }
      const want = dir * Math.PI / 2; let d = want - camYaw; d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; camYaw += d * Math.min(1, dt * 6);
    },
    draw(R, G) {
      E.top = hex3("#030a1c"); E.mid = hex3("#0a2a4a"); E.bot = hex3("#0d5a6a"); E.fog = hex3("#0a3a50"); E.fogD = 0.028; E.curve = 0; E.bend = 0;
      E.sun = [0.3, 0.9, 0.4]; E.sunCol = hex3("#bfe9ff"); E.ambT = hex3("#4a8ab0"); E.ambB = hex3("#1a2a40"); E.sunDisc = null;
      const h = cells[0], hp = dead ? [wx(h[0]), wz(h[1])] : mix(cells[1] || h, h, prog);
      const fwd = [Math.sin(camYaw), -Math.cos(camYaw)];
      R.cam.x = hp[0] - fwd[0] * 7.2; R.cam.z = hp[1] - fwd[1] * 7.2; R.cam.y = 5.6; R.cam.tx = hp[0] + fwd[0] * 3.5; R.cam.tz = hp[1] + fwd[1] * 3.5; R.cam.ty = 0.2; R.cam.fov = 1.0;
      const W = N * CS;
      R.draw("plane", 0, -0.02, 0, W, 1, W, 0, 0, 0, "#07182c", { pat: CS, patCol: "#1fb4c4", spec: 0.1 });
      R.draw("plane", 0, -0.04, 0, 160, 1, 160, 0, 0, 0, "#040c18", { pat: 4, patCol: "#0b3a5a", spec: 0 });
      const ex = { emis: hex3("#0aa0b8"), spec: 0.5 }, hw = W / 2 + 0.2;
      bx(R, 0, 0, -hw, W + 0.8, 0.9, 0.4, "#0e3a5c", ex); bx(R, 0, 0, hw, W + 0.8, 0.9, 0.4, "#0e3a5c", ex); bx(R, -hw, 0, 0, 0.4, 0.9, W + 0.8, "#0e3a5c", ex); bx(R, hw, 0, 0, 0.4, 0.9, W + 0.8, "#0e3a5c", ex);
      /* سیب‌ها */
      const bob = Math.sin(G.t * 4) * 0.12; R.draw("sphere", wx(apple[0]), 0.7 + bob, wz(apple[1]), 0.95, 0.95, 0.95, 0, 0, 0, "#ff3a52", { emis: hex3("#7a0a20"), spec: 1 });
      R.draw("fat", wx(apple[0]), 0.7 + bob, wz(apple[1]), 1.5, 1.5, 1.5, G.t, 1.57, 0, "#ff8a9a", { emis: hex3("#ff3a52"), unlit: true, alpha: 0.5 });
      if (gold) { R.draw("sphere", wx(gold[0]), 0.8 + bob, wz(gold[1]), 1.0, 1.0, 1.0, 0, 0, 0, "#ffd23e", { emis: hex3("#8a6a00"), spec: 1 }); R.draw("fat", wx(gold[0]), 0.8 + bob, wz(gold[1]), 1.7, 1.7, 1.7, -G.t * 2, 1.57, 0, "#fff0a0", { emis: hex3("#ffd23e"), unlit: true, alpha: 0.55 }); }
      /* مار */
      const L = cells.length;
      for (let i = L - 1; i >= 0; i--) {
        const cur = cells[i], prev = i === L - 1 ? lastTail : cells[i + 1], p = dead ? [wx(cur[0]), wz(cur[1])] : mix(prev, cur, prog);
        const k = i / Math.max(1, L - 1), c = hsl3(172 + k * 60, 0.85, 0.52 - k * 0.12), sz = i === 0 ? 1.15 : 1.0 - k * 0.22;
        R.draw("sphere", p[0], 0.55 + (i === 0 ? 0.08 : 0), p[1], sz, sz * 0.9, sz, 0, 0, 0, c, { spec: 0.9, emis: hsl3(172 + k * 60, 0.9, 0.12) });
        if (i === 0) { const ex2 = DIRS[dir]; const sx2 = -ex2[1], sz2 = ex2[0]; for (const s of [-1, 1]) { R.draw("lsphere", p[0] + ex2[0] * 0.32 + sx2 * 0.3 * s, 0.82, p[1] + ex2[1] * 0.32 + sz2 * 0.3 * s, 0.3, 0.3, 0.3, 0, 0, 0, "#fff", { unlit: true }); R.draw("lsphere", p[0] + ex2[0] * 0.42 + sx2 * 0.3 * s, 0.82, p[1] + ex2[1] * 0.42 + sz2 * 0.3 * s, 0.14, 0.14, 0.14, 0, 0, 0, "#031", { unlit: true }); } }
      }
      R.shadow(hp[0], 0, hp[1], 0.9, 0.9, 0.35);
    },
    down(x) { if (x < G.W / 2) turn(-1); else turn(1); },
    key(e) { if (e.code === "ArrowLeft" || e.code === "KeyA") { turn(-1); return true; } if (e.code === "ArrowRight" || e.code === "KeyD") { turn(1); return true; } if (e.code === "ArrowUp" || e.code === "ArrowDown") return true; }
  };
  function mix(a, b, k) { return [wx(a[0]) + (wx(b[0]) - wx(a[0])) * k, wz(a[1]) + (wz(b[1]) - wz(a[1])) * k]; }
}));
/* ===================== ۶) شهاب‌شکن فضایی (Start) ===================== */
V.reg(def3d({ id: "blaster3d", tier: "start", emoji: "☄️", title: "شهاب‌شکن فضایی", titleEn: "Asteroid Blaster 3D", desc: "از کابین فضاپیما شهاب‌سنگ‌ها رو منفجر کن!", descEn: "Blast asteroids from your cockpit!",
  how: "انگشتت رو روی صفحه بکش تا نشانه‌گیر حرکت کنه؛ تیر خودکار شلیک می‌شه. شهاب‌سنگ‌ها رو قبل از رسیدن بزن (بزرگ‌ها تکه‌تکه می‌شن). بشقاب‌پرنده‌ها و گلوله‌هاشون رو هم بزن. جعبه‌های رنگی رو شلیک کن تا قدرت بگیری: ⚡ تیر سریع، 🛡 سپر، 💣 بمب.", howEn: "Drag to aim — you fire automatically. Shoot asteroids before they hit you (big ones split). Also shoot the saucers and their shots. Shoot the coloured crates for power-ups: ⚡ rapid fire, 🛡 shield, 💣 bomb." }, (G) => {
  const R = G.R, E = R.env, TAN = () => Math.tan(R.cam.fov / 2);
  let ax, ay, bul, ast, sau, orbs, pups, parts, fireT, rapid, shield, spawnT, saucerT, time, dead, deadT, stars, ret, rx, ry, flashA, bombFx, kills;
  const SZ = { 3: { r: 3.3, hp: 3, pts: 40 }, 2: { r: 2.0, hp: 2, pts: 20 }, 1: { r: 1.1, hp: 1, pts: 10 } };
  function mkAst(size, x, y, z, vx, vy, vz) { return { size, r: SZ[size].r * rnd(0.9, 1.1), hp: SZ[size].hp, x, y, z, vx, vy, vz, a: rnd(0, 6), sa: rnd(-1, 1), k: ri(1, 3), hit: 0 }; }
  function spawnAst() { const sx = rnd(-48, 48), sy = rnd(-26, 26), tx = rnd(-11, 11), ty = rnd(-7, 7), z = -165; const sp = (13 + rnd(0, 7)) * (1 + Math.min(1, time / 200) * 0.6); let dx = tx - sx, dy = ty - sy, dz = 0 - z; const l = Math.hypot(dx, dy, dz); const big = Math.random() < 0.3 + Math.min(0.3, time / 300) ? 3 : Math.random() < 0.6 ? 2 : 1; ast.push(mkAst(big, sx, sy, z, dx / l * sp, dy / l * sp, dz / l * sp)); }
  function spawnSaucer() { sau.push({ x: rnd(-28, 28), y: rnd(-10, 10), z: -135, vx: Math.random() < 0.5 ? -7 : 7, ph: rnd(0, 6), hp: 4, fire: rnd(1.2, 2.2), hit: 0, vz: 7 }); }
  function explode(x, y, z, size) { R.burst(x, y, z, 14 + size * 10, 6 + size * 3, 0.8, 0.5 + size * 0.2, hex3("#ffa24a"), 0); R.burst(x, y, z, 8 + size * 5, 10 + size * 3, 0.5, 0.35, hex3("#fff1c8"), 0); R.burst(x, y, z, 10 + size * 4, 3 + size, 1.1, 0.7 + size * 0.2, hex3("#ff6a3a"), 0); if (size >= 2) G.shake(0.1 * size); }
  function dmgPlayer(n) { if (dead) return; shield -= n; G.S.setLives(Math.max(0, shield)); G.shake(0.9); G.flash(0.85); vib(50); if (shield <= 0) { dead = true; deadT = 0; G.ts = 0.4; explode(0, 0, -4, 3); } }
  function addPup(x, y, z) { pups.push({ x, y, z, k: ["rapid", "shield", "bomb"][ri(0, 2)], vz: 9, a: 0, hp: 1 }); }
  function shoot() { const f = TAN(), asp = G.W / G.H; const dx = ax * f * asp, dy = ay * f; const tx = dx * 140, ty = dy * 140, tz = -140; const ox = 0, oy = -0.35, oz = -0.6; let vx = tx - ox, vy = ty - oy, vz = tz - oz; const l = Math.hypot(vx, vy, vz); const s = 210 / l; bul.push({ x: ox, y: oy, z: oz, px: ox, py: oy, pz: oz, vx: vx * s, vy: vy * s, vz: vz * s, life: 1.2 }); }
  function useBomb() { G.flash(0.9); G.shake(0.6); bombFx = 0.6; for (const a of ast) { explode(a.x, a.y, a.z, a.size); G.S.setScore(G.S.score + SZ[a.size].pts); } ast.length = 0; for (const o of orbs) explode(o.x, o.y, o.z, 1); orbs.length = 0; for (const s of sau) { explode(s.x, s.y, s.z, 3); G.S.setScore(G.S.score + 100); } sau.length = 0; vib(40); }
  function segHit(b, cx, cy, cz, r) { const dx = b.x - b.px, dy = b.y - b.py, dz = b.z - b.pz, fx = b.px - cx, fy = b.py - cy, fz = b.pz - cz; const a = dx * dx + dy * dy + dz * dz || 1e-6; let k = -(fx * dx + fy * dy + fz * dz) / a; k = clamp(k, 0, 1); const qx = fx + dx * k, qy = fy + dy * k, qz = fz + dz * k; return qx * qx + qy * qy + qz * qz <= r * r; }
  function init() { ax = 0; ay = 0; bul = []; ast = []; sau = []; orbs = []; pups = []; fireT = 0; rapid = 0; shield = 3; spawnT = 0.6; saucerT = 22; time = 0; dead = false; deadT = 0; flashA = 0; bombFx = 0; kills = 0; for (let i = 0; i < 3; i++) { spawnAst(); ast[ast.length - 1].z = -70 - i * 30; } }
  stars = R.makeStars(700, 300);
  ret = document.createElement("div"); ret.className = "g3-ret"; ret.style.left = "0"; ret.style.top = "0"; ret.style.margin = "0"; G.body.appendChild(ret);
  init();
  if (window.__G3_DEBUG) G.dbg = { all: () => ast.map((a) => ({ x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz })).concat(orbs.map((o) => ({ x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz })), sau.map((s) => ({ x: s.x, y: s.y, z: s.z, vx: s.vx, vy: 0, vz: 0 }))), ast: () => ast, aim: (x, y) => { ax = x; ay = y; }, shield: () => shield, kills: () => kills, tan: TAN };
  const setAim = (x, y, e) => { const off = e && e.pointerType === "touch" ? 62 : 0; rx = x; ry = y - off; ax = clamp((x / G.W) * 2 - 1, -1, 1); ay = clamp(1 - ((y - off) / G.H) * 2, -1, 1); };
  return {
    pscroll: () => 0,
    reset() { init(); G.S.setScore(0); G.S.setLives(3); G.S.setMid(""); rx = G.W / 2; ry = G.H / 2; },
    idle() { rx = rx == null ? G.W / 2 : rx; ry = ry == null ? G.H / 2 : ry; },
    update(dt, rdt) {
      time += dt; if (dead) { deadT += rdt; if (deadT > 0.8) { G.ts = 1; G.S.over(G.S.score, t("تخریب: ", "Destroyed: ") + toFa(kills)); } }
      if (G.keys.ArrowLeft || G.keys.KeyA) { ax = clamp(ax - 1.6 * dt, -1, 1); rx = (ax + 1) / 2 * G.W; } if (G.keys.ArrowRight || G.keys.KeyD) { ax = clamp(ax + 1.6 * dt, -1, 1); rx = (ax + 1) / 2 * G.W; } if (G.keys.ArrowUp || G.keys.KeyW) { ay = clamp(ay + 1.6 * dt, -1, 1); ry = (1 - ay) / 2 * G.H; } if (G.keys.ArrowDown || G.keys.KeyS) { ay = clamp(ay - 1.6 * dt, -1, 1); ry = (1 - ay) / 2 * G.H; }
      rapid = Math.max(0, rapid - dt); bombFx = Math.max(0, bombFx - dt);
      if (!dead) { fireT -= dt; if (fireT <= 0) { fireT = rapid > 0 ? 0.075 : 0.15; shoot(); } }
      spawnT -= dt; if (spawnT <= 0 && !dead) { spawnT = Math.max(0.65, 2.0 - time * 0.009); spawnAst(); }
      saucerT -= dt; if (saucerT <= 0 && !dead) { saucerT = Math.max(9, 24 - time * 0.06); spawnSaucer(); }
      for (let i = bul.length - 1; i >= 0; i--) { const b = bul[i]; b.px = b.x; b.py = b.y; b.pz = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt; if (b.life <= 0) { bul.splice(i, 1); continue; }
        let used = false;
        for (let j = ast.length - 1; j >= 0 && !used; j--) { const a = ast[j]; if (segHit(b, a.x, a.y, a.z, a.r * 1.2)) { used = true; a.hp--; a.hit = 0.09; R.burst(b.x, b.y, b.z, 5, 5, 0.3, 0.3, hex3("#ffe0a0"), 0);
            if (a.hp <= 0) { explode(a.x, a.y, a.z, a.size); kills++; G.S.setScore(G.S.score + SZ[a.size].pts); if (a.size > 1) { for (let k = 0; k < 2; k++) { const c = mkAst(a.size - 1, a.x + rnd(-0.8, 0.8), a.y + rnd(-0.8, 0.8), a.z, a.vx + rnd(-7, 7), a.vy + rnd(-5, 5), a.vz * 0.8); ast.push(c); } } else if (Math.random() < 0.06) addPup(a.x, a.y, a.z); if (a.size === 3 && Math.random() < 0.12) addPup(a.x, a.y, a.z); ast.splice(j, 1); vib(4); } } }
        for (let j = sau.length - 1; j >= 0 && !used; j--) { const s = sau[j]; if (segHit(b, s.x, s.y, s.z, 2.4)) { used = true; s.hp--; s.hit = 0.1; R.burst(b.x, b.y, b.z, 5, 5, 0.3, 0.3, hex3("#ff9ad8"), 0); if (s.hp <= 0) { explode(s.x, s.y, s.z, 3); kills++; G.S.setScore(G.S.score + 100); G.pop("+۱۰۰", "#ffb3e6"); if (Math.random() < 0.5) addPup(s.x, s.y, s.z); sau.splice(j, 1); } } }
        for (let j = orbs.length - 1; j >= 0 && !used; j--) { const o = orbs[j]; if (segHit(b, o.x, o.y, o.z, 1.1)) { used = true; explode(o.x, o.y, o.z, 1); G.S.setScore(G.S.score + 5); orbs.splice(j, 1); } }
        for (let j = pups.length - 1; j >= 0 && !used; j--) { const p = pups[j]; if (segHit(b, p.x, p.y, p.z, 1.6)) { used = true; if (p.k === "rapid") { rapid = 9; G.pop("⚡ " + t("تیر سریع", "Rapid fire"), "#ffe38a"); } else if (p.k === "shield") { shield = Math.min(5, shield + 1); G.S.setLives(shield); G.pop("🛡 " + t("سپر", "Shield +1"), "#9ff2ff"); } else { G.pop("💣 " + t("بمب!", "Bomb!"), "#ff9a6a"); useBomb(); } R.burst(p.x, p.y, p.z, 16, 6, 0.6, 0.4, hex3("#ffffff"), 0); pups.splice(j, 1); vib(12); } }
        if (used) bul.splice(i, 1);
      }
      for (let i = ast.length - 1; i >= 0; i--) { const a = ast[i]; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; a.a += a.sa * dt; a.hit = Math.max(0, a.hit - dt); if (a.z > -2.5 && Math.hypot(a.x, a.y) < a.r + 3.2) { explode(a.x, a.y, -3, a.size); ast.splice(i, 1); dmgPlayer(1); } else if (a.z > 6) ast.splice(i, 1); }
      for (let i = sau.length - 1; i >= 0; i--) { const s = sau[i]; s.ph += dt; s.x += s.vx * dt; if (Math.abs(s.x) > 32) s.vx = -s.vx; s.y = clamp(s.y + Math.sin(s.ph * 1.7) * 3 * dt, -14, 14); s.z += (s.z < -62 ? s.vz : 0) * dt; s.hit = Math.max(0, s.hit - dt); s.fire -= dt; if (s.fire <= 0 && !dead) { s.fire = rnd(1.6, 2.6); const l = Math.hypot(s.x, s.y, s.z), sp = 30; orbs.push({ x: s.x, y: s.y, z: s.z, vx: -s.x / l * sp, vy: -s.y / l * sp, vz: -s.z / l * sp }); } }
      for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.z > -2 && Math.hypot(o.x, o.y) < 3.4) { explode(o.x, o.y, -3, 1); orbs.splice(i, 1); dmgPlayer(1); } else if (o.z > 8) orbs.splice(i, 1); }
      for (let i = pups.length - 1; i >= 0; i--) { const p = pups[i]; p.z += p.vz * dt; p.a += dt * 2; if (p.z > 4) pups.splice(i, 1); }
      if (ret && rx != null) ret.style.transform = "translate(" + Math.round(rx) + "px," + Math.round(ry) + "px)";
      if (!dead) G.S.setMid(rapid > 0 ? "⚡" : "");
    },
    draw(R, G) {
      E.top = hex3("#02030c"); E.mid = hex3("#1b0d40"); E.bot = hex3("#3a1c66"); E.fog = hex3("#1a0f33"); E.fogD = 0.0026; E.curve = 0; E.bend = 0;
      E.sun = [0.5, 0.45, 0.6]; E.sunCol = hex3("#fff1de"); E.ambT = hex3("#7a6ab8"); E.ambB = hex3("#1d1830");
      E.sunDisc = { dir: [0.5, 0.35, -1], col: hex3("#ffd9a8"), size: 0.55 };
      const cam = R.cam; cam.fov = 1.05; cam.x = 0; cam.y = 0; cam.z = 0; cam.tx = 0; cam.ty = 0; cam.tz = -10;
      R.drawStars(stars);
      if (!rx) { rx = G.W / 2; ry = G.H / 2; }
      R.draw("sphere", -78, 34, -235, 110, 110, 110, G.t * 0.02, 0.2, 0, "#4a6fd0", { spec: 0.25, emis: hex3("#142a6a") });
      R.draw("fat", -78, 34, -235, 150, 150, 150, 0.4, 1.2, 0, "#c9b8ff", { unlit: true, alpha: 0.35 });
      for (let i = 0; i < ast.length; i++) { const a = ast[i]; R.draw("rock" + a.k, a.x, a.y, a.z, a.r * 2, a.r * 2, a.r * 2, a.a, a.a * 0.7, 0, "#8c8178", { spec: 0.08, emis: a.hit > 0 ? hex3("#8a7a5a") : undefined }); }
      for (let i = 0; i < sau.length; i++) { const s = sau[i]; const em = s.hit > 0 ? hex3("#7a3a6a") : hex3("#2a0a3a"); R.draw("sphere", s.x, s.y, s.z, 5.6, 1.5, 5.6, G.t * 0.5, 0, 0, "#c9c6e8", { spec: 0.9, emis: em }); R.draw("sphere", s.x, s.y + 0.8, s.z, 2.6, 1.9, 2.6, 0, 0, 0, "#7ff2ff", { spec: 1, emis: hex3("#0a5a6a") }); for (let k = 0; k < 6; k++) { const an = G.t * 2 + k * 1.047; R.draw("lsphere", s.x + Math.cos(an) * 2.5, s.y - 0.1, s.z + Math.sin(an) * 2.5, 0.5, 0.5, 0.5, 0, 0, 0, "#ff5ad8", { unlit: true }); } }
      for (let i = 0; i < pups.length; i++) { const p = pups[i], c = p.k === "rapid" ? "#ffd23e" : p.k === "shield" ? "#4fd8ff" : "#ff6a4a"; R.draw("box", p.x, p.y, p.z, 2.0, 2.0, 2.0, p.a, p.a * 0.6, 0, c, { emis: hex3(c), unlit: true }); R.draw("box", p.x, p.y, p.z, 2.5, 2.5, 2.5, -p.a, 0.4, 0, c, { unlit: true, alpha: 0.28 }); }
      R.glowMode(true);
      for (let i = 0; i < orbs.length; i++) { const o = orbs[i]; R.draw("sphere", o.x, o.y, o.z, 2.0, 2.0, 2.0, 0, 0, 0, "#ff4fd8", { unlit: true, alpha: 0.9 }); R.draw("sphere", o.x, o.y, o.z, 3.2, 3.2, 3.2, 0, 0, 0, "#ff4fd8", { unlit: true, alpha: 0.25 }); }
      for (let i = 0; i < bul.length; i++) { const b = bul[i], l = Math.hypot(b.vx, b.vy, b.vz); R.draw("box", b.x, b.y, b.z, 0.16, 0.16, 3.2, Math.atan2(b.vx, b.vz), -Math.asin(b.vy / l), 0, rapid > 0 ? "#ffe38a" : "#7ffff0", { unlit: true, alpha: 0.95 }); }
      R.glowMode(false);
      if (bombFx > 0) { R.glowMode(true); R.inner(true); R.draw("sphere", 0, 0, -20, 110 * (1 - bombFx), 110 * (1 - bombFx), 110 * (1 - bombFx), 0, 0, 0, "#ffb070", { unlit: true, alpha: bombFx * 0.5 }); R.inner(false); R.glowMode(false); }
    },
    down(x, y, e) { setAim(x, y, e); },
    move(x, y, e) { setAim(x, y, e); },
    key(e) { if (/^(Arrow|Key[WASD])/.test(e.code)) return true; },
    destroy() { try { ret.remove(); } catch {} }
  };
}));
/* ===================== ۷) مسابقه‌ی توربو ۳بعدی (Plus) ===================== */
V.reg(def3d({ id: "racer3d", tier: "plus", emoji: "🏎️", title: "مسابقه‌ی توربوی ۳بعدی", titleEn: "Turbo Racer 3D", desc: "شبِ شهر، سرعتِ بالا، پیچ‌های نفس‌گیر!", descEn: "City night, top speed, breathtaking curves!",
  how: "انگشتت رو چپ و راست بکش تا ماشین هدایت بشه؛ توی پیچ‌ها ماشین به بیرون کشیده می‌شه، پس مخالفش هدایت کن. از لای ماشین‌ها ردشو؛ رد شدنِ خیلی نزدیک «نیترو» پر می‌کنه. دکمه‌ی 🔥 (یا Space) رو نگه دار تا شتاب بگیری. تصادف = پایان!", howEn: "Drag left/right to steer. Curves pull you outward, so steer against them. Slip between cars; near misses charge your nitro. Hold 🔥 (or Space) to boost. A crash ends the run!" }, (G) => {
  const R = G.R, E = R.env, LW = 3.1, LX = [-LW, 0, LW];
  let px, tx, steer, speed, dist, cars, blds, poles, bend, bendT, bendN, nitro, boosting, nit, spawnAcc, bAcc, pAcc, dead, deadT, score, nearC, sx, sbx, yaw, wheel, flames, shownKm, miss, btnEl, crashSpin;
  const COLS = ["#e63946", "#f4a261", "#2a9d8f", "#8d5cf5", "#ffd166", "#4cc9f0", "#f72585", "#9ef01a"];
  function spawnCar(z) { let lane = ri(0, 2), tries = 0; while (tries++ < 5 && cars.some((c) => Math.abs(c.z - z) < 26 && c.lane === lane)) lane = (lane + 1) % 3; if (cars.some((c) => Math.abs(c.z - z) < 26 && c.lane === lane)) return; cars.push({ x: LX[lane], lane, z, v: rnd(16, 30), col: COLS[ri(0, COLS.length - 1)], truck: Math.random() < 0.2, passed: false }); }
  function spawnB(z) { const side = Math.random() < 0.5 ? -1 : 1; blds.push({ x: side * rnd(9.5, 20), z, w: rnd(4, 9), h: rnd(8, 40), d: rnd(7, 13), hue: [hex3("#00e5ff"), hex3("#ff2fa8"), hex3("#ffd22e"), hex3("#7a5cff")][ri(0, 3)], win: rnd(0.25, 0.85) }); }
  function init() { px = 0; tx = 0; steer = 0; speed = 30; dist = 0; cars = []; blds = []; poles = []; bend = 0; bendT = 0; bendN = 5; nitro = 0.35; boosting = false; nit = false; spawnAcc = 0; bAcc = 0; pAcc = 0; dead = false; deadT = 0; score = 0; nearC = 0; sx = null; yaw = 0; wheel = 0; miss = 0; crashSpin = 0;
    for (let z = -170; z < 10; z += 9) spawnB(z); for (let i = 0; i < 16; i++) poles.push(-i * 14); }
  function crash() { if (dead) return; dead = true; deadT = 0; G.ts = 0.3; G.shake(1); G.flash(0.9); vib(80); crashSpin = rnd(-1, 1) > 0 ? 1 : -1; R.burst(px, 0.9, -1, 60, 12, 1.2, 0.7, hex3("#ffb04a"), 4); R.burst(px, 0.9, -1, 30, 7, 1.0, 0.8, hex3("#ff5a3a"), 3); }
  const stars = R.makeStars(600, 300);
  init();
  btnEl = null;
  function setNit(on) { nit = on; if (btnEl) btnEl.classList.toggle("on", on); }
  const mkBtn = () => { btnEl = V.el("div", "g3-btn", "🔥"); btnEl.style.cssText = "right:14px;bottom:18px;width:74px;height:74px;font-size:30px"; btnEl.addEventListener("pointerdown", (e) => { e.stopPropagation(); setNit(true); try { btnEl.setPointerCapture(e.pointerId); } catch {} }); const off = (e) => { e.stopPropagation(); setNit(false); }; btnEl.addEventListener("pointerup", off); btnEl.addEventListener("pointercancel", off); G.body.appendChild(btnEl); };
  mkBtn();
  const car = (x, z, ry, col, big, tail) => {
    const w = big ? 2.3 : 1.9, l = big ? 6.2 : 4.2;
    R.draw("box", x, 0.62, z, w, 0.55, l, ry, 0, 0, col, { spec: 0.85 });
    if (!big) { R.draw("wedge", x, 1.12, z + 0.45, w * 0.82, 0.55, l * 0.5, ry, 0, 0, "#0d1426", { spec: 1, emis: hex3("#0c1c40") }); R.draw("box", x, 1.42, z + 0.7, w * 0.7, 0.04, l * 0.22, ry, 0, 0, col, { spec: 0.9 }); for (const sm of [-1, 1]) R.draw("box", x + sm * (w / 2 + 0.12), 0.98, z - 0.4, 0.16, 0.12, 0.26, ry, 0, 0, col, { spec: 0.8 }); R.draw("box", x, 1.02, z + 1.9, w * 0.9, 0.08, 0.6, ry, 0, 0, col, { spec: 0.7 }); R.draw("box", x, 1.1, z + 2.0 + 0.0, w * 0.96, 0.06, 0.5, ry, 0, 0, "#111", {}); }
    else R.draw("box", x, 1.9, z - 0.5, w * 0.96, 1.6, l * 0.92, ry, 0, 0, col, { spec: 0.4 });
    for (const sx2 of [-1, 1]) { for (const zz of [-1, 1]) R.draw("cyl", x + sx2 * (w / 2 + 0.02), 0.38, z + zz * l * 0.32, 0.76, 0.34, 0.76, ry, 0, 1.5708, "#14161c", { spec: 0.3 }); R.draw("box", x + sx2 * w * 0.34, 0.7, z + l / 2 + 0.01, 0.42, 0.18, 0.06, ry, 0, 0, "#ff2a2a", { emis: hex3("#ff1010"), unlit: true }); if (tail) R.draw("box", x + sx2 * w * 0.34, 0.7, z - l / 2 - 0.01, 0.4, 0.18, 0.06, ry, 0, 0, "#fff6c2", { emis: hex3("#fff0a0"), unlit: true }); }
  };
  return {
    pscroll: () => (dead ? 0 : speed),
    reset() { init(); G.S.setScore(0); G.S.setMid("۰ km/h"); setNit(false); },
    idle() {},
    update(dt, rdt) {
      if (dead) { deadT += rdt; crashSpin += 0; if (deadT > 0.6) { G.ts = 1; G.S.over(G.S.score, t("سرعت نهایی: ", "Top run: ") + toFa(Math.floor(dist / 10)) + t(" متر", " m")); } }
      const key = (G.keys.Space ? 1 : 0); boosting = !dead && (nit || key) && nitro > 0.02;
      const base = Math.min(62, 30 + dist * 0.0042); const want = base + (boosting ? 22 : 0); speed = damp(speed, dead ? 0 : want, boosting ? 3 : 1.2, dt);
      if (boosting) nitro = Math.max(0, nitro - dt * 0.42); else nitro = Math.min(1, nitro + dt * 0.03);
      dist += speed * dt;
      /* پیچ‌های جاده: bend به‌سمت هدفِ تصادفی می‌رود */
      bendT -= dt; if (bendT <= 0) { bendT = rnd(4, 8); const hard = clamp(dist / 4000, 0, 1); bendN = Math.random() < 0.3 ? 0 : (Math.random() < 0.5 ? -1 : 1) * rnd(0.0007, 0.0013 + 0.0006 * hard); } bend = damp(bend, bendN, 0.7, dt);
      if (G.keys.ArrowLeft || G.keys.KeyA) tx -= 9 * dt; if (G.keys.ArrowRight || G.keys.KeyD) tx += 9 * dt;
      tx = clamp(tx, -5.1, 5.1); const ox = px; px = damp(px, tx, 9, dt); const sv = (px - ox) / Math.max(dt, 0.001);
      /* نیروی گریز از مرکز در پیچ */
      const drift = -bend * 2300 * (speed / 50) * dt; px += drift; tx += drift * 0.35; px = clamp(px, -5.6, 5.6); if (px >= 5.5 || px <= -5.6) { if (!dead) { G.shake(0.25); speed *= 1 - 0.5 * dt; } }
      steer = damp(steer, clamp(sv * 0.02, -0.4, 0.4), 8, dt); wheel += speed * dt * 0.6;
      const mv = speed * dt;
      spawnAcc += mv; if (spawnAcc >= Math.max(22, 44 - speed * 0.34)) { spawnAcc = 0; spawnCar(-180); if (Math.random() < 0.45) spawnCar(-190); }
      bAcc += mv; if (bAcc >= 11) { bAcc = 0; spawnB(-185); }
      for (let i = 0; i < poles.length; i++) { poles[i] += mv; if (poles[i] > 8) poles[i] -= 224; }
      for (let i = blds.length - 1; i >= 0; i--) { blds[i].z += mv; if (blds[i].z > 25) blds.splice(i, 1); }
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i], pz = c.z; c.z += mv - c.v * dt; if (c.z > 14) { cars.splice(i, 1); continue; }
        if (dead) continue;
        const half = c.truck ? 3.4 : 2.4;
        if (c.z - half < 2.1 && c.z + half > -2.1 && Math.abs(c.x - px) < (c.truck ? 2.0 : 1.75)) crash();
        else if (!c.passed && pz < 0 && c.z >= 0) { c.passed = true; const dx = Math.abs(c.x - px); if (dx < 2.9) { nearC++; nitro = Math.min(1, nitro + 0.1); const b = 20 + Math.min(nearC, 10) * 5; score += b; G.pop(t("خیلی نزدیک! +", "Close call! +") + toFa(b), "#ffd23e"); vib(10); } }
      }
      if (!dead) { score += speed * dt * 0.1; G.S.setScore(Math.floor(score)); const kmh = Math.floor(speed * 3.4); if (kmh !== shownKm) { shownKm = kmh; G.S.setMid((boosting ? "🔥 " : "") + toFa(kmh) + " km/h"); } }
      if (boosting) { R.emit(px - 0.45, 0.5, 2.4, rnd(-0.4, 0.4), rnd(0, 0.4), 7, 0.28, 0.5, 0.3, 0.6, 1, 0, 0); R.emit(px + 0.45, 0.5, 2.4, rnd(-0.4, 0.4), rnd(0, 0.4), 7, 0.28, 0.5, 0.3, 0.6, 1, 0, 0); }
      if (!dead && speed > 40 && Math.random() < speed / 60) R.emit(px + rnd(-16, 16), rnd(0.3, 6), -50, 0, 0, 0, 0.35, 0.16, 0.9, 0.9, 1, 0, 0);
    },
    draw(R, G) {
      E.top = hex3("#02030f"); E.mid = hex3("#14143d"); E.bot = hex3("#5a2a6a"); E.fog = hex3("#241440"); E.fogD = 0.0105; E.curve = 0.0007; E.bend = bend;
      E.sun = [-0.3, 0.8, 0.3]; E.sunCol = hex3("#9aa8ff"); E.ambT = hex3("#4a4a9a"); E.ambB = hex3("#1a1030"); E.sunDisc = { dir: [0.2, 0.18, -1], col: hex3("#cfd8ff"), size: 0.4 };
      E.plR = 46; E.plp[0] = px; E.plp[1] = 2.4; E.plp[2] = -7; E.plc = hex3("#ffe9b8");
      const cam = R.cam; cam.fov = 1.0 + (boosting ? 0.2 : 0) + (speed - 30) / 32 * 0.08; cam.x = px * 0.62; cam.y = 3.1; cam.z = 8.2 + (boosting ? 0.8 : 0); cam.tx = px * 0.4; cam.ty = 1.2; cam.tz = -14;
      R.drawStars(stars);
      R.draw("plane", 0, -0.62, -90, 300, 1, 330, 0, 0, 0, "#0a0716", { pat: 4, patCol: "#3a0f5a", spec: 0 });
      bx(R, 0, -0.5, -90, 10.8, 0.5, 330, "#15182e", { spec: 0.55 });
      bx(R, -5.6, -0.5, -90, 0.35, 0.8, 330, "#222a52", { emis: hex3("#1a9ab8") }); bx(R, 5.6, -0.5, -90, 0.35, 0.8, 330, "#222a52", { emis: hex3("#e0208a") });
      const off = dist % 8; for (let k = 0; k < 28; k++) { const z = -k * 8 + off; bx(R, -LW / 2, 0, z, 0.14, 0.02, 3.6, "#fff", { emis: hex3("#e8f0ff"), unlit: true }); bx(R, LW / 2, 0, z, 0.14, 0.02, 3.6, "#fff", { emis: hex3("#e8f0ff"), unlit: true }); }
      for (let i = 0; i < poles.length; i++) { const z = poles[i]; if (z < -190) continue; for (const s of [-1, 1]) { bx(R, s * 6.3, 0, z, 0.16, 4.6, 0.16, "#333a55", {}); bx(R, s * 5.7, 4.5, z, 1.3, 0.12, 0.2, "#333a55", {}); R.draw("sphere", s * 5.2, 4.4, z, 0.5, 0.3, 0.5, 0, 0, 0, "#fff3c0", { emis: hex3("#fff0a8"), unlit: true }); } }
      for (let i = 0; i < blds.length; i++) { const b = blds[i]; bx(R, b.x, 0, b.z, b.w, b.h, b.d, "#161a3c", { spec: 0.1 }); const sg = b.x < 0 ? 1 : -1; bx(R, b.x + sg * (b.w / 2 + 0.03), b.h * 0.12, b.z, 0.06, b.h * b.win, b.d * 0.72, "#fff", { emis: b.hue, unlit: true }); }
      for (let i = 0; i < cars.length; i++) { const c = cars[i]; car(c.x, c.z, 0, c.col, c.truck, false); }
      if (!dead || deadT < 0.4) car(px, 0, -steer * 0.8 + (dead ? crashSpin * deadT * 3 : 0), "#18d6c4", false, true);
      for (let i = 0; i < cars.length; i++) { const c = cars[i]; R.shadow(c.x, 0, c.z, 1.3, c.truck ? 3.6 : 2.6, 0.4); } if (!dead) R.shadow(px, 0, 0, 1.3, 2.6, 0.45);
    },
    down(x) { sx = x; sbx = tx; }, move(x) { if (sx == null) return; tx = clamp(sbx + (x - sx) / G.W * 15, -5.1, 5.1); }, up() { sx = null; },
    key(e) { if (e.code === "Space" || /^(Arrow|Key[AD])/.test(e.code)) return true; },
    destroy() { try { btnEl.remove(); } catch {} }
  };
}));
/* ===================== ۸) هزارتوی تاریک ۳بعدی (Plus) ===================== */
V.reg(def3d({ id: "maze3d", tier: "plus", emoji: "🕯️", title: "هزارتوی تاریک ۳بعدی", titleEn: "Dark Maze 3D", desc: "با مشعل توی هزارتو بگرد؛ از سایه‌ها فرار کن!", descEn: "Explore the maze with a torch — escape the shadows!",
  how: "دیدِ اول‌شخص! انگشتِ سمت چپ = راه رفتن (هرچه بیشتر بکشی تندتر)، انگشتِ سمت راست = نگاه‌کردن. همه‌ی گوی‌های آبی 🔮 رو جمع کن تا درِ خروج باز بشه، بعد بدو بیرون. از «سایه‌ها» فرار کن؛ اگه بگیرنت تمومه! (کامپیوتر: W A S D + کشیدنِ ماوس یا کلیدهای ← →)", howEn: "First-person! Left thumb = walk (push further to run), right thumb = look. Collect all the blue orbs 🔮 to open the exit, then escape. Flee from the Shadows — if they catch you it's over! (PC: W A S D + mouse drag or ← →)" }, (G) => {
  const R = G.R, E = R.env, CELL = 3.4, WH = 3.4, TORCH_W = new Float32Array([2.3, 1.65, 1.0]), TORCH_R = new Float32Array([2.4, 1.1, 0.9]);
  let level, cw, N, g, px, pz, yaw, pitch, orbs, exit, exitOpen, mons, seen, lt, dead, deadT, ptrs, joy, miniEl, mctx, miniT, joyEl, knob, bob, flick, danger, bestD, startT, timeLeft, rage, orbsGot, lastSec, vibT;
  const idx = (i, j) => j * N + i, isW = (i, j) => i < 0 || j < 0 || i >= N || j >= N || g[idx(i, j)] === 1;
  const tileOf = (v) => Math.round(v / CELL);
  function genMaze(c) { const n = c * 2 + 1, m = new Uint8Array(n * n).fill(1), st = [[1, 1]]; m[n + 1] = 0; while (st.length) { const [x, y] = st[st.length - 1], nb = []; for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const nx = x + dx, ny = y + dy; if (nx > 0 && ny > 0 && nx < n - 1 && ny < n - 1 && m[ny * n + nx]) nb.push([nx, ny, dx, dy]); } if (!nb.length) { st.pop(); continue; } const [nx, ny, dx, dy] = nb[ri(0, nb.length - 1)]; m[(y + dy / 2) * n + (x + dx / 2)] = 0; m[ny * n + nx] = 0; st.push([nx, ny]); }
    for (let k = 0; k < c * c * 0.3; k++) { const x = ri(1, n - 2), y = ri(1, n - 2); if (m[y * n + x] && ((x % 2 === 1) !== (y % 2 === 1))) m[y * n + x] = 0; } return { m, n }; }
  function bfs(sx, sz, tx, tz) { const prev = new Int16Array(N * N).fill(-2), q = [idx(sx, sz)]; prev[q[0]] = -1; const goal = idx(tx, tz); for (let h = 0; h < q.length; h++) { const cur = q[h]; if (cur === goal) break; const cx = cur % N, cz = (cur / N) | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, nz = cz + dz; if (isW(nx, nz)) continue; const ni = idx(nx, nz); if (prev[ni] !== -2) continue; prev[ni] = cur; q.push(ni); } } if (prev[goal] === -2) return null; const path = []; let c = goal; while (c !== -1 && c !== idx(sx, sz)) { path.push([c % N, (c / N) | 0]); c = prev[c]; } return path.reverse(); }
  function newLevel() {
    cw = Math.min(12, 4 + level); const r = genMaze(cw); g = r.m; N = r.n; px = CELL; pz = CELL; yaw = isW(2, 1) ? Math.PI : Math.PI / 2; pitch = 0; seen = new Uint8Array(N * N); orbs = []; exitOpen = false; orbsGot = 0; rage = false; vibT = 0;
    const cells = []; for (let j = 1; j < N; j += 2) for (let i = 1; i < N; i += 2) if (Math.abs(i - 1) + Math.abs(j - 1) > 6) cells.push([i, j]);
    cells.sort(() => Math.random() - 0.5); const no = Math.min(3 + level, 8); for (let k = 0; k < no && k < cells.length; k++) orbs.push({ i: cells[k][0], j: cells[k][1], got: false });
    exit = { i: N - 2, j: N - 2 };
    mons = []; const nm = Math.min(3, 1 + Math.floor((level - 1) / 2)); for (let k = 0; k < nm; k++) { const c = cells[cells.length - 1 - k * 3] || [N - 2, N - 2]; mons.push({ x: c[0] * CELL, z: c[1] * CELL, path: null, pt: 0, wait: Math.max(5, 12 - level * 1.2) + k * 4, ti: c[0], tj: c[1], eye: 0, wander: 0 }); }
    timeLeft = 60 + cw * 14; startT = timeLeft; lastSec = -1; if (G.S) G.S.setMid("🔮 ۰/" + toFa(orbs.length));
  }
  function init() { level = 1; dead = false; deadT = 0; ptrs = {}; joy = [0, 0]; bob = 0; flick = 0; danger = 0; miniT = 0; newLevel(); }
  const wallAt = (x, z) => { const i = Math.floor(x / CELL + 0.5), j = Math.floor(z / CELL + 0.5); return isW(i, j); };
  function move(dx, dz) { const nx = px + dx; if (!(wallAt(nx - 0.5, pz - 0.5) || wallAt(nx + 0.5, pz - 0.5) || wallAt(nx - 0.5, pz + 0.5) || wallAt(nx + 0.5, pz + 0.5))) px = nx; const nz = pz + dz; if (!(wallAt(px - 0.5, nz - 0.5) || wallAt(px + 0.5, nz - 0.5) || wallAt(px - 0.5, nz + 0.5) || wallAt(px + 0.5, nz + 0.5))) pz = nz; }
  function caught() { if (dead) return; dead = true; deadT = 0; G.ts = 0.35; G.shake(1); G.flash(0.95); vib(120); }
  function mkUi() {
    joyEl = V.el("div", "g3-joy"); joyEl.style.display = "none"; joyEl.style.bottom = "auto"; knob = V.el("i"); joyEl.appendChild(knob); G.body.appendChild(joyEl);
    miniEl = V.el("canvas", "g3-mini"); miniEl.width = 96; miniEl.height = 96; miniEl.style.width = "96px"; miniEl.style.height = "96px"; miniEl.style.top = "40px"; G.body.appendChild(miniEl); mctx = miniEl.getContext("2d");
  }
  function drawMini() {
    if (!mctx) return; const S = 96, sz = S / N; mctx.clearRect(0, 0, S, S); mctx.fillStyle = "rgba(0,0,0,.5)"; mctx.fillRect(0, 0, S, S);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (!seen[idx(i, j)]) continue; mctx.fillStyle = g[idx(i, j)] ? "#4a4468" : "#16142a"; mctx.fillRect(i * sz, j * sz, sz + 0.5, sz + 0.5); }
    for (const o of orbs) if (!o.got && (seen[idx(o.i, o.j)] || Math.hypot(o.i - px / CELL, o.j - pz / CELL) < 6)) { mctx.fillStyle = "#4fd8ff"; mctx.fillRect(o.i * sz - 0.5, o.j * sz - 0.5, sz + 1, sz + 1); }
    if (exitOpen) { mctx.fillStyle = "#3dff8a"; mctx.fillRect(exit.i * sz - 1, exit.j * sz - 1, sz + 2, sz + 2); }
    const ax = px / CELL * sz + sz / 2 - sz / 2, az = pz / CELL * sz; mctx.fillStyle = "#ffd23e"; mctx.beginPath(); mctx.arc(ax + sz * 0.5, az + sz * 0.5, 2.4, 0, 6.3); mctx.fill(); mctx.strokeStyle = "#ffd23e"; mctx.beginPath(); mctx.moveTo(ax + sz * 0.5, az + sz * 0.5); mctx.lineTo(ax + sz * 0.5 + Math.sin(yaw) * 7, az + sz * 0.5 - Math.cos(yaw) * 7); mctx.stroke();
    for (const m of mons) if (m.wait <= 0 && Math.hypot(m.x - px, m.z - pz) < CELL * 5) { mctx.fillStyle = "#ff3a52"; mctx.fillRect(m.x / CELL * sz + 0.5, m.z / CELL * sz + 0.5, 3, 3); }
  }
  mkUi(); init();
  return {
    pscroll: () => 0,
    reset() { init(); G.S.setScore(0); G.S.setMid("🔮 ۰/" + toFa(orbs.length)); },
    idle(dt) { flick += dt; },
    update(dt, rdt) {
      flick += dt;
      if (dead) { deadT += rdt; if (deadT > 0.7) { G.ts = 1; G.S.over(G.S.score, t("مرحله: ", "Level: ") + toFa(level)); } return; }
      /* ورودی */
      let fwd = -joy[1], str = joy[0];
      if (G.keys.KeyW) fwd += 1; if (G.keys.KeyS) fwd -= 1; if (G.keys.KeyA) str -= 1; if (G.keys.KeyD) str += 1; if (G.keys.ArrowUp) fwd += 1; if (G.keys.ArrowDown) fwd -= 1;
      if (G.keys.ArrowLeft || G.keys.KeyQ) yaw -= 2.0 * dt; if (G.keys.ArrowRight || G.keys.KeyE) yaw += 2.0 * dt;
      const mag = Math.hypot(fwd, str), nm = mag > 1 ? mag : 1; fwd /= nm; str /= nm;
      const sprint = mag > 0.9 ? 1.35 : 1, sp = 4.0 * sprint;
      const sy = Math.sin(yaw), cy = Math.cos(yaw), vx = (sy * fwd + cy * str) * sp, vz = (-cy * fwd + sy * str) * sp;
      if (mag > 0.05) { move(vx * dt, 0); move(0, vz * dt); bob += dt * 9 * sprint; }
      const ti = tileOf(px), tj = tileOf(pz); for (let j = tj - 2; j <= tj + 2; j++) for (let i = ti - 2; i <= ti + 2; i++) if (i >= 0 && j >= 0 && i < N && j < N) seen[idx(i, j)] = 1;
      /* گوی‌ها و خروج */
      for (const o of orbs) if (!o.got && Math.hypot(o.i * CELL - px, o.j * CELL - pz) < 1.5) { o.got = true; orbsGot++; G.S.setScore(G.S.score + 100); G.pop("🔮 +۱۰۰", "#7fe3ff"); R.burst(o.i * CELL, 1.2, o.j * CELL, 22, 4, 0.7, 0.4, hex3("#6fd8ff"), 0); vib(10); G.S.setMid("🔮 " + toFa(orbsGot) + "/" + toFa(orbs.length)); if (orbsGot === orbs.length) { exitOpen = true; G.pop(t("درِ خروج باز شد! 🚪", "Exit unlocked! 🚪"), "#6dff9a"); G.flash(0.3); } }
      if (exitOpen && Math.hypot(exit.i * CELL - px, exit.j * CELL - pz) < 1.8) { const bonus = 300 + Math.floor(timeLeft) * 4; G.S.setScore(G.S.score + bonus); level++; G.pop(t("مرحله ", "Level ") + toFa(level) + " ✨  +" + toFa(bonus), "#ffd23e"); newLevel(); return; }
      timeLeft -= dt; if (timeLeft <= 0 && !rage) { rage = true; G.pop(t("سایه‌ها خشمگین شدن! 😈", "The shadows are enraged! 😈"), "#ff7a8a"); } const sec = Math.max(0, Math.ceil(timeLeft)); if (sec !== lastSec) { lastSec = sec; G.S.setMid("🔮 " + toFa(orbsGot) + "/" + toFa(orbs.length) + "  ⏱ " + toFa(sec)); }
      /* سایه‌ها */
      bestD = 999;
      for (const m of mons) {
        if (m.wait > 0) { m.wait -= dt; continue; }
        const mi = tileOf(m.x), mj = tileOf(m.z), d = Math.hypot(m.x - px, m.z - pz); bestD = Math.min(bestD, d);
        m.pt -= dt; if (m.pt <= 0) { m.pt = 0.4; if (d < CELL * (rage ? 99 : 9)) m.path = bfs(mi, mj, ti, tj); else if (!m.path || !m.path.length) { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => !isW(mi + dx, mj + dz)); const c = nb[ri(0, nb.length - 1)]; m.path = c ? [[mi + c[0], mj + c[1]]] : null; } }
        if (m.path && m.path.length) { const nx = m.path[0][0] * CELL, nz = m.path[0][1] * CELL, dx = nx - m.x, dz = nz - m.z, l = Math.hypot(dx, dz); const spd = (2.7 + level * 0.18) * (rage ? 1.5 : 1) * (d < CELL * 9 ? 1.12 : 0.8); if (l < 0.2) m.path.shift(); else { m.x += dx / l * spd * dt; m.z += dz / l * spd * dt; } }
        if (d < 1.0) caught();
      }
      danger = bestD < 10 ? 1 - bestD / 10 : 0; vibT -= dt; if (danger > 0.25 && vibT <= 0) { vibT = 0.9 - danger * 0.5; vib(15); }
      miniT -= dt; if (miniT <= 0) { miniT = 0.2; drawMini(); }
      G.S.setScore(G.S.score);
    },
    draw(R, G) {
      const dark = "#04030a"; E.top = hex3(dark); E.mid = hex3(dark); E.bot = hex3(dark); E.fog = hex3("#05040b"); E.fogD = 0.046; E.curve = 0; E.bend = 0; E.sunDisc = null;
      E.sun = [0.2, 1, 0.1]; E.sunCol = hex3("#15131f"); E.ambT = hex3("#2a2848"); E.ambB = hex3("#12102a");
      const fl = 1 + Math.sin(flick * 11) * 0.04 + Math.sin(flick * 23.7) * 0.03; const eyeY = 1.65 + Math.sin(bob) * 0.05;
      E.plR = 24 * fl * (1 - danger * 0.25); E.plp[0] = px; E.plp[1] = eyeY + 0.3; E.plp[2] = pz; E.plc = danger > 0.5 ? TORCH_R : TORCH_W;
      const cam = R.cam; cam.near = 0.08; cam.far = 120; cam.fov = 1.15; cam.x = px; cam.y = eyeY; cam.z = pz; const cp = Math.cos(pitch); cam.tx = px + Math.sin(yaw) * cp * 5; cam.ty = eyeY + Math.sin(pitch) * 5; cam.tz = pz - Math.cos(yaw) * cp * 5;
      const fx = Math.sin(yaw), fz = -Math.cos(yaw), ti = tileOf(px), tj = tileOf(pz), RR = 8;
      R.draw("plane", px, 0, pz, 40, 1, 40, 0, 0, 0, "#2a2838", { pat: CELL, patCol: "#3d3a5c", spec: 0.1 });
      R.draw("plane", px, WH, pz, 40, 1, 40, 0, 3.1416, 0, "#0e0d16", { spec: 0 });
      for (let j = tj - RR; j <= tj + RR; j++) for (let i = ti - RR; i <= ti + RR; i++) {
        if (i < 0 || j < 0 || i >= N || j >= N || !g[idx(i, j)]) continue;
        if (isW(i - 1, j) && isW(i + 1, j) && isW(i, j - 1) && isW(i, j + 1)) continue;
        const dx = i * CELL - px, dz = j * CELL - pz; if (dx * fx + dz * fz < -CELL * 1.6) continue;
        const v = ((i * 7 + j * 13) % 5) * 0.012; R.draw("box", i * CELL, WH / 2, j * CELL, CELL, WH, CELL, 0, 0, 0, hsl3(255 + ((i * 3 + j) % 4) * 6, 0.2, 0.36 + v), { spec: 0.04 });
      }
      for (const o of orbs) { if (o.got) continue; const y = 1.2 + Math.sin(G.t * 2.4 + o.i) * 0.2, x = o.i * CELL, z = o.j * CELL; R.draw("sphere", x, y, z, 0.7, 0.7, 0.7, 0, 0, 0, "#7fe3ff", { emis: hex3("#2a9ad0"), unlit: true }); R.draw("torus", x, y, z, 1.2, 1.2, 1.2, G.t * 1.5, 0.6, 0, "#9ff0ff", { unlit: true, emis: hex3("#7fe3ff") }); if (Math.random() < 0.15) R.emit(x + rnd(-0.3, 0.3), y, z + rnd(-0.3, 0.3), 0, 0.5, 0, 0.8, 0.28, 0.4, 0.8, 1, 0, 0); }
      { const x = exit.i * CELL, z = exit.j * CELL, c = exitOpen ? "#46ff9a" : "#6a2a3a"; bx(R, x, 0, z, 1.6, WH, 0.25, exitOpen ? "#46ff9a" : "#3a1a28", { emis: hex3(exitOpen ? "#1a9a50" : "#1a0a10"), unlit: exitOpen }); if (exitOpen) { R.draw("fat", x, 1.6, z, 3, 3, 3, 0, 0, G.t, "#7affb2", { unlit: true, alpha: 0.5 }); if (Math.random() < 0.4) R.emit(x + rnd(-0.6, 0.6), 0.2, z + rnd(-0.4, 0.4), 0, 2, 0, 1, 0.45, 0.3, 1, 0.55, 0, 0); } }
      for (const m of mons) { if (m.wait > 0) continue; const y = 1.7 + Math.sin(G.t * 3 + m.x) * 0.15, ang = Math.atan2(px - m.x, -(pz - m.z)) * 0 + Math.atan2(px - m.x, pz - m.z);
        R.draw("cone", m.x, y - 0.1, m.z, 1.5, 3.2, 1.5, 0, 0, 0, "#0a0910", { spec: 0.05 }); R.draw("sphere", m.x, y + 1.5, m.z, 0.95, 1.05, 0.95, 0, 0, 0, "#0e0c16", { spec: 0.05 });
        const ex = Math.sin(ang) * 0.38, ez = Math.cos(ang) * 0.38, sx2 = Math.cos(ang) * 0.2, sz2 = -Math.sin(ang) * 0.2; R.draw("lsphere", m.x + ex + sx2, y + 1.55, m.z + ez + sz2, 0.2, 0.14, 0.2, 0, 0, 0, "#ff2a3a", { unlit: true, emis: hex3("#ff2a3a") }); R.draw("lsphere", m.x + ex - sx2, y + 1.55, m.z + ez - sz2, 0.2, 0.14, 0.2, 0, 0, 0, "#ff2a3a", { unlit: true, emis: hex3("#ff2a3a") });
        if (Math.random() < 0.25) R.emit(m.x + rnd(-0.4, 0.4), y + rnd(-1, 1.5), m.z + rnd(-0.4, 0.4), 0, 0.4, 0, 0.8, 0.3, 0.6, 0.05, 0.1, 0, 0); }
    },
    down(x, y, e) { const id = e.pointerId, left = x < G.W * 0.46 && e.pointerType !== "mouse" || (e.pointerType === "mouse" && x < G.W * 0.3); const p = { type: left ? "move" : "look", sx: x, sy: y, x, y }; ptrs[id] = p; if (left) { joyEl.style.display = "block"; joyEl.style.left = (x - 56) + "px"; joyEl.style.top = (y - 56) + "px"; knob.style.transform = "translate(0,0)"; } },
    move(x, y, e) { const p = ptrs[e.pointerId]; if (!p) return; if (p.type === "move") { let dx = (x - p.sx) / 52, dy = (y - p.sy) / 52; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy[0] = dx; joy[1] = dy; knob.style.transform = "translate(" + dx * 34 + "px," + dy * 34 + "px)"; } else { yaw += (x - p.x) * 0.0062; pitch = clamp(pitch - (y - p.y) * 0.0042, -0.6, 0.6); p.x = x; p.y = y; } },
    up(x, y, e) { const p = ptrs[e.pointerId]; if (!p) return; if (p.type === "move") { joy[0] = 0; joy[1] = 0; joyEl.style.display = "none"; } delete ptrs[e.pointerId]; },
    key(e) { if (/^(Arrow|Key[WASDQE])/.test(e.code)) return true; },
    destroy() { try { joyEl.remove(); miniEl.remove(); } catch {} }
  };
}));
/* ===================== ۹) ناوِ جنگی ستاره‌ای ۳بعدی (Plus) ===================== */
V.reg(def3d({ id: "fighter3d", tier: "plus", emoji: "🚀", title: "نبرد کهکشانیِ ۳بعدی", titleEn: "Star Fighter 3D", desc: "ناوگان دشمن و غول آخرِ مرحله!", descEn: "Enemy fleets and a giant boss!",
  how: "با کشیدنِ انگشت ناو رو حرکت بده؛ تیرها خودکار شلیک می‌شن. دشمن‌ها رو بزن، از گلوله‌هاشون جا خالی بده و گوی‌های ⭐ رو بگیر تا تیرت قوی‌تر بشه. هر چند دقیقه یه غول مرحله میاد! ۳ جون داری.", howEn: "Drag to fly; you fire automatically. Shoot enemies, dodge their shots and grab ⭐ orbs to power up. A giant boss arrives every so often! You have 3 lives." }, (G) => {
  const R = G.R, E = R.env, stars = R.makeStars(700, 300);
  let px, py, tx, ty, vx, bul, en, eb, pups, rocks, lives, inv, fireT, power, time, spawnT, bossT, boss, dead, deadT, sx, sy, bx, by, kills, wave, roll, bossN, bFlash, planets;
  const LIM = { x: 13, y: 8 };
  function enemy(kind, x, y, z) { const hp = { scout: 1, wing: 1, gun: 5 }[kind]; return { kind, x, y, z, hp, ph: rnd(0, 6), fire: rnd(1, 2.2), hit: 0, bx: x, vz: kind === "gun" ? 22 : 36, stop: -62 - rnd(0, 20) }; }
  function spawnWave() {
    const r = Math.random(), hard = clamp(time / 140, 0, 1);
    if (r < 0.4) { const n = 3 + ri(0, 2), x0 = rnd(-9, 9), y0 = rnd(-5, 5); for (let i = 0; i < n; i++) en.push(enemy("wing", x0 + (i - (n - 1) / 2) * 3.2, y0 + Math.abs(i - (n - 1) / 2) * 1.6, -170 - Math.abs(i - (n - 1) / 2) * 4)); }
    else if (r < 0.75 - 0.1 * hard) { for (let i = 0; i < 2 + ri(0, 2); i++) en.push(enemy("scout", rnd(-LIM.x, LIM.x), rnd(-LIM.y, LIM.y), -170 - i * 18)); }
    else en.push(enemy("gun", rnd(-9, 9), rnd(-4, 5), -175));
  }
  function spawnBoss() { bossN++; boss = { x: 0, y: 1, z: -190, hp: 45 + bossN * 25, max: 45 + bossN * 25, ph: 0, fire: 2, hit: 0, arrive: true, spin: 0 }; G.pop("⚠ " + t("غول مرحله!", "BOSS!"), "#ff7a8a"); G.flash(0.4); }
  function hurt() { if (inv > 0 || dead) return; lives--; inv = 1.6; power = Math.max(1, power - 1); G.S.setLives(lives); G.shake(0.9); G.flash(0.85); vib(50); R.burst(px, py, -1, 30, 9, 0.8, 0.5, hex3("#ff8a4a"), 3); if (lives <= 0) { dead = true; deadT = 0; G.ts = 0.35; R.burst(px, py, 0, 70, 14, 1.2, 0.8, hex3("#ffd23e"), 4); } }
  function boom(x, y, z, big) { R.burst(x, y, z, big ? 70 : 20, big ? 14 : 8, big ? 1.2 : 0.7, big ? 0.9 : 0.5, hex3("#ffa24a"), 0); R.burst(x, y, z, big ? 40 : 10, big ? 9 : 6, 0.6, big ? 0.6 : 0.35, hex3("#fff1c8"), 0); }
  function hit(e, dmg) { e.hp -= dmg; e.hit = 0.08; return e.hp <= 0; }
  function init() { px = 0; py = -2; tx = 0; ty = -2; vx = 0; bul = []; en = []; eb = []; pups = []; rocks = []; lives = 3; inv = 0; fireT = 0; power = 1; time = 0; spawnT = 1.0; bossT = 52; boss = null; dead = false; deadT = 0; sx = null; kills = 0; wave = 0; roll = 0; bossN = 0; bFlash = 0;
    planets = [{ x: 60, y: 22, z: -260, s: 70, c: "#d9774a", e: "#4a1d0a" }, { x: -80, y: -20, z: -330, s: 120, c: "#4a6fd0", e: "#101d50" }];
    for (let i = 0; i < 14; i++) rocks.push({ x: rnd(-60, 60), y: rnd(-30, 30), z: -rnd(10, 230), s: rnd(1.5, 6), a: rnd(0, 6), k: ri(1, 3) }); }
  function shoot() { const p = power; const mk = (x, vx2) => bul.push({ x: px + x, y: py, z: -2, px: px + x, py: py, pz: -2, vx: vx2, vy: 0, vz: -150, life: 1.3, d: 1 }); if (p === 1) mk(0, 0); else if (p === 2) { mk(-0.9, 0); mk(0.9, 0); } else { mk(0, 0); mk(-1.0, -6); mk(1.0, 6); if (p >= 4) { mk(-1.6, -14); mk(1.6, 14); } } }
  function segHit(b, cx, cy, cz, r) { const dx = b.x - b.px, dy = b.y - b.py, dz = b.z - b.pz, fx = b.px - cx, fy = b.py - cy, fz = b.pz - cz; const a = dx * dx + dy * dy + dz * dz || 1e-6; let k = -(fx * dx + fy * dy + fz * dz) / a; k = clamp(k, 0, 1); const qx = fx + dx * k, qy = fy + dy * k, qz = fz + dz * k; return qx * qx + qy * qy + qz * qz <= r * r; }
  const ebFire = (x, y, z, aim, sp) => { let dx = 0, dy = 0, dz = 1; if (aim) { dx = px - x; dy = py - y; dz = 0 - z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; } eb.push({ x, y, z, vx: dx * sp, vy: dy * sp, vz: dz * sp }); };
  init();
  return {
    pscroll: () => 0,
    reset() { init(); G.S.setScore(0); G.S.setLives(3); G.S.setMid(""); },
    idle(dt) { roll += dt; },
    update(dt, rdt) {
      time += dt; if (dead) { deadT += rdt; if (deadT > 0.8) { G.ts = 1; G.S.over(G.S.score, t("انهدام: ", "Kills: ") + toFa(kills)); } }
      inv = Math.max(0, inv - dt); bFlash = Math.max(0, bFlash - dt);
      if (G.keys.ArrowLeft || G.keys.KeyA) tx -= 20 * dt; if (G.keys.ArrowRight || G.keys.KeyD) tx += 20 * dt; if (G.keys.ArrowUp || G.keys.KeyW) ty += 14 * dt; if (G.keys.ArrowDown || G.keys.KeyS) ty -= 14 * dt;
      tx = clamp(tx, -LIM.x, LIM.x); ty = clamp(ty, -LIM.y, LIM.y); const ox = px; px = damp(px, tx, 9, dt); py = damp(py, ty, 9, dt); vx = (px - ox) / Math.max(dt, 0.001); roll = damp(roll, clamp(-vx * 0.05, -0.8, 0.8), 8, dt);
      if (!dead) { fireT -= dt; if (fireT <= 0) { fireT = 0.14; shoot(); } }
      spawnT -= dt; if (spawnT <= 0 && !dead && !(boss && boss.arrive === false && en.length > 5)) { spawnT = Math.max(1.0, 3.2 - time * 0.012); spawnWave(); }
      bossT -= dt; if (bossT <= 0 && !boss && !dead) { bossT = 70; spawnBoss(); }
      for (let i = 0; i < rocks.length; i++) { const r = rocks[i]; r.z += 22 * dt; r.a += dt * 0.3; if (r.z > 14) { r.z -= 240; r.x = rnd(-60, 60); r.y = rnd(-30, 30); } }
      for (let i = bul.length - 1; i >= 0; i--) { const b = bul[i]; b.px = b.x; b.py = b.y; b.pz = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt; let used = b.life <= 0;
        if (!used) for (let j = en.length - 1; j >= 0 && !used; j--) { const e = en[j], r = e.kind === "gun" ? 2.3 : 1.6; if (segHit(b, e.x, e.y, e.z, r)) { used = true; R.burst(b.x, b.y, b.z, 4, 5, 0.25, 0.3, hex3("#ffe9a0"), 0); if (hit(e, 1)) { boom(e.x, e.y, e.z, e.kind === "gun"); kills++; G.S.setScore(G.S.score + (e.kind === "gun" ? 60 : e.kind === "wing" ? 15 : 10)); if (e.kind === "gun" || Math.random() < 0.07) pups.push({ x: e.x, y: e.y, z: e.z, a: 0 }); en.splice(j, 1); vib(4); } } }
        if (!used && boss && segHit(b, boss.x, boss.y, boss.z, 9)) { used = true; R.burst(b.x, b.y, b.z, 4, 6, 0.3, 0.4, hex3("#ffb0e0"), 0); if (hit(boss, 1)) { boom(boss.x, boss.y, boss.z, true); G.shake(1); G.S.setScore(G.S.score + 1000 + bossN * 250); G.pop("🏆 +" + toFa(1000 + bossN * 250), "#ffd23e"); for (let k = 0; k < 3; k++) pups.push({ x: boss.x + rnd(-6, 6), y: boss.y + rnd(-3, 3), z: boss.z, a: 0 }); boss = null; eb.length = 0; bFlash = 0.8; G.flash(0.7); } }
        for (let j = eb.length - 1; j >= 0 && !used; j--) { const o = eb[j]; if (Math.abs(o.z - b.z) < 3 && Math.hypot(o.x - b.x, o.y - b.y) < 0.9 && o.kill) { used = true; eb.splice(j, 1); } }
        if (used) bul.splice(i, 1); }
      for (let i = en.length - 1; i >= 0; i--) { const e = en[i]; e.ph += dt; e.hit = Math.max(0, e.hit - dt);
        if (e.kind === "scout") { e.z += e.vz * dt; e.x += Math.sin(e.ph * 2.2) * 6 * dt; e.y += (py - e.y) * 0.4 * dt; }
        else if (e.kind === "wing") { e.z += e.vz * dt * 0.8; e.x = e.bx + Math.sin(e.ph * 1.5) * 3; }
        else { if (e.z < e.stop) e.z += e.vz * dt; else { e.x += Math.sin(e.ph * 0.9) * 8 * dt; e.fire -= dt; if (e.fire <= 0 && !dead) { e.fire = rnd(1.0, 1.7); ebFire(e.x, e.y, e.z, true, 40); } } }
        if (!dead && e.z > -2.2 && e.z < 2 && Math.hypot(e.x - px, e.y - py) < 2.2) { boom(e.x, e.y, e.z, false); en.splice(i, 1); hurt(); continue; }
        if (e.z > 16) en.splice(i, 1); }
      if (boss) { boss.ph += dt; boss.hit = Math.max(0, boss.hit - dt); boss.spin += dt; if (boss.arrive) { boss.z += 38 * dt; if (boss.z >= -58) { boss.z = -58; boss.arrive = false; } } else { boss.x = Math.sin(boss.ph * 0.55) * 11; boss.y = 2 + Math.sin(boss.ph * 0.8) * 3.5; boss.fire -= dt; if (boss.fire <= 0 && !dead) { const phase = boss.hp < boss.max * 0.5 ? 2 : 1; boss.fire = phase === 2 ? 0.9 : 1.4; if (phase === 2) for (let k = -2; k <= 2; k++) { const a = k * 0.22; eb.push({ x: boss.x, y: boss.y, z: boss.z + 4, vx: Math.sin(a) * 34 + (px - boss.x) * 0.15, vy: (py - boss.y) * 0.25, vz: 34, kill: false }); } else { ebFire(boss.x - 4, boss.y, boss.z + 4, true, 38); ebFire(boss.x + 4, boss.y, boss.z + 4, true, 38); } } } }
      for (let i = eb.length - 1; i >= 0; i--) { const o = eb[i]; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (!dead && o.z > -1.6 && o.z < 1.6 && Math.hypot(o.x - px, o.y - py) < 1.5) { eb.splice(i, 1); hurt(); continue; } if (o.z > 12 || Math.abs(o.x) > 60) eb.splice(i, 1); }
      for (let i = pups.length - 1; i >= 0; i--) { const p = pups[i]; p.z += 16 * dt; p.a += dt * 3; if (!dead && Math.abs(p.z) < 2.2 && Math.hypot(p.x - px, p.y - py) < 2.4) { pups.splice(i, 1); if (power < 4) { power++; G.pop("⭐ " + t("قدرت تیر +۱", "Power up!"), "#ffe38a"); } else { G.S.setScore(G.S.score + 50); G.pop("+۵۰", "#ffe38a"); } if (lives < 3 && Math.random() < 0.3) { lives++; G.S.setLives(lives); } vib(10); continue; } if (p.z > 12) pups.splice(i, 1); }
      if (!dead && Math.random() < 0.7) R.emit(px + rnd(-0.15, 0.15), py + 0.05, 1.7, rnd(-0.2, 0.2), rnd(-0.2, 0.2), 5, 0.3, 0.5, 0.4, 0.7, 1, 0, 1);
      G.S.setMid(boss ? "👾 " + toFa(Math.max(0, Math.ceil(boss.hp / boss.max * 100))) + "٪" : "");
    },
    draw(R, G) {
      E.top = hex3("#02030c"); E.mid = hex3("#160a3a"); E.bot = hex3("#341a60"); E.fog = hex3("#160c30"); E.fogD = 0.0024; E.curve = 0; E.bend = 0;
      E.sun = [0.5, 0.5, 0.7]; E.sunCol = hex3("#fff0dc"); E.ambT = hex3("#7a6ab8"); E.ambB = hex3("#241c3c"); E.sunDisc = { dir: [-0.4, 0.28, -1], col: hex3("#ffd9a8"), size: 0.5 };
      const cam = R.cam; cam.fov = 1.0; cam.x = px * 0.55; cam.y = py * 0.5 + 3.2; cam.z = 12.5; cam.tx = px * 0.45; cam.ty = py * 0.5 + 1.4; cam.tz = -30;
      R.drawStars(stars);
      for (const p of planets) R.draw("sphere", p.x, p.y, p.z, p.s, p.s, p.s, G.t * 0.01, 0.3, 0, p.c, { spec: 0.2, emis: hex3(p.e) });
      for (let i = 0; i < rocks.length; i++) { const r = rocks[i]; R.draw("rock" + r.k, r.x, r.y, r.z, r.s, r.s, r.s, r.a, r.a * 0.7, 0, "#6f6670", { spec: 0.1 }); }
      for (let i = 0; i < pups.length; i++) { const p = pups[i]; R.draw("box", p.x, p.y, p.z, 1.3, 1.3, 1.3, p.a, p.a * 0.6, 0, "#ffd23e", { emis: hex3("#7a5a00"), unlit: true }); R.draw("box", p.x, p.y, p.z, 1.8, 1.8, 1.8, -p.a, 0.4, 0, "#ffe38a", { unlit: true, alpha: 0.3 }); }
      for (let i = 0; i < en.length; i++) { const e = en[i], em = e.hit > 0 ? hex3("#ffffff") : hex3(e.kind === "gun" ? "#4a0a0a" : "#3a0a22");
        if (e.kind === "gun") { R.draw("sphere", e.x, e.y, e.z, 3.6, 1.6, 4.6, 0, 0, 0, "#7a2330", { spec: 0.6, emis: em }); R.draw("box", e.x, e.y, e.z, 6.4, 0.18, 1.8, 0, 0, 0, "#3a1018", { emis: em }); R.draw("sphere", e.x, e.y + 0.7, e.z + 0.2, 1.3, 1.0, 1.4, 0, 0, 0, "#ff3a52", { unlit: true }); }
        else { const w = e.kind === "wing" ? 1 : 0.9; R.draw("sphere", e.x, e.y, e.z, 1.5 * w, 0.8, 3.0 * w, 0, 0, Math.sin(e.ph * 2) * 0.3, "#8a1a3a", { spec: 0.7, emis: em }); R.draw("box", e.x, e.y, e.z + 0.2, 3.6 * w, 0.12, 1.0, 0, 0, Math.sin(e.ph * 2) * 0.3, "#c42a58", { emis: em }); R.draw("lsphere", e.x, e.y + 0.2, e.z - 1.2, 0.5, 0.3, 0.5, 0, 0, 0, "#ff5a8a", { unlit: true }); } }
      if (boss) { const b = boss, em = b.hit > 0 ? hex3("#ffffff") : hex3("#2a0a3a"); R.draw("sphere", b.x, b.y, b.z, 11, 5, 14, 0, 0, 0, "#5a2a8a", { spec: 0.7, emis: em }); R.draw("box", b.x, b.y, b.z + 1, 26, 0.5, 4, 0, 0, Math.sin(b.ph) * 0.05, "#3a1a5a", { emis: em, spec: 0.5 }); R.draw("sphere", b.x, b.y + 1.5, b.z - 4, 4.2, 3.2, 4.4, 0, 0, 0, "#ff4fd8", { unlit: true, alpha: 0.95 }); for (const s of [-1, 1]) { R.draw("cyl", b.x + s * 9, b.y, b.z - 2, 1.6, 6, 1.6, 0, 1.5708, 0, "#2a1a3a", { spec: 0.6 }); R.draw("sphere", b.x + s * 9, b.y, b.z - 5.2, 1.4, 1.4, 1.4, 0, 0, 0, "#ff7ad8", { unlit: true }); R.draw("torus", b.x + s * 5, b.y - 0.5, b.z, 5, 5, 5, b.spin * s, 0, 0, "#c88cff", { unlit: true, alpha: 0.5 }); } }
      R.glowMode(true);
      for (let i = 0; i < eb.length; i++) { const o = eb[i]; R.draw("sphere", o.x, o.y, o.z, 1.4, 1.4, 1.4, 0, 0, 0, "#ff5a3a", { unlit: true, alpha: 0.95 }); R.draw("sphere", o.x, o.y, o.z, 2.5, 2.5, 2.5, 0, 0, 0, "#ff5a3a", { unlit: true, alpha: 0.28 }); }
      for (let i = 0; i < bul.length; i++) { const b = bul[i]; R.draw("box", b.x, b.y, b.z, 0.2, 0.2, 3.6, 0, 0, 0, power >= 3 ? "#7affc8" : "#7ffff0", { unlit: true, alpha: 0.95 }); }
      R.glowMode(false);
      const bl = inv > 0 && Math.floor(G.t * 14) % 2 === 0; if (!dead && !bl) {
        const cr = Math.cos(roll), sr = Math.sin(roll), K = 0.72, part = (ox, oy, oz, sx2, sy2, sz2, mesh, col, o) => R.draw(mesh, px + (ox * cr - oy * sr) * K, py + (ox * sr + oy * cr) * K, oz * K, sx2 * K, sy2 * K, sz2 * K, -vx * 0.01, 0, roll, col, o);
        part(0, 0, 0, 1.0, 0.7, 4.0, "sphere", "#e8efff", { spec: 1 }); part(0, 0.35, -0.7, 0.62, 0.4, 1.4, "sphere", "#2de2c8", { spec: 1, emis: hex3("#03352c") });
        part(0, -0.1, 0.6, 5.6, 0.1, 1.9, "box", "#cfd8f6", { spec: 0.8 }); part(0, -0.05, 0.9, 5.6, 0.05, 0.4, "box", "#ff5a8a", { emis: hex3("#4a0a22") });
        part(-2.6, 0, 0.5, 0.4, 0.5, 2.0, "sphere", "#b9c6f0", { spec: 0.9 }); part(2.6, 0, 0.5, 0.4, 0.5, 2.0, "sphere", "#b9c6f0", { spec: 0.9 });
        part(0, 0.7, 1.5, 0.1, 1.1, 1.0, "box", "#ffc857", { emis: hex3("#4a3000") }); part(-0.45, 0, 2.1, 0.5, 0.45, 0.4, "sphere", "#7acfff", { unlit: true }); part(0.45, 0, 2.1, 0.5, 0.45, 0.4, "sphere", "#7acfff", { unlit: true });
      }
      if (bFlash > 0) { R.glowMode(true); R.inner(true); R.draw("sphere", 0, 0, -30, 130 * (1 - bFlash), 130 * (1 - bFlash), 130 * (1 - bFlash), 0, 0, 0, "#ffd0f0", { unlit: true, alpha: bFlash * 0.4 }); R.inner(false); R.glowMode(false); }
    },
    down(x, y) { sx = x; sy = y; bx = tx; by = ty; },
    move(x, y) { if (sx == null) return; tx = clamp(bx + (x - sx) / G.W * 34, -LIM.x, LIM.x); ty = clamp(by - (y - sy) / G.H * 20, -LIM.y, LIM.y); },
    up() { sx = null; },
    key(e) { if (/^(Arrow|Key[WASD])/.test(e.code)) return true; }
  };
}));
/* ===================== سفینه‌ی مشترک (بدنه‌ی آیرودینامیک، کابین شیشه‌ای، بال دلتا، موتورهای دوقلو) ===================== */
function drawShip(R, G, x, y, z, bank, o) {
  o = o || {}; const k = o.s || 1, hull = o.hull || "#e6ebfa", acc = o.acc || "#ff5a8a", glass = o.glass || "#2de2c8", gl = o.glow || "#8ad8ff", cr = Math.cos(bank), sr = Math.sin(bank);
  const P = (m, ox, oy, oz, sx, sy, sz, col, op, rx) => R.draw(m, x + (ox * cr - oy * sr) * k, y + (ox * sr + oy * cr) * k, z + oz * k, sx * k, sy * k, sz * k, 0, rx || 0, bank, col, op);
  P("sphere", 0, 0, 0.2, 0.7, 0.44, 2.3, hull, { spec: 0.95 });
  P("cone", 0, -0.01, -1.35, 0.36, 1.0, 0.36, hull, { spec: 0.95 }, -Math.PI / 2);
  P("sphere", 0, 0.2, -0.3, 0.38, 0.3, 1.0, glass, { spec: 1, emis: hex3("#04403a") });
  P("box", 0, 0.1, 0.55, 0.12, 0.05, 1.3, acc, { spec: 0.6 });
  for (const s of [-1, 1]) {
    P("wedge", s * 0.72, -0.04, 0.5, 0.95, 0.08, 1.35, hull, { spec: 0.8 });
    P("box", s * 1.18, 0.1, 0.85, 0.06, 0.36, 0.5, acc, { spec: 0.6, emis: hex3("#3a0a1a") });
    P("cyl", s * 0.34, -0.02, 1.0, 0.3, 0.55, 0.3, "#2a3050", { spec: 0.95 }, Math.PI / 2);
    P("lsphere", s * 0.34, -0.02, 1.32, 0.3, 0.3, 0.2, gl, { unlit: true });
    P("lsphere", s * 1.2, 0.0, 0.3, 0.09, 0.09, 0.09, s < 0 ? "#ff3a3a" : "#3aff7a", { unlit: true });
  }
  P("wedge", 0, 0.42, 1.0, 0.07, 0.6, 0.65, acc, { spec: 0.6 });
}
/* ===================== ابزار مشترک بازی‌های تازه: کشیدنِ نسبی (انگشت روی ناو را نمی‌پوشاند) ===================== */
function dragger(G, get, set, kx, ky) {
  let s = null;
  return {
    down(x, y) { const p = get(); s = { x, y, px: p[0], py: p[1] }; },
    move(x, y) { if (!s) return; set(s.px + (x - s.x) / G.W * kx(), s.py - (y - s.y) / G.H * ky()); },
    up() { s = null; }
  };
}
/* رسمِ نیمه‌شفافِ واقعی */
const ghost = (R, ...a) => { R.alphaMode(true); R.draw(...a); R.alphaMode(false); };
const halfW = (R, G, d) => Math.tan(R.cam.fov / 2) * (G.W / G.H) * d;
const C_FIRE = hex3("#ff8a3a"), C_GOLD = hex3("#ffd23e"), C_CYAN = hex3("#6ff7ff"), C_WHITE = hex3("#ffffff"), C_PINK = hex3("#ff5ad8");

/* ===================== طوفان شهاب (رایگان) — فقط جاخالی؛ هرچه نزدیک‌تر رد شوی امتیاز بیشتر ===================== */
V.reg(def3d({ id: "dodge", tier: "free", emoji: "☄️", title: "طوفان شهاب", titleEn: "Meteor Storm", desc: "از دلِ طوفانِ آتشین رد شو!", descEn: "Blaze through the fiery storm!",
  how: "انگشتت رو هرجای صفحه بکش تا ناو حرکت کنه. از شهاب‌ها جاخالی بده؛ اگه خیلی نزدیک رد بشی «لبِ مرزی» می‌گیری و ضریب امتیازت بالا می‌ره. 🟡 کریستال امتیاز، 🔵 سپر، 🟣 آهسته‌کننده‌ی زمان. ۳ سپر داری.",
  howEn: "Drag anywhere to fly. Dodge the meteors; skim close to one for a near-miss multiplier. Gold = points, blue = shield, purple = slow-motion. You have 3 shields." }, (G) => {
  const R = G.R, E = R.env, stars = R.makeStars(500, 300), D = 14;
  let px, py, tx, ty, rocks, items, time, spawnT, itemT, waveT, lives, inv, combo, comboT, slow, dead, deadT, bank, speed;
  const lim = () => [clamp(halfW(R, G, D) - 0.5, 3.2, 8), 5.2];
  function init() { px = 0; py = -2; tx = 0; ty = -2; rocks = []; items = []; time = 0; spawnT = 0.5; itemT = 3; waveT = 16; lives = 3; inv = 0; combo = 1; comboT = 0; slow = 0; dead = false; deadT = 0; bank = 0; speed = 34; }
  function rock(x, y, z, r, vx, vy) { rocks.push({ x, y, z, r, vx: vx || 0, vy: vy || 0, a: rnd(0, 6), k: ri(1, 3), passed: false }); }
  function spawn() { const L = lim(), aimed = Math.random() < 0.34; const x = aimed ? px + rnd(-0.8, 0.8) : rnd(-L[0] - 2, L[0] + 2), y = aimed ? py + rnd(-0.8, 0.8) : rnd(-L[1] - 1, L[1] + 1); rock(x, y, -130, rnd(0.7, 1.5), aimed ? 0 : rnd(-1, 1), aimed ? 0 : rnd(-0.6, 0.6)); }
  /* موج: دیواری از شهاب با یک شکافِ همیشه قابل‌عبور */
  function wave() { const L = lim(), gx = rnd(-L[0] + 1.2, L[0] - 1.2), gy = rnd(-3, 3); for (let x = -L[0] - 1; x <= L[0] + 1; x += 2.3) for (let y = -5.4; y <= 5.5; y += 2.7) if (Math.hypot(x - gx, y - gy) > 2.9) rock(x + rnd(-0.2, 0.2), y + rnd(-0.2, 0.2), -135, 1.0); for (let i = 0; i < 4; i++) items.push({ k: "gem", x: gx, y: gy, z: -135 - i * 5 }); G.pop("⚠ " + t("دیوار شهابی — شکاف رو پیدا کن!", "Meteor wall — find the gap!"), "#ffb06a"); }
  function hurt() { if (inv > 0 || dead) return; lives--; inv = 1.5; combo = 1; G.S.setLives(lives); G.shake(1); G.flash(0.85); vib(60); R.burst(px, py, 0, 40, 10, 0.8, 0.5, C_FIRE, 2); if (lives <= 0) { dead = true; deadT = 0; G.ts = 0.35; R.burst(px, py, 0, 90, 14, 1.3, 0.8, C_GOLD, 3); } }
  init();
  const drag = dragger(G, () => [tx, ty], (x, y) => { const L = lim(); tx = clamp(x, -L[0], L[0]); ty = clamp(y, -L[1], L[1]); }, () => lim()[0] * 3, () => lim()[1] * 2.8);
  if (window.__G3_DEBUG) G.dbg = { rocks: () => rocks, pos: () => [px, py], set: (x, y) => { tx = x; ty = y; }, lim, speed: () => speed };
  return {
    pscroll: () => speed,
    reset() { init(); G.S.setScore(0); G.S.setLives(3); G.S.setMid(""); },
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 0.9) { G.ts = 1; G.S.over(G.S.score, t("دوام: ", "Survived: ") + toFa(Math.floor(time)) + t(" ثانیه", " s")); } return; }
      time += dt; inv = Math.max(0, inv - dt); slow = Math.max(0, slow - dt); comboT -= dt; if (comboT <= 0) combo = 1;
      const L = lim();
      if (G.keys.ArrowLeft || G.keys.KeyA) tx = clamp(tx - 12 * dt, -L[0], L[0]); if (G.keys.ArrowRight || G.keys.KeyD) tx = clamp(tx + 12 * dt, -L[0], L[0]); if (G.keys.ArrowUp || G.keys.KeyW) ty = clamp(ty + 12 * dt, -L[1], L[1]); if (G.keys.ArrowDown || G.keys.KeyS) ty = clamp(ty - 12 * dt, -L[1], L[1]);
      const ox = px; px = damp(px, tx, 13, dt); py = damp(py, ty, 13, dt); bank = damp(bank, clamp(-(px - ox) / Math.max(dt, 0.001) * 0.07, -0.9, 0.9), 9, dt);
      speed = Math.min(78, 34 + time * 0.55) * (slow > 0 ? 0.55 : 1);
      spawnT -= dt; if (spawnT <= 0) { spawnT = Math.max(0.17, 0.5 - time * 0.004) * (slow > 0 ? 1.8 : 1); spawn(); }
      itemT -= dt; if (itemT <= 0) { itemT = rnd(1.6, 2.8); const r = Math.random(); items.push({ k: r < 0.72 ? "gem" : r < 0.86 ? "shield" : "slow", x: rnd(-L[0], L[0]), y: rnd(-4, 4), z: -100 }); }
      waveT -= dt; if (waveT <= 0) { waveT = 17; spawnT = 1.3; wave(); }
     
      for (let i = rocks.length - 1; i >= 0; i--) { const o = rocks[i], pz = o.z; o.z += speed * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += dt * 1.5;
        if (o.z > -60 && o.z < 6 && Math.random() < 0.5) R.emit(o.x + rnd(-0.4, 0.4) * o.r, o.y + rnd(-0.4, 0.4) * o.r, o.z - o.r, 0, 0, -speed * 0.75, 0.3, o.r * 1.1, 1, 0.45, 0.15, 0, 0);
        if (!o.passed && pz < 0 && o.z >= 0) { o.passed = true; const d = Math.hypot(o.x - px, o.y - py) - o.r;
          if (d < 0.45) { if (inv <= 0) { R.burst(o.x, o.y, 0, 25, 8, 0.6, 0.45, C_FIRE, 0); rocks.splice(i, 1); hurt(); continue; } }
          else if (d < 1.5) { combo = Math.min(8, combo + 1); comboT = 3.5; G.S.setScore(G.S.score + 5 * combo); if (combo === 3 || combo === 5 || combo === 8) G.pop(t("لبِ مرزی ×", "Near miss ×") + toFa(combo), "#7ffff0"); vib(8); } }
        if (o.z > 14) rocks.splice(i, 1); }
      for (let i = items.length - 1; i >= 0; i--) { const o = items[i], pz = o.z; o.z += speed * dt;
        if (pz < 0.8 && o.z >= -0.8 && Math.hypot(o.x - px, o.y - py) < 1.5) { if (o.k === "gem") { G.S.setScore(G.S.score + 10 * combo); R.burst(px, py, 0, 12, 6, 0.4, 0.3, C_GOLD, 0); } else if (o.k === "shield") { lives = Math.min(4, lives + 1); G.S.setLives(lives); G.pop("🛡 " + t("سپر +۱", "Shield +1"), "#9ff2ff"); } else { slow = 4; G.pop("⏳ " + t("زمان آهسته شد", "Slow motion"), "#d6a8ff"); } vib(12); items.splice(i, 1); continue; }
        if (o.z > 14) items.splice(i, 1); }
      bank = clamp(bank, -0.9, 0.9);
      if (Math.floor(time * 6) !== Math.floor((time - dt) * 6)) G.S.setScore(G.S.score + 1);
      G.S.setMid(combo > 1 ? "🔥×" + toFa(combo) : slow > 0 ? "⏳" : "");
      R.emit(px + rnd(-0.15, 0.15), py, 0.9, 0, 0, -speed + 16, 0.28, 0.55, 0.3, 0.75, 1, 0, 0);
      R.emit(rnd(-14, 14), rnd(-11, 11), -70, 0, 0, speed * 0.6, 1.1, 0.16, 0.7, 0.75, 1, 0, 0);
    },
    draw(R, G) {
      E.top = hex3("#0a0212"); E.mid = hex3("#3a0c2e"); E.bot = hex3("#7a2418"); E.fog = hex3("#2a0a20"); E.fogD = 0.0085; E.curve = 0; E.bend = 0;
      E.sun = [-0.3, 0.5, 0.75]; E.sunCol = hex3("#ffd0a0"); E.ambT = hex3("#8a6ab0"); E.ambB = hex3("#4a1810"); E.sunDisc = { dir: [0.25, 0.2, -1], col: hex3("#ff9a5a"), size: 0.6 };
      const cam = R.cam; cam.fov = 1.05 + (speed - 34) * 0.003; cam.x = px * 0.18; cam.y = 1.2 + py * 0.18; cam.z = D; cam.tx = px * 0.1; cam.ty = py * 0.1; cam.tz = -10;
      R.drawStars(stars);
      for (const o of rocks) { R.draw("rock" + o.k, o.x, o.y, o.z, o.r * 2, o.r * 2, o.r * 2, o.a, o.a * 0.7, 0, "#8a5a48", { spec: 0.1, emis: hex3("#3a1204") }); }
      for (const o of items) { const c = o.k === "gem" ? "#ffd23e" : o.k === "shield" ? "#4fd8ff" : "#c06aff"; R.draw("box", o.x, o.y, o.z, 0.75, 0.75, 0.75, G.t * 3, 0.7, 0.7, c, { unlit: true }); ghost(R, "fat", o.x, o.y, o.z, 1.8, 1.8, 1.8, 0, 0, G.t, c, { unlit: true, alpha: 0.55 }); }
      if (!dead && !(inv > 0 && Math.floor(G.t * 14) % 2)) {
        drawShip(R, G, px, py, 0, bank, { s: 1.05 });
        if (lives > 1) ghost(R, "torus", px, py, 0, 2.7, 2.7, 2.7, 0, 0, G.t, "#4fd8ff", { unlit: true, alpha: 0.18 * (lives - 1) });
      }
    },
    down: drag.down, move: drag.move, up: drag.up,
    key(e) { if (/^(Arrow|Key[WASD])/.test(e.code)) return true; }
  };
}));

/* ===================== تونل الماس (Start) — دورِ تونل بچرخ و از شکاف‌ها رد شو ===================== */
V.reg(def3d({ id: "tunnel", tier: "start", emoji: "🌀", title: "تونل الماس", titleEn: "Diamond Tunnel", desc: "با سرعتِ سرسام‌آور دورِ تونل بچرخ!", descEn: "Spin round a tunnel at insane speed!",
  how: "انگشتت رو چپ و راست بکش تا دورِ دیواره‌ی تونل بچرخی. از دیوارهای قرمز رد نشو، از شکاف‌ها بگذر. 💎 الماس‌ها رو پشت‌سرهم بگیر تا «اوردرایو» فعال بشه و دیوارها رو خرد کنی! ۳ جون داری.",
  howEn: "Drag left/right to roll around the tunnel wall. Avoid the red walls and slip through the gaps. Chain 💎 diamonds to trigger Overdrive and smash walls! 3 lives." }, (G) => {
  const R = G.R, E = R.env, N = 12, SEG = Math.PI * 2 / N, RAD = 5;
  let ang, tang, gates, gems, time, dist, speed, nextZ, lives, inv, charge, drive, dead, deadT, lastGap, sx, base;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function addGate(z) {
    const hard = clamp(time / 90, 0, 1), gw = hard < 0.35 ? 5 : hard < 0.7 ? 4 : 3;
    /* شکافِ بعدی همیشه در دسترس است (حداکثر ۴ قطاع جابه‌جایی) */
    const g0 = (lastGap + ri(-4, 4) + N) % N; lastGap = g0;
    const open = []; for (let i = 0; i < gw; i++) open.push((g0 + i - (gw >> 1) + N) % N);
    const spin = time > 30 && Math.random() < 0.3 ? (Math.random() < 0.5 ? -0.35 : 0.35) : 0;
    gates.push({ z, open, rot: 0, spin, done: false, broken: false });
    const ga = (g0 + (gw % 2 ? 0.5 : 0)) * SEG; for (let i = 1; i <= 3; i++) gems.push({ z: z + i * 4.5, a: ga, got: false });
  }
  function init() { ang = 0; tang = 0; gates = []; gems = []; time = 0; dist = 0; speed = 24; nextZ = -55; lives = 3; inv = 0; charge = 0; drive = 0; dead = false; deadT = 0; lastGap = 0; sx = null; for (let z = -55; z > -150; z -= 30) addGate(z); }
  const solid = (g, a) => { const i = Math.floor((((a - g.rot) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / SEG) % N; return g.open.indexOf(i) < 0; };
  function hurt() { lives--; inv = 1.3; charge = 0; G.S.setLives(lives); G.shake(1); G.flash(0.85); vib(60); if (lives <= 0) { dead = true; deadT = 0; G.ts = 0.35; R.burst(0, -3.9, 0, 80, 12, 1.2, 0.6, C_FIRE, 0); } }
  init();
  if (window.__G3_DEBUG) G.dbg = { gates: () => gates, ang: () => ang, set: (a) => { tang = a; }, solid };
  return {
    pscroll: () => speed,
    reset() { init(); G.S.setScore(0); G.S.setLives(3); G.S.setMid(""); },
    idle(dt) { dist += dt * 8; },
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 0.9) { G.ts = 1; G.S.over(G.S.score, t("مسافت: ", "Distance: ") + toFa(Math.floor(dist)) + t(" متر", " m")); } return; }
      time += dt; inv = Math.max(0, inv - dt); drive = Math.max(0, drive - dt);
      if (G.keys.ArrowLeft || G.keys.KeyA) tang -= 3.6 * dt; if (G.keys.ArrowRight || G.keys.KeyD) tang += 3.6 * dt;
      ang = damp(ang, tang, 16, dt);
      speed = Math.min(58, 24 + time * 0.42) * (drive > 0 ? 1.5 : 1);
      const dz = speed * dt; dist += dz;
      nextZ += dz; const last = gates.length ? Math.min.apply(null, gates.map((g) => g.z)) : 0; if (last > -122) addGate(last - clamp(30 - time * 0.04, 26, 30));
      for (let i = gates.length - 1; i >= 0; i--) { const g = gates[i], pz = g.z; g.z += dz; g.rot += g.spin * dt;
        if (!g.done && pz < 0 && g.z >= 0) { g.done = true;
          if (solid(g, ang - 0.13) || solid(g, ang + 0.13)) {
            if (drive > 0) { g.broken = true; G.shake(0.5); R.burst(0, -3.9, 0, 50, 12, 0.7, 0.5, C_PINK, 0); G.S.setScore(G.S.score + 30); }
            else if (inv <= 0) { g.broken = true; hurt(); R.burst(0, -3.9, 0, 30, 9, 0.7, 0.45, C_FIRE, 0); }
          } else G.S.setScore(G.S.score + 10); }
        if (g.z > 10) gates.splice(i, 1); }
      for (let i = gems.length - 1; i >= 0; i--) { const m = gems[i], pz = m.z; m.z += dz;
        if (pz < 0.6 && m.z >= -0.6 && Math.abs(wrap(m.a - ang)) < 0.36) { gems.splice(i, 1); G.S.setScore(G.S.score + 5); R.burst(0, -3.9, 0, 8, 5, 0.35, 0.25, C_CYAN, 0); vib(6); if (drive <= 0) { charge += 1; if (charge >= 12) { charge = 0; drive = 5; G.pop("🚀 " + t("اوردرایو!", "OVERDRIVE!"), "#ffd23e"); G.flash(0.3); } } continue; }
        if (m.z > 9) gems.splice(i, 1); }
      G.S.setMid(drive > 0 ? "🚀 " + toFa(Math.ceil(drive)) : "💎 " + toFa(charge) + "/" + toFa(12));
      R.emit(rnd(-0.15, 0.15), -3.9 + rnd(-0.1, 0.1), 0.8, 0, 0, -speed + 14, 0.25, 0.5, drive > 0 ? 1 : 0.3, drive > 0 ? 0.6 : 0.9, drive > 0 ? 0.2 : 1, 0, 0);
    },
    draw(R, G) {
      const hue = 200 + dist * 0.12;
      E.top = hex3("#02020a"); E.mid = hex3("#050518"); E.bot = hex3("#02020a"); E.fog = hex3("#05041a"); E.fogD = 0.014; E.curve = 0; E.bend = 0;
      E.sun = [0.2, 0.7, 0.6]; E.sunCol = hex3("#d8e4ff"); E.ambT = hex3("#8a9ae0"); E.ambB = hex3("#3a2a60"); E.sunDisc = { dir: [0, -0.02, -1], col: hsl3(hue, 0.9, 0.65), size: 0.45 };
      const cam = R.cam; cam.fov = drive > 0 ? 1.32 : 1.16; cam.x = 0; cam.y = -1.7; cam.z = 7.5; cam.tx = 0; cam.ty = -2.2; cam.tz = -16;
      const off = dist % 8;
      /* دیواره: نوارهای نورانیِ طولی و حلقه‌ها */
      for (let i = 0; i < N; i++) { const a = i * SEG - ang - Math.PI / 2, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 9; k++) { const z = -k * 16 + (dist % 16); const am = a + SEG / 2; R.draw("box", Math.cos(am) * (RAD + 0.3), Math.sin(am) * (RAD + 0.3), z - 8, 2.5, 0.12, 15.4, 0, 0, am + Math.PI / 2, (i + k) % 2 ? "#15143a" : "#1d1a4a", { spec: 0.4 }); } R.draw("box", c * (RAD + 0.15), s * (RAD + 0.15), -62, 0.09, 0.09, 140, 0, 0, a, hsl3(hue + i * 8, 0.85, 0.55), { unlit: true }); }
      for (let k = 0; k < 16; k++) R.draw("torus", 0, 0, -k * 8 + off, (RAD + 0.2) * 2, (RAD + 0.2) * 2, 2, 0, 0, 0, hsl3(hue + k * 6, 0.9, 0.5), { unlit: true });
      for (const g of gates) { if (g.broken) continue; for (let i = 0; i < N; i++) { if (g.open.indexOf(i) >= 0) continue; const a = (i + 0.5) * SEG + g.rot - ang - Math.PI / 2; R.draw("box", Math.cos(a) * 3.9, Math.sin(a) * 3.9, g.z, 2.02, 2.2, 0.8, 0, 0, a + Math.PI / 2, drive > 0 ? "#ff8ad8" : "#ff3a5e", { emis: hex3("#4a0618"), spec: 0.6 }); R.draw("box", Math.cos(a) * 2.8, Math.sin(a) * 2.8, g.z + 0.05, 1.5, 0.16, 0.9, 0, 0, a + Math.PI / 2, "#ffd0d8", { unlit: true }); } }
      for (const m of gems) { const a = m.a - ang - Math.PI / 2; R.draw("box", Math.cos(a) * 3.9, Math.sin(a) * 3.9, m.z, 0.55, 0.55, 0.55, G.t * 3, 0.7, 0.7, "#8ffcff", { unlit: true }); }
      if (!dead && !(inv > 0 && Math.floor(G.t * 14) % 2)) {
        const lean = clamp((tang - ang) * 0.8, -0.6, 0.6);
        drawShip(R, G, 0, -3.9, 0, lean, { s: 0.95, hull: drive > 0 ? "#ffe08a" : "#e6ebfa", glow: drive > 0 ? "#ffb03a" : "#8ad8ff" });
        if (drive > 0) ghost(R, "sphere", 0, -3.9, 0, 2.2, 1.6, 2.8, 0, 0, 0, "#ffb03a", { unlit: true, alpha: 0.22 });
      }
    },
    down(x) { sx = x; base = tang; },
    move(x) { if (sx != null) tang = base + (x - sx) / G.W * 6.5; },
    up() { sx = null; },
    key(e) { if (/^(Arrow|Key[AD])/.test(e.code)) return true; }
  };
}));

/* ===================== دوی مکعبی (Start) — پرش، پرشِ دوم و وارونه‌شدنِ جاذبه ===================== */
V.reg(def3d({ id: "cubedash", tier: "start", emoji: "🧊", title: "دوی مکعبی", titleEn: "Cube Dash", desc: "بپر، دوبار بپر، جاذبه رو وارونه کن!", descEn: "Jump, double-jump, flip gravity!",
  how: "فقط ضربه بزن! هر ضربه = پرش، ضربه‌ی دوم توی هوا = پرشِ دوم. از تیغ‌ها و بغلِ بلوک‌ها رد شو، روی بلوک‌ها فرود بیا. دروازه‌ی بنفش جاذبه رو وارونه می‌کنه و سکوی زرد پرتابت می‌کنه. ۲ جون داری.",
  howEn: "Just tap! Tap = jump, tap again mid-air = double jump. Clear spikes, land on top of blocks. Purple gates flip gravity, yellow pads launch you. 2 lives." }, (G) => {
  const R = G.R, E = R.env, H = 7, HALF = 0.42, GRAV = 52, JV = 15.5;
  let px, py, vy, grav, jumps, ground, rot, obs, coins, nextX, speed, lives, inv, time, dead, deadT, buffer, flip, got, stage;
  function add(k, x, y, w, h, f) { obs.push({ k, x, y, w, h, f }); }
  /* الگوها؛ f=جهتِ جاذبه (۱ کف، ۱- سقف). فاصله‌ی بین الگوها همیشه برای واکنش کافی است */
  function pattern() {
    const f = flip, base = f > 0 ? 0 : H, x = nextX, r = ri(0, time < 12 ? 2 : 6);
    const spike = (dx) => add("spike", x + dx, base, 1, 0.9, f), block = (dx, w, h) => add("block", x + dx, f > 0 ? 0 : H - h, w, h, f), coin = (dx, h) => coins.push({ x: x + dx, y: base + f * h });
    let len = 2;
    if (r === 0) { spike(0); coin(0.5, 2.4); len = 1; }
    else if (r === 1) { spike(0); spike(1); coin(1, 2.8); }
    else if (r === 2) { block(0, 3, 1); coin(1.5, 2.2); len = 3; }
    else if (r === 3) { spike(0); spike(1); spike(2); coin(1.5, 3.2); len = 3; }
    else if (r === 4) { block(0, 2, 1); spike(2); spike(3); spike(4); block(5, 2, 1.8); coin(3.5, 4); len = 7; }
    else if (r === 5) { add("pad", x, base, 1.2, 0.3, f); spike(2.2); spike(3.2); spike(4.2); coin(3.5, 4.4); coin(5, 3.6); len = 6; }
    else { block(0, 2, 1); block(5, 2, 2); spike(10); coin(6, 3.4); len = 11; }
    nextX = x + len + rnd(7.5, 9.5) + (speed - 9) * 0.5;
    stage++;
    if (stage % 7 === 0) { add("portal", nextX, 0, 0.6, H, -f); flip = -f; nextX += 13; }
  }
  function init() { px = 0; py = 0; vy = 0; grav = 1; flip = 1; jumps = 0; ground = true; rot = 0; obs = []; coins = []; nextX = 16; speed = 9; lives = 2; inv = 0; time = 0; dead = false; deadT = 0; buffer = 0; got = 0; stage = 0; while (nextX < 45) pattern(); }
  function jump() { if (ground) { vy = JV * grav; jumps = 1; ground = false; R.burst(px, py + (grav > 0 ? 0 : 0.8), 0, 8, 3, 0.3, 0.25, C_CYAN, 0); return true; } if (jumps < 2) { vy = JV * 0.9 * grav; jumps = 2; R.burst(px, py + 0.4, 0, 14, 5, 0.35, 0.3, C_PINK, 0); return true; } return false; }
  function crash(o) { if (inv > 0 || dead) return; lives--; G.S.setLives(lives); inv = 1.6; G.shake(1); G.flash(0.85); vib(60); R.burst(px, py + 0.4, 0, 45, 10, 0.8, 0.4, C_CYAN, 0);
    if (lives <= 0) { dead = true; deadT = 0; G.ts = 0.35; return; }
    obs = obs.filter((q) => q.k === "portal" || q.x > px + 9 || q.x + q.w < px); }
  init();
  if (window.__G3_DEBUG) G.dbg = { obs: () => obs, pos: () => ({ x: px, y: py, vy, ground, jumps, grav, speed }), jump: () => { buffer = 0.12; } };
  return {
    pscroll: () => 0,
    reset() { init(); G.S.setScore(0); G.S.setLives(2); G.S.setMid(""); },
    idle() {},
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 0.8) { G.ts = 1; G.S.over(G.S.score, t("مسافت: ", "Distance: ") + toFa(Math.floor(px)) + t(" متر", " m")); } return; }
      time += dt; inv = Math.max(0, inv - dt); speed = Math.min(15, 9 + time * 0.09);
      /* گام‌های ریز تا هیچ برخوردی جا نیفتد */
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
      for (let s = 0; s < n && !dead; s++) {
        buffer -= h; if (buffer > 0 && jump()) buffer = 0;
        px += speed * h; vy -= GRAV * grav * h; const prev = py; py += vy * h; ground = false;
        if (py <= 0) { py = 0; if (grav > 0) { vy = 0; ground = true; } else vy = Math.max(0, vy); }
        if (py + HALF * 2 >= H) { py = H - HALF * 2; if (grav < 0) { vy = 0; ground = true; } else vy = Math.min(0, vy); }
        for (const o of obs) {
          if (px + HALF <= o.x || px - HALF >= o.x + o.w) continue;
          if (o.k === "portal") { if (o.f !== grav) { grav = o.f; vy = 0; jumps = 1; G.flash(0.25); G.pop("🔄 " + t("جاذبه وارونه!", "Gravity flip!"), "#d6a8ff"); } continue; }
          const top = o.y + o.h, bot = py, head = py + HALF * 2;
          if (o.k === "spike") { if (px + HALF > o.x + 0.22 && px - HALF < o.x + o.w - 0.22 && (o.f > 0 ? bot < o.y + o.h * 0.75 : head > o.y - o.h * 0.75)) crash(o); }
          else if (o.k === "pad") { if (o.f > 0 ? bot < 0.35 : head > H - 0.35) { vy = JV * 1.35 * grav; jumps = 1; ground = false; R.burst(px, py + 0.4, 0, 16, 6, 0.4, 0.3, C_GOLD, 0); } }
          else if (head > o.y + 0.02 && bot < top - 0.02) {
            const prevTop = prev + HALF * 2;
            if (grav > 0 && prev >= top - 0.3 && vy <= 0) { py = top; vy = 0; ground = true; }
            else if (grav < 0 && prevTop <= o.y + 0.3 && vy >= 0) { py = o.y - HALF * 2; vy = 0; ground = true; }
            else crash(o);
          }
        }
        if (ground) jumps = 0;
      }
      if (ground) rot = damp(rot, Math.round(rot / (Math.PI / 2)) * (Math.PI / 2), 22, dt); else rot -= dt * 7 * grav;
      for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; if (Math.abs(c.x - px) < 0.9 && Math.abs(c.y - (py + HALF)) < 0.9) { coins.splice(i, 1); got++; R.burst(c.x, c.y, 0, 10, 4, 0.35, 0.25, C_GOLD, 0); vib(6); } else if (c.x < px - 8) coins.splice(i, 1); }
      for (let i = obs.length - 1; i >= 0; i--) if (obs[i].x + obs[i].w < px - 12) obs.splice(i, 1);
      while (nextX < px + 45) pattern();
      G.S.setScore(Math.floor(px) + got * 20);
      G.S.setMid("🪙 " + toFa(got));
      if (ground && Math.random() < 0.7) R.emit(px - 0.45, grav > 0 ? py + 0.05 : py + 0.8, rnd(-0.3, 0.3), -3, grav * rnd(0, 2), 0, 0.35, 0.3, 0.3, 0.95, 1, 0, 1);
    },
    draw(R, G) {
      const hue = 250 + Math.floor(px / 90) * 55;
      E.top = hsl3(hue, 0.6, 0.08); E.mid = hsl3(hue + 20, 0.55, 0.2); E.bot = hsl3(hue + 60, 0.6, 0.35); E.fog = hsl3(hue + 40, 0.5, 0.2); E.fogD = 0.011; E.curve = 0; E.bend = 0;
      E.sun = [-0.4, 0.7, 0.6]; E.sunCol = hex3("#fff0dc"); E.ambT = hex3("#8a86d0"); E.ambB = hex3("#35285a"); E.sunDisc = { dir: [0.75, 0.18, -0.65], col: hex3("#ffd9a8"), size: 0.4 };
      const cam = R.cam; cam.fov = 1.05; cam.x = px - 8.2; cam.y = 7.2; cam.z = 13.5; cam.tx = px + 3.8; cam.ty = 2.4; cam.tz = 0;
      const b = Math.floor(px / 4) * 4;
      for (let k = -4; k < 16; k++) { const x = b + k * 4; R.draw("box", x, -0.5, 0, 3.94, 1, 5, 0, 0, 0, hsl3(hue, 0.45, 0.22), { spec: 0.4 }); R.draw("box", x, -0.02, 2.5, 3.94, 0.1, 0.12, 0, 0, 0, "#6ff7ff", { unlit: true }); R.draw("box", x, H + 0.5, -2.2, 3.94, 1, 0.6, 0, 0, 0, hsl3(hue, 0.45, 0.2)); R.draw("box", x, H + 0.04, -1.85, 3.94, 0.1, 0.1, 0, 0, 0, "#c88cff", { unlit: true }); const hh = 3 + (((x / 4) * 7) % 5 + 5) % 5; R.draw("box", x + 1, hh / 2 - 2, -14, 2.4, hh * 1.6, 2, 0, 0, 0, hsl3(hue + 30, 0.4, 0.16), { emis: hex3("#0a0820") }); }
      for (const o of obs) {
        if (o.x > px + 40) continue;
        if (o.k === "spike") R.draw("cone", o.x + 0.5, o.f > 0 ? o.y + 0.45 : o.y - 0.45, 0, 0.95, 0.9, 2.4, 0, 0, o.f > 0 ? 0 : Math.PI, "#ff3a5e", { emis: hex3("#5a0a1a"), spec: 0.8 });
        else if (o.k === "block") { R.draw("box", o.x + o.w / 2, o.y + o.h / 2, 0, o.w, o.h, 2.6, 0, 0, 0, "#4a6fe0", { spec: 0.6, emis: hex3("#0a1650") }); R.draw("box", o.x + o.w / 2, o.f > 0 ? o.y + o.h : o.y, 1.32, o.w, 0.1, 0.06, 0, 0, 0, "#9ff2ff", { unlit: true }); }
        else if (o.k === "pad") R.draw("box", o.x + 0.6, o.f > 0 ? 0.12 : H - 0.12, 0, 1.2, 0.24, 2.4, 0, 0, 0, "#ffd23e", { unlit: true });
        else { ghost(R, "box", o.x, H / 2, 0, 0.25, H, 3, 0, 0, 0, "#b45aff", { unlit: true, alpha: 0.4 }); R.draw("torus", o.x, H / 2, 0, 3.4, H, 3, Math.PI / 2, 0, 0, "#e0a8ff", { unlit: true }); }
      }
      for (const c of coins) R.draw("fat", c.x, c.y, 0, 0.75, 0.75, 0.75, G.t * 3, 0, 0, "#ffd23e", { emis: hex3("#6a4a00"), unlit: true });
      if (!dead && !(inv > 0 && Math.floor(G.t * 14) % 2)) { const cy = py + HALF; R.draw("box", px, cy, 0, HALF * 2, HALF * 2, HALF * 2, 0, 0, rot, "#2de2c8", { spec: 1, emis: hex3("#0a5a50") }); const c = Math.cos(rot), s = Math.sin(rot); for (const ex of [-0.17, 0.2]) R.draw("box", px + ex * c - 0.08 * s, cy + ex * s + 0.08 * c, HALF + 0.02, 0.17, 0.2, 0.05, 0, 0, rot, "#06121f", { unlit: true }); R.shadow(px, grav > 0 ? 0 : H - 0.05, 0, 0.6, 0.6, 0.35); }
    },
    down() { buffer = 0.14; },
    key(e) { if (/^(Space|ArrowUp|KeyW)$/.test(e.code)) { if (!e.repeat) buffer = 0.14; return true; } }
  };
}));

/* ===================== نبرد با تایتان (Plus) — غولِ عظیم با حمله‌های اخطاردار ===================== */
V.reg(def3d({ id: "titan", tier: "plus", emoji: "🐉", title: "نبرد با تایتان", titleEn: "Titan Clash", desc: "غولِ آسمان‌خراش رو زمین بزن!", descEn: "Bring down the sky-high colossus!",
  how: "انگشتت رو چپ و راست بکش تا حرکت کنی؛ تیر خودکاره. ضربه‌ی کوتاه روی صفحه = پرش. از دایره‌های قرمز بیرون برو، از موجِ نارنجی بپر، از خطِ لیزر کنار بکش. نوار انرژی که پر شد دکمه‌ی 💥 رو بزن!",
  howEn: "Drag left/right to move; you fire automatically. Short tap = jump. Leave red circles, jump the orange shockwave, sidestep the laser line. When energy is full, press 💥!" }, (G) => {
  const R = G.R, E = R.env, PZ = 4, TZ = -20;
  let px, py, vy, tx, shots, atks, hp, max, level, lives, inv, energy, atkT, fireT, time, dead, deadT, sx, base, moved, downT, hitF, stun, beam, intro, lastKind, winT, btn, bar;
  const lim = () => clamp(halfW(R, G, 14) - 0.6, 3, 7);
  function titan() { max = 90 + (level - 1) * 55; hp = max; atkT = 2.2; intro = 1.6; atks = []; shots = []; G.pop("🐉 " + t("تایتانِ ", "TITAN ") + toFa(level), "#ff9a6a"); G.shake(1); }
  function init() { px = 0; py = 0; vy = 0; tx = 0; level = 1; lives = 4; inv = 0; energy = 0; fireT = 0; time = 0; dead = false; deadT = 0; sx = null; hitF = 0; stun = 0; beam = 0; lastKind = -1; winT = 0; titan(); }
  function attack() {
    const rage = hp < max * 0.45, warn = Math.max(0.7, (rage ? 0.9 : 1.15) - (level - 1) * 0.08);
    let k = ri(0, 3); if (k === lastKind) k = (k + 1) % 4; lastKind = k;
    if (k === 0) atks.push({ k: "fist", x: px, t: 0, warn, dur: 0.45 });
    else if (k === 1) atks.push({ k: "wave", t: 0, warn: warn * 0.7, z: TZ + 6, done: false });
    else if (k === 2) { const L = lim(); const safe = rnd(-L + 1, L - 1); for (let x = -L - 0.5; x <= L + 0.5; x += 2.1) if (Math.abs(x - safe) > 1.7) atks.push({ k: "rock", x, t: -rnd(0, 0.25), warn: warn + 0.15, dur: 0.2 }); }
    else atks.push({ k: "laser", x: px, t: 0, warn, dur: 0.6 });
    if (rage && (k === 0 || k === 3)) atks.push({ k: "fist", x: clamp(-px, -lim(), lim()), t: -0.55, warn, dur: 0.45 });
    atkT = warn + (rage ? 0.95 : 1.35);
  }
  function hurt() { if (inv > 0 || dead) return; lives--; inv = 1.4; G.S.setLives(lives); G.shake(1.1); G.flash(0.85); vib(70); R.burst(px, py + 0.8, PZ, 30, 9, 0.8, 0.4, C_FIRE, 6); if (lives <= 0) { dead = true; deadT = 0; G.ts = 0.35; } }
  function damage(n) { if (winT > 0 || hp <= 0) return; hp -= n; hitF = 0.09; G.S.setScore(G.S.score + n * 5); if (hp <= 0) { hp = 0; winT = 2.4; atks = []; G.S.setScore(G.S.score + 500 * level); G.pop("🏆 " + t("تایتان سقوط کرد!", "Titan down!"), "#ffd23e"); G.flash(0.6); vib(120); } }
  function ult() { if (energy < 100 || dead || winT > 0) return; energy = 0; beam = 1.1; stun = 2.2; atks = []; atkT = 2.6; G.shake(1); G.flash(0.5); vib(80); }
  const hud = () => { if (bar) bar.style.width = energy + "%"; if (btn) btn.style.display = energy >= 100 ? "flex" : "none"; };
  btn = V.el("div", "g3-btn", "💥"); btn.style.cssText = "right:14px;bottom:28px;width:76px;height:76px;font-size:32px;display:none"; btn.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); if (G.S.state === "playing") ult(); }); G.body.appendChild(btn);
  const barW = V.el("div", "g3-bar"), barI = V.el("b", ""); barW.appendChild(barI); G.body.appendChild(barW); bar = barI;
  init();
  if (window.__G3_DEBUG) G.dbg = { atks: () => atks, pos: () => ({ x: px, y: py }), set: (x) => { tx = x; }, jump: () => { if (py <= 0.01) vy = 13; }, hp: () => hp, level: () => level, ult, lim };
  return {
    pscroll: () => 0,
    reset() { init(); G.S.setScore(0); G.S.setLives(4); G.S.setMid(""); hud(); },
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 0.9) { G.ts = 1; G.S.over(G.S.score, t("تایتان‌های شکست‌خورده: ", "Titans defeated: ") + toFa(level - 1)); } return; }
      time += dt; inv = Math.max(0, inv - dt); hitF = Math.max(0, hitF - dt); intro = Math.max(0, intro - dt); stun = Math.max(0, stun - dt);
      if (G.keys.ArrowLeft || G.keys.KeyA) tx -= 13 * dt; if (G.keys.ArrowRight || G.keys.KeyD) tx += 13 * dt;
      tx = clamp(tx, -lim(), lim()); px = damp(px, tx, 16, dt); vy -= 38 * dt; py = Math.max(0, py + vy * dt); if (py === 0) vy = 0;
      if (winT > 0) { winT -= dt; if (Math.random() < 0.5) R.burst(rnd(-4, 4), rnd(2, 13), TZ, 30, 10, 0.9, 1, C_FIRE, 2); G.shake(0.4); if (winT <= 0) { level++; lives = Math.min(4, lives + 1); G.S.setLives(lives); titan(); } return; }
      fireT -= dt; if (fireT <= 0 && intro <= 0) { fireT = 0.2; shots.push({ x: px, y: py + 1.2, z: PZ - 1, k: 0 }); }
      for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.k = Math.min(1, s.k + dt * 2.6); const k = s.k; const X = s.x * (1 - k), Y = s.y + (7.5 - s.y) * k, Z = s.z + (TZ + 2.5 - s.z) * k; s.cx = X; s.cy = Y; s.cz = Z; if (k >= 1) { shots.splice(i, 1); R.burst(X, Y, Z, 5, 6, 0.3, 0.5, C_CYAN, 0); energy = Math.min(100, energy + 1.7); damage(1); } }
      if (beam > 0) { beam -= dt; if (Math.floor(beam * 12) !== Math.floor((beam + dt) * 12)) { damage(2); R.burst(0, 7.5, TZ + 3, 20, 10, 0.5, 0.8, C_GOLD, 0); } }
      if (stun <= 0 && intro <= 0) { atkT -= dt; if (atkT <= 0) attack(); }
      for (let i = atks.length - 1; i >= 0; i--) { const a = atks[i]; a.t += dt;
        if (a.k === "wave") { if (a.t < a.warn) continue; const pz = a.z; a.z += 24 * dt; if (!a.done && pz < PZ && a.z >= PZ) { a.done = true; if (py < 0.75) hurt(); else { G.S.setScore(G.S.score + 25); energy = Math.min(100, energy + 9); } } if (a.z > PZ + 7) atks.splice(i, 1); continue; }
        if (a.t >= a.warn && !a.hit) { a.hit = true; const w = a.k === "laser" ? 0.9 : a.k === "rock" ? 1.0 : 1.55; if (a.k !== "laser") { R.burst(a.x, 0.3, PZ, 16, 7, 0.5, 0.45, C_FIRE, 8); G.shake(0.5); } if (Math.abs(px - a.x) < w) hurt(); else { energy = Math.min(100, energy + (a.k === "rock" ? 1.5 : 9)); G.S.setScore(G.S.score + (a.k === "rock" ? 2 : 20)); } }
        else if (a.k === "laser" && a.t >= a.warn && a.t < a.warn + a.dur && Math.abs(px - a.x) < 0.8) hurt();
        if (a.t > a.warn + a.dur) atks.splice(i, 1); }
      hud();
      G.S.setMid("🐉 " + toFa(Math.ceil(hp / max * 100)) + "٪");
    },
    draw(R, G) {
      const rage = hp < max * 0.45;
      E.top = hex3("#0a0518"); E.mid = hex3(rage ? "#4a0a1a" : "#2a1050"); E.bot = hex3(rage ? "#c8401a" : "#a04a70"); E.fog = hex3(rage ? "#3a0c14" : "#2a1440"); E.fogD = 0.012; E.curve = 0; E.bend = 0;
      E.sun = [-0.4, 0.6, 0.7]; E.sunCol = hex3("#ffd8b0"); E.ambT = hex3("#8a70c0"); E.ambB = hex3("#3a1830"); E.sunDisc = { dir: [0.3, 0.22, -1], col: hex3("#ffb070"), size: 0.7 };
      const cam = R.cam; cam.fov = 1.05; cam.x = px * 0.3; cam.y = 7; cam.z = 18; cam.tx = px * 0.15; cam.ty = 3.6; cam.tz = -8;
      R.draw("plane", 0, 0, -30, 80, 1, 110, 0, 0, 0, "#1c1230", { pat: 4, patCol: rage ? "#ff5a3a" : "#8a5aff" });
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const z = -i * 9 + 6, hh = 3 + (i * 7 % 5); R.draw("box", s * (12 + (i % 3) * 2), hh / 2, z, 3, hh, 3, i, 0, 0, "#2a1c48", { emis: hex3("#0a0618") }); }
      /* تایتان */
      const fall = winT > 0 ? (2.4 - winT) * 5 : 0, rise = intro * 8, br = Math.sin(G.t * 2) * 0.25, y0 = -fall - rise, flash = hitF > 0 ? hex3("#5a3a3a") : stun > 0 ? hex3("#2a3a6a") : hex3("#12060a");
      const col = level % 3 === 1 ? "#5a4658" : level % 3 === 2 ? "#3a5260" : "#62402e";
      const B = (x, y, z, w, h, d, c, rz) => R.draw("box", x, y + y0, TZ + z, w, h, d, 0, 0, rz || 0, c || col, { emis: flash, spec: 0.2 });
      B(-2.6, 2.2, 0, 2.6, 4.4, 2.8); B(2.6, 2.2, 0, 2.6, 4.4, 2.8); B(0, 5.2, 0, 6.4, 2.2, 3.4); B(0, 8.4 + br, 0, 8.6, 4.6, 4); B(-5.4, 9.8 + br, 0, 3, 2.8, 3.6, col, 0.25); B(5.4, 9.8 + br, 0, 3, 2.8, 3.6, col, -0.25);
      B(0, 12.2 + br, 0.6, 3.4, 3, 3); B(-1.7, 14.2 + br, 0.6, 0.7, 2.2, 0.7, "#c8b090", 0.5); B(1.7, 14.2 + br, 0.6, 0.7, 2.2, 0.7, "#c8b090", -0.5);
      for (const s of [-1, 1]) { R.draw("sphere", s * 0.8, 12.5 + br + y0, TZ + 2.2, 0.8, 0.45, 0.4, 0, 0, s * -0.3, rage ? "#ff3a2a" : "#ffd23e", { unlit: true }); const fist = atks.some((a) => a.k === "fist" && a.x * s >= 0 && a.t > 0); B(s * 6.4, (fist ? 9.6 : 7) + br, 0.8, 2, 4.2, 2.2); R.draw("rock1", s * 6.6, (fist ? 12.6 : 4.4) + br + y0, TZ + 1.4, 3.4, 3.4, 3.4, s, 0.4, 0, col, { emis: flash }); }
      R.draw("sphere", 0, 8.4 + br + y0, TZ + 2.1, 2.4, 2.4, 1.2, 0, 0, 0, stun > 0 ? "#6ff7ff" : "#ff6a2a", { unlit: true }); R.draw("torus", 0, 8.4 + br + y0, TZ + 2.4, 3.4, 3.4, 3.4, 0, 0, G.t * (rage ? 3 : 1), "#ffd23e", { unlit: true });
      /* اخطارها و حمله‌ها */
      for (const a of atks) {
        const k = clamp(a.t / a.warn, 0, 1), on = a.t >= a.warn;
        if (a.k === "wave") { if (a.t < a.warn) ghost(R, "box", 0, 0.08, TZ + 6, 18, 0.15, 1.2, 0, 0, 0, "#ffb02e", { unlit: true, alpha: 0.3 + 0.5 * k }); else { R.draw("box", 0, 0.35, a.z, 18, 0.7, 0.7, 0, 0, 0, "#ff8a2a", { unlit: true }); ghost(R, "box", 0, 0.6, a.z - 0.7, 18, 1.2, 0.5, 0, 0, 0, "#ffd23e", { unlit: true, alpha: 0.3 }); } continue; }
        if (a.t < 0) continue;
        if (a.k === "laser") { ghost(R, "box", a.x, 0.06, -6, on ? 1.5 : 0.2 + k * 0.4, 0.1, 30, 0, 0, 0, "#ff2a5a", { unlit: true, alpha: on ? 0.9 : 0.35 + 0.4 * k }); if (on) ghost(R, "box", a.x, 0.9, -6, 0.7, 0.9, 30, 0, 0, 0, "#ff9ab0", { unlit: true, alpha: 0.75 }); continue; }
        const rad = a.k === "rock" ? 1.9 : 3.1; ghost(R, "disc", a.x, 0.05, PZ, rad, 1, rad, 0, 0, 0, "#ff2a4a", { unlit: true, alpha: 0.25 + 0.45 * k }); ghost(R, "disc", a.x, 0.07, PZ, rad * k, 1, rad * k, 0, 0, 0, "#ff8a9a", { unlit: true, alpha: 0.6 });
        const hy = on ? 0.9 : 0.9 + (1 - k * k) * 12; R.draw("rock2", a.x, hy, PZ, rad * 0.75, rad * 0.75, rad * 0.75, a.x, a.t * 3, 0, a.k === "rock" ? "#7a5a4a" : col, { emis: hex3("#2a0a04") });
      }
      R.glowMode(true);
      for (const s of shots) if (s.cx != null) R.draw("sphere", s.cx, s.cy, s.cz, 0.35, 0.35, 0.9, 0, 0, 0, "#7ffff0", { unlit: true });
      if (beam > 0) { const len = Math.hypot(7.5 - 1.2 - py, PZ - TZ - 2.5), mx = px / 2, my = (py + 1.2 + 7.5) / 2, mz = (PZ + TZ + 2.5) / 2; R.draw("box", mx, my, mz, 0.7, 0.7, len, Math.atan2(px, PZ - TZ), Math.atan2(7.5 - 1.2 - py, PZ - TZ - 2.5), 0, "#fff1a8", { unlit: true, alpha: 0.9 }); R.draw("box", mx, my, mz, 1.8, 1.8, len, Math.atan2(px, PZ - TZ), Math.atan2(7.5 - 1.2 - py, PZ - TZ - 2.5), 0, "#ff9a2a", { unlit: true, alpha: 0.3 }); }
      R.glowMode(false);
      if (!dead && !(inv > 0 && Math.floor(G.t * 14) % 2)) { R.draw("sphere", px, py + 0.75, PZ, 1.1, 1.2, 1.1, 0, 0, 0, "#2de2c8", { spec: 1, emis: hex3("#064a42") }); R.draw("sphere", px, py + 1.5, PZ, 0.75, 0.65, 0.75, 0, 0, 0, "#eef2ff", { spec: 1 }); R.draw("torus", px, py + 0.75, PZ, 1.6, 1.6, 1.6, 0, 1.57, 0, "#ffc857", { unlit: true }); R.draw("box", px + 0.65, py + 0.95, PZ - 0.4, 0.25, 0.25, 1, 0, 0, 0, "#aab6ee"); }
      R.shadow(px, 0.05, PZ, 0.9, 0.9, 0.4);
    },
    down(x) { sx = x; base = tx; moved = 0; downT = performance.now(); },
    move(x) { if (sx == null) return; moved = Math.max(moved, Math.abs(x - sx)); tx = base + (x - sx) / G.W * lim() * 2.8; },
    up() { if (sx != null && moved < 12 && performance.now() - downT < 280 && py <= 0.01) vy = 13; sx = null; },
    key(e) { if (/^(Space|ArrowUp|KeyW)$/.test(e.code)) { if (py <= 0.01) vy = 13; return true; } if (e.code === "KeyX" || e.code === "Enter") { ult(); return true; } if (/^(Arrow|Key[AD])/.test(e.code)) return true; },
    destroy() { try { btn.remove(); barW.remove(); } catch {} }
  };
}));

/* ===================== نبرد ستاره‌ای (Plus) — یورش به دالانِ ایستگاه و انفجارِ راکتور ===================== */
V.reg(def3d({ id: "starassault", tier: "plus", emoji: "🚀", title: "نبرد ستاره‌ای", titleEn: "Star Assault", desc: "به دالانِ ایستگاه یورش ببر و راکتور رو منفجر کن!", descEn: "Storm the station trench and blow the reactor!",
  how: "انگشتت رو بکش تا سفینه حرکت کنه؛ تیر خودکار شلیک می‌شه. از سدهای قرمز رد شو، برجک‌ها و پهپادها رو بزن. آخرِ دالان راکتوره: منفجرش کن تا بری مرحله‌ی بعد! ۴ سپر داری.",
  howEn: "Drag to fly; you fire automatically. Weave past the red barriers, shoot turrets and drones. At the end of the trench, blow the reactor to reach the next stage! 4 shields." }, (G) => {
  const R = G.R, E = R.env, stars = R.makeStars(400, 300), W = 5.2, FLOOR = -3.6;
  let px, py, tx, ty, shots, foes, bars, ebul, items, level, lives, inv, time, stageT, spawnT, barT, fireT, boss, dead, deadT, dist, speed, winT, triple, bank;
  const LX = () => 4.1, LY = 2.8;
  function init() { px = 0; py = 0; tx = 0; ty = -0.5; level = 1; lives = 4; inv = 0; time = 0; dist = 0; dead = false; deadT = 0; triple = 0; bank = 0; stage(); }
  function stage() { shots = []; foes = []; bars = []; ebul = []; items = []; stageT = 0; spawnT = 0.8; barT = 3; fireT = 0; boss = null; winT = 0; speed = 30 + (level - 1) * 4; G.pop("🚀 " + t("مرحله‌ی ", "STAGE ") + toFa(level), "#9ff2ff"); }
  function barrier() {
    const k = ri(0, 3), z = -120;
    if (k === 0) { const side = Math.random() < 0.5 ? -1 : 1; bars.push({ z, x0: side < 0 ? -W : -0.6, x1: side < 0 ? 0.6 : W, y0: FLOOR, y1: 4.5 }); }
    else if (k === 1) bars.push({ z, x0: -W, x1: W, y0: FLOOR, y1: -0.3 });
    else if (k === 2) bars.push({ z, x0: -W, x1: W, y0: 0.3, y1: 4.5 });
    else { const gx = rnd(-2.6, 2.6); bars.push({ z, x0: -W, x1: gx - 1.7, y0: FLOOR, y1: 4.5 }, { z, x0: gx + 1.7, x1: W, y0: FLOOR, y1: 4.5 }); }
  }
  function foe() { const k = Math.random() < 0.55 ? "drone" : "turret"; if (k === "drone") foes.push({ k, x: rnd(-3.5, 3.5), y: rnd(-2, 2.5), z: -110, hp: 2, ph: rnd(0, 6), fire: rnd(0.8, 1.6), hit: 0, r: 1 }); else { const s = Math.random() < 0.5 ? -1 : 1; foes.push({ k, x: s * 4.3, y: rnd(-2.6, 1.5), z: -110, hp: 3, ph: 0, fire: rnd(0.5, 1.2), hit: 0, r: 1.1 }); } }
  function enemyShot(x, y, z) { const sp = 26 + level * 2, dx = px - x, dy = py - y, dz = -z; const l = Math.hypot(dx, dy, dz) || 1; ebul.push({ x, y, z, vx: dx / l * sp, vy: dy / l * sp, vz: dz / l * sp + speed * 0.25 }); }
  function hurt() { if (inv > 0 || dead) return; lives--; inv = 1.5; triple = 0; G.S.setLives(lives); G.shake(1); G.flash(0.85); vib(60); R.burst(px, py, 0, 30, 9, 0.7, 0.4, C_FIRE, 0); if (lives <= 0) { dead = true; deadT = 0; G.ts = 0.35; R.burst(px, py, 0, 90, 13, 1.3, 0.8, C_GOLD, 2); } }
  function boom(x, y, z, big) { R.burst(x, y, z, big ? 90 : 26, big ? 16 : 9, big ? 1.2 : 0.6, big ? 1.1 : 0.55, C_FIRE, 0); R.burst(x, y, z, big ? 40 : 8, big ? 10 : 6, 0.5, big ? 0.8 : 0.35, C_WHITE, 0); }
  init();
  const drag = dragger(G, () => [tx, ty], (x, y) => { tx = clamp(x, -LX(), LX()); ty = clamp(y, -LY, LY); }, () => 12, () => 11);
  if (window.__G3_DEBUG) G.dbg = { bars: () => bars, pos: () => [px, py], set: (x, y) => { tx = x; ty = y; }, level: () => level, boss: () => boss, skip: () => { stageT = 28; }, ebul: () => ebul, foes: () => foes };
  return {
    pscroll: () => speed,
    reset() { init(); G.S.setScore(0); G.S.setLives(4); G.S.setMid(""); },
    idle(dt) { dist += dt * 8; },
    update(dt, rdt) {
      if (dead) { deadT += rdt; if (deadT > 0.9) { G.ts = 1; G.S.over(G.S.score, t("مرحله: ", "Stage: ") + toFa(level)); } return; }
      time += dt; stageT += dt; inv = Math.max(0, inv - dt); triple = Math.max(0, triple - dt);
      if (G.keys.ArrowLeft || G.keys.KeyA) tx -= 10 * dt; if (G.keys.ArrowRight || G.keys.KeyD) tx += 10 * dt; if (G.keys.ArrowUp || G.keys.KeyW) ty += 9 * dt; if (G.keys.ArrowDown || G.keys.KeyS) ty -= 9 * dt;
      tx = clamp(tx, -LX(), LX()); ty = clamp(ty, -LY, LY); const ox = px; px = damp(px, tx, 13, dt); py = damp(py, ty, 13, dt); bank = damp(bank, clamp(-(px - ox) / Math.max(dt, 0.001) * 0.08, -0.9, 0.9), 9, dt);
      const dz = speed * dt; dist += dz;
      if (winT > 0) { winT -= dt; if (Math.random() < 0.6) boom(rnd(-4, 4), rnd(-3, 3), rnd(-45, -20), false); G.shake(0.5); if (winT <= 0) { level++; lives = Math.min(4, lives + 1); G.S.setLives(lives); stage(); } return; }
      if (stageT > 28 && !boss && !bars.length) { boss = { x: 0, y: 0, z: -110, hp: 40 + level * 18, max: 40 + level * 18, fire: 1.5, hit: 0 }; G.pop("☢ " + t("راکتور! منفجرش کن", "REACTOR! Destroy it"), "#ff9a6a"); }
      if (stageT < 26.5) { spawnT -= dt; if (spawnT <= 0) { spawnT = Math.max(0.55, 1.25 - level * 0.12); foe(); } barT -= dt; if (barT <= 0) { barT = Math.max(1.35, 2.3 - level * 0.15); barrier(); } }
      fireT -= dt; if (fireT <= 0) { fireT = 0.13; const vx = triple > 0 ? [-9, 0, 9] : [0]; for (const v of vx) shots.push({ x: px, y: py, z: -1.2, vx: v, life: 1.1 }); }
      for (let i = bars.length - 1; i >= 0; i--) { const b = bars[i], pz = b.z; b.z += dz; if (pz < 0 && b.z >= 0 && px + 0.55 > b.x0 && px - 0.55 < b.x1 && py + 0.3 > b.y0 && py - 0.3 < b.y1) { boom(px, py, 0, false); hurt(); } if (b.z > 12) bars.splice(i, 1); }
      for (let i = foes.length - 1; i >= 0; i--) { const f = foes[i]; f.ph += dt; f.hit = Math.max(0, f.hit - dt); f.z += f.k === "turret" ? dz : dz * 0.55; if (f.k === "drone") f.x += Math.sin(f.ph * 2.4) * 2.6 * dt; f.fire -= dt; if (f.fire <= 0 && f.z < -22 && f.z > -85) { f.fire = rnd(1.5, 2.4); enemyShot(f.x, f.y, f.z); }
        if (f.z > -0.9 && f.z < 1.4 && Math.hypot(f.x - px, f.y - py) < f.r + 0.6) { boom(f.x, f.y, f.z, false); foes.splice(i, 1); hurt(); continue; } if (f.z > 12) foes.splice(i, 1); }
      for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i], pz = s.z; s.z -= 150 * dt; s.x += s.vx * dt; s.life -= dt; let used = s.life <= 0;
        for (let j = bars.length - 1; j >= 0 && !used; j--) { const b = bars[j]; if (pz >= b.z && s.z <= b.z && s.x > b.x0 && s.x < b.x1 && s.y > b.y0 && s.y < b.y1) { used = true; R.burst(s.x, s.y, b.z + 0.5, 3, 4, 0.2, 0.25, C_PINK, 0); } }
        for (let j = foes.length - 1; j >= 0 && !used; j--) { const f = foes[j]; if (pz >= f.z - 2 && s.z <= f.z + 2 && Math.hypot(s.x - f.x, s.y - f.y) < f.r + 0.7) { used = true; f.hp--; f.hit = 0.09; if (f.hp <= 0) { boom(f.x, f.y, f.z, false); G.S.setScore(G.S.score + (f.k === "turret" ? 40 : 25)); if (Math.random() < 0.14) items.push({ x: f.x * 0.7, y: clamp(f.y, -2.5, 2.5), z: f.z, k: Math.random() < 0.6 ? "triple" : "shield" }); foes.splice(j, 1); vib(6); } } }
        if (!used && boss && pz >= boss.z && s.z <= boss.z && Math.hypot(s.x - boss.x, s.y - boss.y) < 2.6) { used = true; boss.hp--; boss.hit = 0.08; R.burst(s.x, s.y, boss.z + 1.5, 4, 6, 0.25, 0.4, C_GOLD, 0); G.S.setScore(G.S.score + 3); if (boss.hp <= 0) { boom(boss.x, boss.y, boss.z, true); G.flash(0.9); G.S.setScore(G.S.score + 600 * level); G.pop("💥 " + t("راکتور منفجر شد!", "Reactor destroyed!"), "#ffd23e"); boss = null; ebul = []; foes = []; winT = 2.2; vib(120); break; } }
        if (used) shots.splice(i, 1); }
      if (boss) { boss.hit = Math.max(0, boss.hit - dt); if (boss.z < -34) boss.z += 40 * dt; else { boss.x = Math.sin(time * 1.1) * 2.6; boss.y = Math.sin(time * 1.7) * 1.3; boss.fire -= dt; if (boss.fire <= 0) { boss.fire = Math.max(0.65, 1.35 - level * 0.1); enemyShot(boss.x - 2.2, boss.y, boss.z + 2); enemyShot(boss.x + 2.2, boss.y, boss.z + 2); } } }
      for (let i = ebul.length - 1; i >= 0; i--) { const o = ebul[i]; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.z > -0.8 && o.z < 0.9 && Math.hypot(o.x - px, o.y - py) < 0.85) { ebul.splice(i, 1); hurt(); continue; } if (o.z > 9) ebul.splice(i, 1); }
      for (let i = items.length - 1; i >= 0; i--) { const o = items[i]; o.z += dz * 0.6; if (o.z > -1.2 && o.z < 1.2 && Math.hypot(o.x - px, o.y - py) < 1.6) { if (o.k === "triple") { triple = 9; G.pop("⚡ " + t("تیرِ سه‌تایی", "Triple shot"), "#ffe38a"); } else { lives = Math.min(5, lives + 1); G.S.setLives(lives); G.pop("🛡 " + t("سپر +۱", "Shield +1"), "#9ff2ff"); } items.splice(i, 1); vib(12); continue; } if (o.z > 10) items.splice(i, 1); }
      G.S.setMid(winT > 0 ? "" : boss ? "☢ " + toFa(Math.ceil(boss.hp / boss.max * 100)) + "٪" : "🎯 " + toFa(Math.max(0, Math.ceil(28 - stageT))));
      R.emit(px + rnd(-0.1, 0.1), py, 1.1, 0, 0, -speed + 15, 0.25, 0.5, 0.35, 0.7, 1, 0, 0);
    },
    draw(R, G) {
      const hue = 215 + (level - 1) * 60;
      E.top = hex3("#010208"); E.mid = hex3("#070b22"); E.bot = hsl3(hue, 0.6, 0.12); E.fog = hsl3(hue, 0.55, 0.07); E.fogD = 0.0105; E.curve = 0; E.bend = 0;
      E.sun = [0.3, 0.75, 0.55]; E.sunCol = hex3("#e8f0ff"); E.ambT = hex3("#7a8ac8"); E.ambB = hex3("#242848"); E.sunDisc = { dir: [-0.15, 0.2, -1], col: hsl3(hue + 150, 0.8, 0.7), size: 0.4 };
      const cam = R.cam; cam.fov = 1.15; cam.x = px * 0.65; cam.y = py * 0.6 + 1.5; cam.z = 8.5; cam.tx = px * 0.6; cam.ty = py * 0.55; cam.tz = -12;
      R.drawStars(stars);
      R.draw("plane", 0, FLOOR, -70, W * 2 + 1.6, 1, 180, 0, 0, 0, "#141a34", { pat: 0 });
      const off = dist % 9;
      for (let k = 0; k < 15; k++) { const z = -k * 9 + off + 4, id = Math.floor(dist / 9) + k;
        R.draw("box", 0, FLOOR + 0.03, z, W * 2, 0.04, 0.16, 0, 0, 0, hsl3(hue, 0.8, 0.45), { unlit: true });
        for (const s of [-1, 1]) { const h = 6 + ((id * 7 + (s > 0 ? 3 : 0)) % 4); R.draw("box", s * (W + 1), FLOOR + h / 2, z, 1.8, h, 8.4, 0, 0, 0, (id + (s > 0 ? 1 : 0)) % 2 ? "#232a4c" : "#2c3358", { spec: 0.3 }); R.draw("box", s * (W + 0.08), FLOOR + 1.6, z, 0.1, 0.14, 6, 0, 0, 0, hsl3(hue + (s > 0 ? 40 : 0), 0.9, 0.6), { unlit: true }); R.draw("box", s * (W + 0.3), FLOOR + 3 + (id % 3), z + 2, 0.7, 0.9, 1.4, 0, 0, 0, "#394270", { spec: 0.4 }); }
      }
      for (const b of bars) { const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; R.draw("box", cx, cy, b.z, w, h, 0.5, 0, 0, 0, "#8a1c3c", { emis: hex3("#3a0414"), spec: 0.5, alpha: 1 }); for (const e of [b.y0, b.y1]) if (e > FLOOR + 0.1 && e < 4) R.draw("box", cx, e, b.z + 0.28, w, 0.16, 0.06, 0, 0, 0, "#ff9ab0", { unlit: true }); for (const e of [b.x0, b.x1]) if (Math.abs(e) < W - 0.1) R.draw("box", e, cy, b.z + 0.28, 0.16, h, 0.06, 0, 0, 0, "#ff9ab0", { unlit: true }); }
      for (const f of foes) { const em = hex3(f.hit > 0 ? "#8a6a6a" : "#2a0610"); if (f.k === "drone") { R.draw("sphere", f.x, f.y, f.z, 1.5, 1, 1.5, 0, 0, 0, "#b8405a", { spec: 0.8, emis: em }); R.draw("box", f.x, f.y, f.z, 2.8, 0.12, 0.6, 0, 0, Math.sin(f.ph * 5) * 0.25, "#6a2030", { emis: em }); R.draw("lsphere", f.x, f.y, f.z + 0.75, 0.5, 0.4, 0.3, 0, 0, 0, "#ffd23e", { unlit: true }); } else { R.draw("box", f.x, f.y, f.z, 1.6, 1.6, 1.6, 0, 0, 0.78, "#8a7a9a", { emis: em, spec: 0.5 }); R.draw("sphere", f.x, f.y, f.z + 0.7, 1.1, 1.1, 1.1, 0, 0, 0, "#ff5a3a", { unlit: true }); R.draw("box", f.x - Math.sign(f.x) * 0.9, f.y, f.z + 0.8, 1.2, 0.3, 0.3, 0, 0, 0, "#c8c0d8"); } }
      if (boss) { const em = hex3(boss.hit > 0 ? "#8a5a2a" : "#1a0a02"); R.draw("box", boss.x, boss.y, boss.z - 1, 7, 7, 1.5, 0, 0, G.t * 0.4, "#2a3050", { emis: em }); R.draw("torus", boss.x, boss.y, boss.z, 6.4, 6.4, 6.4, 0, 0, -G.t * 1.5, "#6ff7ff", { unlit: true }); R.draw("torus", boss.x, boss.y, boss.z + 0.4, 4.8, 4.8, 4.8, Math.sin(G.t) * 0.6, 0, G.t * 2, "#ffd23e", { unlit: true }); R.draw("sphere", boss.x, boss.y, boss.z, 3, 3, 3, 0, 0, 0, "#ff7a2a", { emis: em, unlit: true }); }
      for (const o of items) { const c = o.k === "triple" ? "#ffd23e" : "#4fd8ff"; R.draw("box", o.x, o.y, o.z, 0.9, 0.9, 0.9, G.t * 3, 0.7, 0, c, { unlit: true }); ghost(R, "fat", o.x, o.y, o.z, 2, 2, 2, 0, 0, G.t, c, { unlit: true, alpha: 0.6 }); }
      R.glowMode(true);
      for (const s of shots) R.draw("box", s.x, s.y, s.z, 0.12, 0.12, 2.4, 0, 0, 0, triple > 0 ? "#ffe38a" : "#7ffff0", { unlit: true });
      for (const o of ebul) { R.draw("sphere", o.x, o.y, o.z, 0.8, 0.8, 0.8, 0, 0, 0, "#ff5a3a", { unlit: true }); R.draw("sphere", o.x, o.y, o.z, 1.5, 1.5, 1.5, 0, 0, 0, "#ff5a3a", { unlit: true, alpha: 0.3 }); }
      R.glowMode(false);
      if (!dead && !(inv > 0 && Math.floor(G.t * 14) % 2)) {
        drawShip(R, G, px, py, 0, bank, { s: 1.15, acc: "#4fd8ff" });
        R.shadow(px, FLOOR, 0, 0.9, 1.1, 0.4);
      }
    },
    down: drag.down, move: drag.move, up: drag.up,
    key(e) { if (/^(Arrow|Key[WASD])/.test(e.code)) return true; }
  };
}));
  } catch (e) {
    console.warn("Suvreno 3D games skipped:", e && e.message || e);
  }
})();
