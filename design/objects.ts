// Renders one chrome object for the screens the Figma file doesn't have yet, in the finish of
// the designer's chrome hands: banded "thermal" chrome (navy → electric blue → lavender → peach),
// white glints, transparent background. ?o=planet|box|disco|ring|coins|star  &gold=1
const q = new URLSearchParams(location.search)
const SHAPES = ['star', 'planet', 'box', 'disco', 'ring', 'coins'] as const
const shape = Math.max(0, SHAPES.indexOf((q.get('o') ?? 'star') as typeof SHAPES[number]))
const gold = q.has('gold') ? 1 : 0
const size = Number(q.get('size') ?? 1000)

const frag = `
precision highp float;
uniform vec2 uRes; uniform int uShape; uniform float uGold, uTurn, uTilt;
const float PI = 3.14159265;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdTorus(vec3 p, vec2 t){ return length(vec2(length(p.xz) - t.x, p.y)) - t.y; }
float sdCyl(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  float n = dot(i, vec3(1., 57., 113.));
  float a = fract(sin(n) * 43758.5), b = fract(sin(n + 1.) * 43758.5), c = fract(sin(n + 57.) * 43758.5), d = fract(sin(n + 58.) * 43758.5);
  float e = fract(sin(n + 113.) * 43758.5), f2 = fract(sin(n + 114.) * 43758.5), g = fract(sin(n + 170.) * 43758.5), h = fract(sin(n + 171.) * 43758.5);
  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, f2, f.x), mix(g, h, f.x), f.y), f.z);
}

// a four-point Y2K sparkle, puffed into 3D
float star(vec3 p){
  vec2 a = abs(p.xy);
  float d2 = pow(pow(a.x, .55) + pow(a.y, .55), 1. / .55) - .78; // astroid-ish outline
  float th = .17 * (1. - smoothstep(0., .95, length(p.xy)));         // thick in the middle, sharp at the tips
  return max(d2 * .55, abs(p.z) - th) - .015;
}

float map(vec3 p){
  p.xz *= rot(uTurn); p.yz *= rot(uTilt);
  if (uShape == 0) return star(p);
  if (uShape == 1) { // planet with a ring
    vec3 q = p; q.xy *= rot(.42); q.yz *= rot(.32);
    return min(length(p) - .55, max(sdTorus(q, vec2(.95, .055)) , -(sdTorus(q, vec2(.95, .02)))) );
  }
  if (uShape == 2) { // an open box, its lid floating off, a sphere getting out
    vec3 q = p - vec3(0., -.22, 0.); q.xz *= rot(.6);
    float shell = max(sdBox(q, vec3(.5)) - .03, -sdBox(q - vec3(0., .09, 0.), vec3(.44, .5, .44)));
    vec3 l = p - vec3(.05, .62, -.05); l.xy *= rot(-.42); l.xz *= rot(.6);
    float lid = sdBox(l, vec3(.54, .04, .54)) - .02;
    float ball = length(p - vec3(-.02, .3, 0.)) - .26;
    return min(min(shell, lid), ball);
  }
  if (uShape == 3) return length(p) - .82; // disco ball, faceted in shading
  if (uShape == 4) { // ring with a stone
    vec3 q = p; q.yz *= rot(1.2);
    float band = sdTorus(q, vec2(.6, .12));
    vec3 s = p - vec3(0., .7, 0.); s.y *= 1.2;
    float stone = (dot(abs(s), vec3(1.)) - .24) * .577;
    return smin(band, stone, .04);
  }
  // coins: a stack and one in the air
  float d = 1e3;
  for (int i = 0; i < 5; i++) {
    float f = float(i);
    vec3 c = p - vec3(sin(f * 2.3) * .06, -.62 + f * .15, cos(f * 1.7) * .05);
    d = min(d, sdCyl(c, .56, .05) - .015);
  }
  vec3 c = p - vec3(.22, .52, .05); c.xy *= rot(1.05); c.yz *= rot(.3);
  return min(d, sdCyl(c, .46, .045) - .015);
}

vec3 normalAt(vec3 p){
  vec2 e = vec2(.0012, -.0012);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

// the chrome hands' palette, dark to bright
vec3 ramp(float t){
  vec3 c0 = vec3(.02, .015, .05), c1 = vec3(.08, .1, .38), c2 = vec3(.22, .28, .95), c3 = vec3(.55, .55, 1.),
       c4 = vec3(.85, .72, 1.), c5 = vec3(1., .62, .42), c6 = vec3(1., .42, .16), c7 = vec3(1.);
  t = clamp(t, 0., 1.) * 7.;
  if (t < 1.) return mix(c0, c1, t); if (t < 2.) return mix(c1, c2, t - 1.); if (t < 3.) return mix(c2, c3, t - 2.);
  if (t < 4.) return mix(c3, c4, t - 3.); if (t < 5.) return mix(c4, c5, t - 4.); if (t < 6.) return mix(c5, c6, t - 5.);
  return mix(c6, c7, t - 6.);
}
vec3 goldRamp(float t){
  vec3 c0 = vec3(.03, .02, .01), c1 = vec3(.22, .12, .03), c2 = vec3(.62, .36, .1), c3 = vec3(.95, .68, .28), c4 = vec3(1., .88, .6), c5 = vec3(1.);
  t = clamp(t, 0., 1.) * 5.;
  if (t < 1.) return mix(c0, c1, t); if (t < 2.) return mix(c1, c2, t - 1.); if (t < 3.) return mix(c2, c3, t - 2.);
  if (t < 4.) return mix(c3, c4, t - 3.); return mix(c4, c5, t - 4.);
}

vec3 facet(vec3 n){
  float lat = floor(acos(clamp(n.y, -1., 1.)) / PI * 16. + .5) / 16. * PI;
  float lon = floor((atan(n.z, n.x) + PI) / (2. * PI) * 32. + .5) / 32. * 2. * PI - PI;
  return normalize(vec3(sin(lat) * cos(lon), cos(lat), sin(lat) * sin(lon)));
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  vec3 ro = vec3(0., 0., 4.2), rd = normalize(vec3(uv, -1.75));
  float t = 0.; bool hit = false;
  for (int i = 0; i < 160; i++) { float d = map(ro + rd * t); if (d < .0006) { hit = true; break; } t += d * .8; if (t > 9.) break; }
  if (!hit) { gl_FragColor = vec4(0.); return; }
  vec3 p = ro + rd * t, n = normalAt(p);
  if (uShape == 3) { vec3 q = p; q.xz *= rot(uTurn); q.yz *= rot(uTilt); vec3 fn = facet(normalize(q)); fn.yz *= rot(-uTilt); fn.xz *= rot(-uTurn); n = fn; }
  // a little liquid wobble in the surface so flat faces still pick up bands
  if (uShape != 3) n = normalize(n + .22 * (vec3(vnoise(p * 4.5), vnoise(p * 4.5 + 7.1), vnoise(p * 4.5 + 13.7)) - .5));
  vec3 r = reflect(rd, n);
  float fr = pow(1. - max(dot(-rd, n), 0.), 2.5);
  // banded liquid chrome: the reflection runs through the palette, bent by a little noise
  float band = .5 + .5 * r.y + .3 * (vnoise(r * 3.1 + 3.) - .5) + .2 * sin(r.x * 6. + r.z * 4.) + .12 * vnoise(p * 4.);
  band = fract(band * 2.15 + .1) * .82 + band * .18;
  band = pow(band, 1.25);
  vec3 col = mix(ramp(band), goldRamp(band), uGold);
  col = mix(col, uGold > .5 ? vec3(1., .9, .66) : vec3(.86, .8, 1.), fr * .55);
  // key light from above, like the Figma glow
  float spec = pow(max(dot(r, normalize(vec3(-.3, 1., .45))), 0.), 60.);
  col += spec * 1.4;
  col *= .42 + .58 * clamp(n.y * .5 + .6, 0., 1.);
  col = pow(col, vec3(1.12));
  gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
}`

const canvas = document.createElement('canvas')
canvas.width = canvas.height = size
canvas.style.cssText = `width:${size / devicePixelRatio}px;height:${size / devicePixelRatio}px;display:block`
document.body.appendChild(canvas)
const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false })!
const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s }
const prog = gl.createProgram()!
gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'))
gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog); gl.useProgram(prog)
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
const u = (n: string) => gl.getUniformLocation(prog, n)
gl.uniform2f(u('uRes'), size, size); gl.uniform1i(u('uShape'), shape); gl.uniform1f(u('uGold'), gold)
gl.uniform1f(u('uTurn'), Number(q.get('turn') ?? .5)); gl.uniform1f(u('uTilt'), Number(q.get('tilt') ?? .18))
gl.viewport(0, 0, size, size); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3)

// supersample: draw the WebGL frame into a 2D canvas, then add the four-point glints the hands have
const out = document.createElement('canvas'); out.width = out.height = size
const x = out.getContext('2d')!
x.drawImage(canvas, 0, 0)
const data = x.getImageData(0, 0, size, size).data
const bright: [number, number, number][] = []
for (let y = 4; y < size - 4; y += 6) for (let xx = 4; xx < size - 4; xx += 6) {
  const i = (y * size + xx) * 4, l = data[i] + data[i + 1] + data[i + 2]
  if (data[i + 3] > 200 && l > 700) bright.push([xx, y, l])
}
bright.sort((a, b) => b[2] - a[2])
const picked: [number, number][] = []
for (const [bx, by] of bright) { if (picked.length >= 6) break; if (picked.every(([px, py]) => Math.hypot(px - bx, py - by) > size * .14)) picked.push([bx, by]) }
x.globalCompositeOperation = 'lighter'
picked.forEach(([gx, gy], k) => {
  const L = size * (k === 0 ? .07 : .035 + (k % 3) * .008)
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const g = x.createLinearGradient(gx - dx * L, gy - dy * L, gx + dx * L, gy + dy * L)
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.strokeStyle = g; x.lineWidth = size * .0035; x.beginPath(); x.moveTo(gx - dx * L, gy - dy * L); x.lineTo(gx + dx * L, gy + dy * L); x.stroke()
  }
  const r = x.createRadialGradient(gx, gy, 0, gx, gy, L * .35); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = r; x.beginPath(); x.arc(gx, gy, L * .35, 0, Math.PI * 2); x.fill()
})
canvas.replaceWith(out)
out.style.cssText = canvas.style.cssText
document.body.dataset.ready = '1'
