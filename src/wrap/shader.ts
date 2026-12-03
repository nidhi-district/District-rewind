/* One plate per screen, plus a plate without its picture for the screens that put the words
   first. uRevA / uRevB say how far each screen's picture has risen in (0 = words only).

   Between two screens the picture changes with one of these moves, scrubbed by your finger:
   0 melt       the chrome flows into the next picture (the crossed-fingers hand only)
   1 shutter    vertical strips roll up one after another
   2 iris       the portal: the next screen opens in a circle from the subject, with a lit edge
   3 burn       the picture burns away along a hot edge, like film
   4 swipe      a liquid wave carries the next screen up (food → fries)
   5 swipeDown  the same wave, falling from the top
   6 drip       the next screen pours down from the top in drips
   7 bulge      the next screen swells up from below in one round wave
   8 clip       the hand video, scrubbed by the scroll ("Guess who made the cut?" → "YOU")

   A clip screen (uVA / uVB) is its background plate with the current video frame laid over it:
   the video's own black (uVKey) is keyed out and the rest is lightened onto the plate, so the
   chrome keeps its deep blacks and the corner glow stays.

   At rest (uF = 0) the plate is drawn untouched, so each screen looks exactly as designed. */

export const MOVES = { melt: 0, shutter: 1, iris: 2, burn: 3, swipe: 4, swipeDown: 5, drip: 6, bulge: 7, clip: 8 } as const

export const vert = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0., 1.); }`

export const frag = `
precision highp float;
uniform sampler2D uA, uB, uAbg, uBbg, uV;
uniform vec4 uVRA, uVRB;   // where the clip sits for each side, in 0..1 of the screen
uniform float uVA, uVB;    // 1 when that side is a clip screen and the video is ready
uniform vec3 uVKey;        // the clip's own black
uniform vec4 uRect;      // the 402 × 874 screen in canvas pixels: x, y, w, h (y from the top)
uniform vec2 uRes;
uniform float uF, uTime, uIdle, uAmt, uRevA, uRevB;
uniform int uMode;
uniform vec2 uFocA, uFocB; // where each screen's subject sits (0..1)

const float PI = 3.14159265;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.02 + 3.1; a *= .5; } return s; }
vec2 flow(vec2 p){
  float e = .03;
  return vec2(fbm(p + vec2(0., e)) - fbm(p - vec2(0., e)), -(fbm(p + vec2(e, 0.)) - fbm(p - vec2(e, 0.)))) / (2. * e);
}
float ease(float t){ t = clamp(t, 0., 1.); return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.; }

vec3 tex(sampler2D t, vec2 uv){ return texture2D(t, clamp(uv, vec2(.0005), vec2(.9995))).rgb; }
// a screen: its background, and its picture rising in from below as it is revealed
vec3 scene(sampler2D full, sampler2D bg, float r, vec2 uv){
  if (r > .999) return tex(full, uv);
  vec3 b = tex(bg, uv);
  if (r < .001) return b;
  vec3 p = tex(full, uv + vec2(0., .07 * (1. - r) * (1. - r)));
  float m = smoothstep(0., 1., clamp(r * 1.5 - (1. - uv.y) * .5, 0., 1.));
  return mix(b, p, m);
}
vec3 clip(sampler2D bg, vec4 rect, vec2 uv){
  vec3 b = tex(bg, uv);
  vec2 q = (uv - rect.xy) / rect.zw;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return b;
  vec3 v = texture2D(uV, q).rgb;
  float k = dot(uVKey, vec3(.3, .59, .11));
  float l = dot(v, vec3(.3, .59, .11));
  v *= smoothstep(k + .012, k + .07, l);
  return max(b, v);
}
vec3 SA(vec2 uv){ return uVA > .5 ? clip(uAbg, uVRA, uv) : scene(uA, uAbg, uRevA, uv); }
vec3 SB(vec2 uv){ return uVB > .5 ? clip(uBbg, uVRB, uv) : scene(uB, uBbg, uRevB, uv); }
vec3 splitA(vec2 uv, vec2 d){ return vec3(SA(uv + d).r, SA(uv).g, SA(uv - d).b); }
vec3 splitB(vec2 uv, vec2 d){ return vec3(SB(uv + d).r, SB(uv).g, SB(uv - d).b); }

void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 uv = (px - uRect.xy) / uRect.zw;
  float f = uF, m = sin(PI * f);
  vec2 idle = flow(uv * 2.2 + vec2(uTime * .05, -uTime * .04)) * .0016 * uIdle;
  if (f < .0001) { gl_FragColor = vec4(SA(uv + idle), 1.); return; }
  vec2 asp = vec2(402., 874.) / 874.;
  vec3 c;

  if (uMode == 8 && uVA > .5) {
    // the clip is scrubbed by the page itself: one picture, the rect already set for this point
    c = SA(uv);
  } else if (uMode == 1) {
    // shutter: seven strips, each one rolling up a beat after the last
    float n = 7., s = floor(uv.x * n);
    float p = ease(f * 1.75 - s / n * .75);
    float top = 1. - p;
    if (uv.y >= top) c = SB(vec2(uv.x, uv.y - top));
    else c = SA(vec2(uv.x, uv.y + p)) * (1. - .45 * p);
    c += vec3(1.) * exp(-pow((uv.y - top) * 160., 2.)) * .35 * step(.001, p) * step(p, .999);
  } else if (uMode == 2) {
    // portal from the outgoing subject
    float d = length((uv - uFocA) * asp);
    float r = ease(f) * 1.15;
    vec2 a = uFocA + (uv - uFocA) / (1. + .25 * f);
    vec2 b = uFocB + (uv - uFocB) / (1. + .18 * (1. - f));
    vec3 ca = SA(a) * (1. - .5 * f), cb = SB(b);
    c = mix(cb, ca, smoothstep(r - .006, r + .006, d));
    float ring = exp(-pow((d - r) * 55., 2.)) * m;
    c += ring * mix(vec3(.62, .55, 1.), vec3(1., .62, .38), .5 + .5 * sin(atan(uv.y - uFocA.y, uv.x - uFocA.x) * 3. + uTime * 2.));
  } else if (uMode == 3) {
    // film burn
    float n = fbm(uv * vec2(2.6, 3.6) + 4.);
    float t = f * 1.3 - .15;
    float w = smoothstep(n - .035, n + .035, t);
    vec3 ca = SA(uv), cb = SB(uv);
    float near = exp(-pow((t - n) * 34., 2.)) * m;
    c = mix(ca * (1. + near * .35), cb, w);
    c += near * vec3(1., .45, .15) * .42 + exp(-pow((t - n) * 90., 2.)) * vec3(1., .86, .66) * .5 * m;
  } else if (uMode >= 4 && uMode <= 7) {
    // the liquid swipe family
    float p = ease(f);
    float x = uv.x;
    float shape;
    if (uMode == 6) {
      // drips: a few long fingers of the new screen run ahead of the edge
      shape = .03 * sin(x * PI * 3. + f * 4.);
      for (int k = 0; k < 5; k++) {
        float fk = float(k);
        float cx = .1 + fk * .2 + .05 * sin(fk * 3.7);
        shape += (.06 + .05 * h21(vec2(fk, 2.))) * exp(-pow((x - cx) * (16. + 6. * h21(vec2(fk, 5.))), 2.));
      }
    } else if (uMode == 7) {
      shape = .14 * exp(-pow((x - .5) * 2.6, 2.)) + .015 * sin(x * PI * 6. + f * 6.);
    } else {
      shape = sin(x * PI * 2. + f * 5.) * .05 + sin(x * PI * 5. - f * 3.) * .02;
    }
    shape *= m;
    float glow;
    if (uMode == 5 || uMode == 6) {
      // falling from the top
      float edge = p + shape;
      if (uv.y <= edge) c = SB(vec2(uv.x, uv.y + (1. - p)));
      else c = SA(vec2(uv.x, uv.y - p * .6)) * (1. - .4 * p);
      glow = exp(-pow((uv.y - edge) * 90., 2.));
    } else {
      // rising from the bottom
      float edge = 1. - p - shape;
      if (uv.y >= edge) c = SB(vec2(uv.x, uv.y - (1. - p)));
      else c = SA(vec2(uv.x, uv.y + p * .6)) * (1. - .4 * p);
      glow = exp(-pow((uv.y - edge) * 90., 2.));
    }
    c += vec3(.75, .65, 1.) * glow * .5 * m;
  } else {
    // melt
    vec2 v = flow(uv * vec2(1.6, 2.4) + vec2(uTime * .03, f * 1.4));
    vec2 dA = v * .03 * uAmt * m * (.35 + f), dB = v * .03 * uAmt * m * (1.35 - f);
    vec2 a = uFocA + (uv - uFocA) / (1. + .10 * f) + dA;
    vec2 b = uFocB + (uv - uFocB) / (1. + .10 * (f - 1.)) - dB;
    vec2 dir = normalize(v + 1e-4) * .0035 * uAmt * m;
    vec3 ca = splitA(a + idle, dir), cb = splitB(b + idle, dir);
    float n = fbm(uv * vec2(2.2, 3.4) + 7.);
    float w = smoothstep(n - .28, n + .28, f * 1.56 - .28);
    c = mix(ca, cb, w);
    c += c * .22 * clamp(w * (1. - w) * 4., 0., 1.) * m;
  }
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`
