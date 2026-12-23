// Žebrované sklo přes fotku. <figure class="sklo" data-sklo="začátek,konec" data-sklo-m="…"> (podíl šířky, kde sklo začíná).
// Kreslí se jen při scrollu a změně velikosti, v klidu nic neběží. Bez WebGL2 zůstane čistá fotka.
(function () {
  var VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = '#version 300 es\nprecision highp float;out vec4 o;uniform sampler2D t;uniform vec2 r,k,p;uniform float e,w,d;' +
    'vec2 uv(vec2 q){return q*k+p;}' +
    'void main(){vec2 q=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y);float x=q.x-e;' +
    'if(x<0.){vec3 c=texture(t,uv(q)).rgb;c*=1.-.34*exp(x/(w*.55));o=vec4(c,1.);return;}' +
    'float i=floor(x/w),f=x/w-i,c=f*2.-1.;' +
    'float s=c*(1.55+1.25*c*c);' +                               // lom: válcová čočka, u krajů strmější
    'vec2 m=vec2(e+(i+.5)*w+s*w*1.12,q.y+c*c*w*.10);' +
    'float g=1.12*(1.55+3.75*c*c);' +
    'vec3 b=textureGrad(t,uv(m),vec2(k.x*g*.8,0.),vec2(0.,k.y)).rgb;' +
    'float hr=1.-smoothstep(0.,2.2*d,min(f,1.-f)*w);' +             // spára mezi žebry
    'float sv=smoothstep(.30,.0,abs(f-.24))*.085;' +              // odlesk na levém boku žebra
    'b=b*(1.05-.30*c*c*c*c-.10*c)+sv*vec3(.86,.94,1.);' +
    'b=mix(b,b*.52,hr*.75);' +
    'float hrana=1.-smoothstep(1.2*d,2.4*d,x);b=mix(b,vec3(.84,.92,.90),hrana*.72);' +
    'o=vec4(b,1.);}';
  var klid = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function sklo(box) {
    var img = box.querySelector('img'), c = document.createElement('canvas');
    var gl = c.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;
    function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['r', 'k', 'p', 'e', 'w', 'd'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var zdroj = '', W = 0, H = 0, d = 1, ceka = false, hotovo = false;

    function textura() {
      if (img.currentSrc === zdroj || !img.naturalWidth) return;
      zdroj = img.currentSrc;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    function velikost() {
      var b = box.getBoundingClientRect(); d = Math.min(devicePixelRatio || 1, 2);
      W = b.width; H = b.height; c.width = Math.round(W * d); c.height = Math.round(H * d);
      gl.viewport(0, 0, c.width, c.height);
    }
    function kresli() {
      ceka = false;
      if (!zdroj || !W) return;
      var b = box.getBoundingClientRect();
      if (hotovo && (b.bottom < -50 || b.top > innerHeight + 50)) return;
      var m = innerWidth < 900 && box.dataset.skloM ? box.dataset.skloM : box.dataset.sklo;
      var ab = m.split(',').map(Number), a = ab[0], z = ab.length > 1 ? ab[1] : a;
      var vrch = b.top + scrollY, t = klid ? 0 : Math.min(1, Math.max(0, vrch < innerHeight * .6 ? scrollY / (H * .62) : (innerHeight * .92 - b.top) / (innerHeight * .8)));
      t = t * t * (3 - 2 * t);
      // stejné oříznutí jako object-fit: cover + object-position
      var iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(W / iw, H / ih);
      var op = getComputedStyle(img).objectPosition.split(' ').map(function (v) { return parseFloat(v) / 100; });
      var ox = (W - iw * s) * op[0], oy = (H - ih * s) * op[1];
      gl.uniform2f(U.r, c.width, c.height);
      gl.uniform2f(U.k, 1 / (iw * s * d), 1 / (ih * s * d));
      gl.uniform2f(U.p, -ox / (iw * s), -oy / (ih * s));
      gl.uniform1f(U.e, Math.round((a + (z - a) * t) * W * d));
      gl.uniform1f(U.w, Math.round(Math.max(20, Math.min(38, W * .0235)) * d));
      gl.uniform1f(U.d, d);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!hotovo) { hotovo = true; img.after(c); }
    }
    function pozadej() { if (!ceka) { ceka = true; requestAnimationFrame(kresli); } }
    function start() { textura(); velikost(); kresli(); }
    c.setAttribute('aria-hidden', 'true');
    c.addEventListener('webglcontextlost', function () { c.remove(); });
    img.addEventListener('load', start);
    if (img.complete && img.naturalWidth) start();
    new ResizeObserver(function () { if (zdroj) { velikost(); kresli(); } }).observe(box);
    if (!klid) addEventListener('scroll', pozadej, { passive: true });
  }
  document.querySelectorAll('.sklo').forEach(function (b) { try { sklo(b); } catch (e) {} });
})();
