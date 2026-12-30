// The flowing colour band: a few soft colour fields, pushed around by slow waves.
const VERTEX = "attribute vec2 a0;varying vec2 v;void main(){v=a0*.5+.5;gl_Position=vec4(a0,0.,1.);}";
const FRAGMENT = `precision highp float;
varying vec2 v; uniform float t; uniform float a; uniform float h;
float w(vec2 p,float k,float s){return sin(p.x*k+t*s+sin(p.y*k*.8-t*s*.7)*1.3);}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
void main(){
  vec2 p=vec2(v.x*a,1.-(1.-v.y)/h); // h: the share of the canvas the band covers, so the whole palette always fits in it
  vec2 q=p+vec2(w(p.yx,2.1,.32),w(p,1.7,.26))*.13;
  q+=vec2(w(q.yx,3.4,-.21),w(q,2.9,.3))*.05;
  float x=q.x/a,y=q.y;
  vec3 coral=lin(vec3(.94,.31,.16)),pink=lin(vec3(.93,.2,.47)),amber=lin(vec3(1.,.66,.2)),indigo=lin(vec3(.35,.38,1.)),cyan=lin(vec3(.13,.77,.96)),violet=lin(vec3(.6,.27,.93));
  vec3 c=mix(coral,amber,smoothstep(.62,-.15,y)*smoothstep(.62,.25,x)*.95);
  c=mix(c,pink,smoothstep(.26,.52,x+.12*y));
  c=mix(c,violet,smoothstep(.5,.68,x-.05*y)*.8);
  c=mix(c,indigo,smoothstep(.56,.78,x));
  c=mix(c,cyan,smoothstep(.78,1.08,x+.22*(y-.45)));
  c+=.045*w(q+.3,4.,.4)*c;
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5; // hides banding
  gl_FragColor=vec4(pow(c,vec3(1./2.2))+grain/160.,1.);
}`;

const SCALE = 0.5; // soft colour needs no more pixels than this
const FRAME = 1000 / 31;

/**
 * Paints the band on a canvas. `height()` gives the band's height in CSS pixels; it is followed smoothly.
 * With `still`, it paints one frame and only repaints when asked. Returns null where WebGL is missing.
 */
export function startFlow(canvas, { height, still }) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "a0");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const [T, A, H] = ["t", "a", "h"].map((n) => gl.getUniformLocation(program, n));

  let frame = 0, last = 0, shown = height(), seen = true;
  const paint = () => {
    const w = canvas.clientWidth, full = canvas.clientHeight;
    if (!w || !full) return;
    const pw = Math.round(w * SCALE), ph = Math.round(full * SCALE);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; gl.viewport(0, 0, pw, ph); }
    gl.uniform1f(H, Math.max(0.05, shown / full));
    gl.uniform1f(A, w / Math.max(1, shown));
    gl.uniform1f(T, still ? 10 : performance.now() / 1000 + 6); // one clock for every page, so the colours never jump
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    if (now - last < FRAME) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    shown += (height() - shown) * (1 - Math.exp(-dt * 5));
    paint();
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (still) { shown = height(); paint(); } else if (seen && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
  const size = new ResizeObserver(() => { if (still) run(); else paint(); });
  eye.observe(canvas);
  size.observe(canvas);
  document.addEventListener("visibilitychange", run);
  run();
  return {
    refresh: () => { if (still) run(); },
    stop: () => {
      cancelAnimationFrame(frame); eye.disconnect(); size.disconnect();
      document.removeEventListener("visibilitychange", run);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
