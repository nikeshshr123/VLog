/* The front-page moon: a sphere drawn in a WebGL shader, lit from the true direction of the sun for
   tonight's phase. Craters cast real shadows along the terminator. If WebGL is missing, the SVG moon stays. */
(function () {
  'use strict';
  var canvas = document.getElementById('moon3d');
  if (!canvas) return;
  var wrap = canvas.parentElement;
  var gl = null;
  try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); } catch (e) { /* stay flat */ }
  if (!gl) return;

  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uTime;uniform float uPhase;uniform float uFlip;uniform float uEclipse;',
    'uniform vec3 uLit;uniform vec3 uSea;uniform vec3 uDark;uniform vec2 uTilt;',
    'float hash(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
    'vec3 hash3(vec3 p){return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);}',
    'float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);',
    ' return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),',
    '  mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}',
    'float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec3(1.7);a*=.5;}return s;}',
    'void craters(vec3 q,float scale,float strength,inout vec3 bump,inout float alb){',
    ' vec3 p=q*scale;vec3 ip=floor(p),fp=fract(p);',
    ' for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){',
    '  vec3 g=vec3(float(x),float(y),float(z));vec3 h=hash3(ip+g);',
    '  if(h.z<0.5)continue;',
    '  vec3 c=g+h-fp;float rad=0.16+0.3*h.x*h.y;float d=length(c)/rad;',
    '  if(d<1.45){',
    '   float rim=smoothstep(1.45,1.0,d)*smoothstep(0.5,1.0,d);',
    '   float bowl=1.-smoothstep(0.,1.,d);',
    '   vec3 dir=normalize(c+1e-5);',
    '   bump+=dir*(d<1.0?1.0:-1.0)*rim*strength;',
    '   alb+=rim*0.10-bowl*0.07;',
    '  }}}',
    'mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}',
    'mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}',
    'void main(){',
    ' vec2 uv=(gl_FragCoord.xy*2.-uRes)/min(uRes.x,uRes.y);',
    ' float R=0.74;float r=length(uv)/R;float d=max(r-1.,0.);',
    ' vec3 col=vec3(0.);float alpha=0.;',
    ' float edge=smoothstep(1.0,0.985,r);',
    ' if(uEclipse>0.5){',
    '  float ang=atan(uv.y,uv.x);',
    '  float rays=fbm(vec3(cos(ang)*2.2,sin(ang)*2.2,uTime*0.06));',
    '  float fine=fbm(vec3(cos(ang)*8.,sin(ang)*8.,uTime*0.1+4.));',
    '  float cor=(exp(-d*(3.2+7.0*(1.-rays)))*0.75+exp(-d*13.)*0.8*fine+exp(-d*70.)*1.3)*smoothstep(1.0,0.72,length(uv));',
    '  float a=clamp(cor,0.,1.);',
    '  col=mix(uLit,vec3(1.),exp(-d*26.))*a;alpha=a;',
    '  col=mix(col,vec3(0.006),edge);alpha=mix(alpha,1.,edge);',
    ' }else{',
    '  float aL=6.2831853*uPhase;',
    '  vec3 L=normalize(vec3(sin(aL)*uFlip,0.,-cos(aL)));',
    '  float k=(1.-cos(aL))*.5;',
    '  float w=length(L.xy);',
    '  float bias=clamp(0.5+0.5*dot(normalize(uv+1e-5),L.xy/max(w,1e-3)),0.,1.);',
    '  float fade=smoothstep(1.0,0.72,length(uv));',
    '  float halo=(exp(-d*6.0)*0.40*(0.2+0.8*k)+exp(-d*1.7)*0.11*k)*mix(1.,bias*1.6,w)*fade;',
    '  col=uLit*halo;alpha=halo;',
    '  if(r<1.0){',
    '   vec3 n=vec3(uv/R,sqrt(1.-r*r));',
    '   mat3 rot=rotY(uTilt.x*0.35+sin(uTime*0.07)*0.10)*rotX(uTilt.y*0.25+cos(uTime*0.05)*0.05);',
    '   vec3 q=rot*n;',
    '   float seas=smoothstep(0.44,0.56,fbm(q*1.7+vec3(3.1,0.,1.3)))*0.85+smoothstep(0.5,0.62,fbm(q*3.4+vec3(9.2)))*0.3;',
    '   float fine=fbm(q*7.0)*0.6+fbm(q*24.0)*0.4;',
    '   vec3 bump=vec3(0.);float alb=0.;',
    '   craters(q,4.5,0.36,bump,alb);craters(q+7.3,10.0,0.30,bump,alb);craters(q+13.1,21.0,0.22,bump,alb);',
    '   vec3 nb=normalize(n+(bump*rot)*0.9);',
    '   float albedo=clamp(0.94-seas*0.66+(fine-.5)*0.34+alb*(1.-seas*0.5),0.,1.);',
    '   vec3 base=mix(uSea,uLit,albedo);',
    '   float nd=dot(nb,L);float ng=dot(n,L);',
    '   float lit=smoothstep(-0.03,0.22,nd)*smoothstep(-0.07,0.05,ng);',
    '   lit*=0.74+0.26*clamp(nd,0.,1.);',
    '   float limb=0.80+0.20*sqrt(n.z);',
    '   vec3 surf=base*lit*limb+uDark*(1.-lit)*(0.55+0.4*albedo);',
    '   col=mix(col,surf,edge);alpha=mix(alpha,1.,edge);',
    '  }',
    ' }',
    ' gl_FragColor=vec4(col,alpha);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('moon shader:', gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  var vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  var prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['uRes', 'uTime', 'uPhase', 'uFlip', 'uEclipse', 'uLit', 'uSea', 'uDark', 'uTilt'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  var css = getComputedStyle(document.documentElement);
  function rgb(name, fallback) {
    var v = (css.getPropertyValue(name) || '').trim();
    var m = /^#([0-9a-f]{6})$/i.exec(v); var n = parseInt(m ? m[1] : fallback, 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  gl.uniform3fv(U.uLit, rgb('--moon', 'ece8dc'));
  gl.uniform3fv(U.uSea, rgb('--moon-sea', 'a9a79f'));
  gl.uniform3fv(U.uDark, rgb('--moon-dark', '1a2044'));
  gl.uniform1f(U.uPhase, parseFloat(canvas.dataset.phase) || 0);
  gl.uniform1f(U.uFlip, canvas.dataset.south === '1' ? -1 : 1);
  gl.uniform1f(U.uEclipse, canvas.dataset.eclipse === '1' ? 1 : 0);

  var still = canvas.dataset.motion === '0' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tx = 0, ty = 0, cx = 0, cy = 0, visible = true, raf = 0, last = 0, shown = false;

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), b = canvas.getBoundingClientRect();
    var w = Math.max(2, Math.round(b.width * dpr)), h = Math.max(2, Math.round(b.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.uniform2f(U.uRes, w, h);
  }
  function render(t) {
    cx += (tx - cx) * 0.05; cy += (ty - cy) * 0.05;
    gl.uniform1f(U.uTime, t / 1000); gl.uniform2f(U.uTilt, cx, cy);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!shown) { shown = true; wrap.classList.add('is-3d'); }
  }
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!visible || t - last < 33) return;
    last = t; render(t);
  }
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); wrap.classList.remove('is-3d'); });

  size(); render(0);
  window.addEventListener('resize', function () { size(); render(performance.now()); });
  if (still) return;
  window.addEventListener('pointermove', function (e) { tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5; }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(canvas);
  document.addEventListener('visibilitychange', function () { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(loop); });
  raf = requestAnimationFrame(loop);
})();
