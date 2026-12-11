import { useEffect, useRef } from "react";

/**
 * Full-bleed WebGL night sky. A slow nebula, twinkling stars, and a telescope
 * aperture that opens once on load ("first light"). Falls back to the CSS
 * background if WebGL is unavailable; freezes when reduced motion is set.
 */
const FRAG = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_open;
uniform vec2 u_mouse;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float a = hash(i), b = hash(i+vec2(1.,0.)), c = hash(i+vec2(0.,1.)), d = hash(i+vec2(1.,1.));
  vec2 u = f*f*(3.-2.*f);
  return mix(a,b,u.x) + (c-a)*u.y*(1.-u.x) + (d-b)*u.x*u.y;
}
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }

float stars(vec2 uv, float scale, float t){
  vec2 g = uv*scale; vec2 id = floor(g); vec2 f = fract(g)-.5;
  float h = hash(id);
  if (h < .92) return 0.;
  vec2 off = vec2(hash(id+1.3), hash(id+7.1))-.5;
  float d = length(f-off*.7);
  float tw = .55+.45*sin(t*(1.5+h*3.)+h*40.);
  return smoothstep(.06, 0., d) * tw * (h-.92)*12.5;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5*u_res) / u_res.y;
  vec2 par = (u_mouse-.5)*.04;
  float t = u_time;

  // Night: indigo depth with a faint gold/teal nebula
  vec3 col = vec3(.039,.059,.173);
  float n = fbm(uv*1.6 + par*2. + vec2(t*.01, -t*.006));
  float n2 = fbm(uv*3.1 - vec2(t*.008, t*.004));
  col += vec3(.95,.76,.31) * pow(n, 3.2) * .22;
  col += vec3(.37,.90,.79) * pow(n2, 4.) * .14;

  float s = stars(uv+par, 38., t) + stars(uv+par*.6, 70., t*1.3)*.7 + stars(uv+par*.3, 120., t*.8)*.5;
  col += vec3(1., .96, .88) * s;

  // Telescope aperture: a soft iris that opens to reveal the sky
  float r = length(uv);
  float radius = mix(0.0, 1.6, u_open);
  float iris = smoothstep(radius, radius-.18, r);
  float ring = smoothstep(.012, 0., abs(r-radius)) * (1.-u_open) * 1.4;
  col = col*iris + vec3(.95,.76,.31)*ring;

  // Vignette
  col *= 1. - .35*pow(r, 1.6);
  gl_FragColor = vec4(col, 1.);
}`;

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

export function Starfield() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uOpen = gl.getUniformLocation(prog, "u_open");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");

    let mouse = [0.5, 0.5];
    const onMove = (e: PointerEvent) => {
      mouse = [e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight];
    };
    window.addEventListener("pointermove", onMove);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const open = reduce ? 1 : Math.min(1, Math.max(0, (t - 0.3) / 2.4));
      const eased = 1 - Math.pow(1 - open, 3);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduce ? 0 : t);
      gl.uniform1f(uOpen, eased);
      gl.uniform2f(uMouse, mouse[0], mouse[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} className="fl-sky" aria-hidden="true" />;
}
