import { useEffect, useRef, useState } from 'react'
import type { Eyes } from '../lib/types'
import { useHaunt } from '../lib/haunt'

/**
 * The engineered face. Runs entirely on this device, in WebGL.
 *
 * A stranger's photo (the "base") with your face blended in through a soft oval,
 * aligned on the eyes and mirrored the way you see yourself. People trust faces
 * that resemble their own (DeBruine 2002), so a con artist would want exactly this.
 * `self` is how much of you is in it: 0 = stranger, 1 = you.
 * `intensity` adds the wrongness: eyes a touch larger, a smile a touch wider,
 * colour cooled, and the eyes drift toward your pointer.
 * Falls back to a CSS-filtered image when WebGL is unavailable.
 */
export const STRANGER = { src: '/personas/stranger.jpg', eyes: { l: [0.396, 0.324], r: [0.599, 0.324] } as Eyes }

type Props = {
  /** your photo (object URL or same-origin path); never uploaded */
  src: string
  eyes: Eyes
  self?: number
  intensity?: number
  mirror?: boolean
  glitch?: boolean
  className?: string
  alt: string
}

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`

const FRAG = `
precision highp float;
uniform sampler2D u_base;
uniform sampler2D u_you;
uniform vec2 u_bL;      // base eyes, canvas uv
uniform vec2 u_bR;
uniform vec2 u_look;
uniform float u_k;
uniform float u_self;
uniform float u_ca;     // canvas aspect w/h
uniform float u_ua;     // your photo aspect w/h
uniform vec2 u_cover;   // base cover scale
uniform vec2 u_offset;  // base cover offset
uniform mat2 u_M;       // canvas aspect space -> your photo aspect space
uniform vec2 u_BL;      // base left eye, canvas aspect space
uniform vec2 u_UL;      // matching eye in your (mirrored) photo, aspect space
uniform float u_mirror;
uniform float u_slice;
uniform float u_sliceY;
varying vec2 v_uv;

float falloff(vec2 p, vec2 c, float r) {
  vec2 d = p - c; d.x *= u_ca;
  return 1.0 - smoothstep(0.0, r, length(d));
}

void main() {
  vec2 p = v_uv;
  if (u_slice != 0.0 && abs(p.y - u_sliceY) < 0.035) p.x += u_slice;

  vec2 mid = (u_bL + u_bR) * 0.5;
  float sep = distance(vec2(u_bL.x * u_ca, u_bL.y), vec2(u_bR.x * u_ca, u_bR.y));
  float r = sep * 0.62;

  // eyes drift toward the viewer's pointer
  vec2 look = u_look * sep * 0.05 * u_k;
  p -= look * (falloff(p, u_bL, r) + falloff(p, u_bR, r));
  // eyes slightly magnified
  float mag = 0.14 * u_k;
  p -= (p - u_bL) * mag * falloff(p, u_bL, r * 0.8) + (p - u_bR) * mag * falloff(p, u_bR, r * 0.8);
  // a smile a little too wide
  vec2 mouth = vec2(mid.x, mid.y + sep * 1.0);
  float wm = falloff(p, mouth, sep * 0.75);
  p.x = mouth.x + (p.x - mouth.x) * (1.0 - 0.12 * u_k * wm);

  vec3 base = texture2D(u_base, clamp(p * u_cover + u_offset, 0.0, 1.0)).rgb;

  vec2 P = vec2(p.x * u_ca, p.y);
  vec2 U = u_UL + u_M * (P - u_BL);
  vec2 yu = vec2(U.x / u_ua, U.y);
  if (u_mirror > 0.5) yu.x = 1.0 - yu.x;
  vec3 you = texture2D(u_you, clamp(yu, 0.0, 1.0)).rgb;

  // soft face oval around the base face
  vec2 fc = vec2(mid.x * u_ca, mid.y + sep * 0.5);
  vec2 e = (P - fc) / vec2(sep * 1.25, sep * 1.8);
  float mask = 1.0 - smoothstep(0.72, 1.0, length(e));
  float a = clamp(u_self * mask + max(0.0, (u_self - 0.75) * 4.0) * (1.0 - mask), 0.0, 1.0);
  vec3 c = mix(base, you, a);

  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(l), 0.2 * u_k);
  c *= vec3(1.0 - 0.05 * u_k, 1.0 + 0.01 * u_k, 1.0 + 0.06 * u_k);
  float pupil = max(falloff(p, u_bL, sep * 0.06), falloff(p, u_bR, sep * 0.06));
  c *= 1.0 - 0.15 * u_k * pupil;
  gl_FragColor = vec4(c, 1.0);
}`

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader')
  return s
}

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export function UncannyFace({ src, eyes, self = 0.45, intensity = 0.6, mirror = true, glitch = false, className, alt }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const live = useRef({ self, intensity, mirror, glitch })
  const [haunt] = useHaunt()
  const fullRef = useRef(haunt === 'full')
  fullRef.current = haunt === 'full'
  live.current = { self, intensity, mirror, glitch }
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let raf = 0
    let disposed = false
    const look = { x: 0, y: 0, tx: 0, ty: 0 }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      if (!fullRef.current) return
      look.tx = Math.max(-1, Math.min(1, (e.clientX - (rect.left + rect.width / 2)) / (window.innerWidth / 2)))
      look.ty = Math.max(-1, Math.min(1, (e.clientY - (rect.top + rect.height * 0.35)) / (window.innerHeight / 2)))
    }
    window.addEventListener('pointermove', onMove)
    const cleanupListeners = () => window.removeEventListener('pointermove', onMove)

    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false })
    if (!gl) {
      setFallback(true)
      return cleanupListeners
    }
    let prog: WebGLProgram
    try {
      prog = gl.createProgram()!
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT))
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link')
    } catch {
      setFallback(true)
      return cleanupListeners
    }
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'a_pos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const names = ['u_base', 'u_you', 'u_bL', 'u_bR', 'u_look', 'u_k', 'u_self', 'u_ca', 'u_ua', 'u_cover', 'u_offset', 'u_M', 'u_BL', 'u_UL', 'u_mirror', 'u_slice', 'u_sliceY'] as const
    const U = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<(typeof names)[number], WebGLUniformLocation | null>

    const texBase = gl.createTexture()
    const texYou = gl.createTexture()
    const upload = (tex: WebGLTexture | null, unit: number, img: HTMLImageElement) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }

    let baseImg: HTMLImageElement | null = null
    let youImg: HTMLImageElement | null = null
    Promise.all([load(STRANGER.src), load(src)])
      .then(([b, y]) => {
        if (disposed) return
        baseImg = b
        youImg = y
        upload(texBase, 0, b)
        upload(texYou, 1, y)
        gl.uniform1i(U.u_base, 0)
        gl.uniform1i(U.u_you, 1)
      })
      .catch(() => !disposed && setFallback(true))

    let nextGlitch = performance.now() + 2500 + Math.random() * 3000
    let glitchUntil = 0

    const draw = (now: number) => {
      if (disposed) return
      raf = requestAnimationFrame(draw)
      if (!baseImg || !youImg) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
      const ca = w / h
      const ia = baseImg.naturalWidth / baseImg.naturalHeight
      let sx = 1, sy = 1
      if (ca > ia) sy = ia / ca
      else sx = ca / ia
      const ox = (1 - sx) * 0.5
      const oy = (1 - sy) * 0.35
      const bl: [number, number] = [(STRANGER.eyes.l[0] - ox) / sx, (STRANGER.eyes.l[1] - oy) / sy]
      const br: [number, number] = [(STRANGER.eyes.r[0] - ox) / sx, (STRANGER.eyes.r[1] - oy) / sy]
      const { self: s, intensity: k, mirror: m, glitch: g } = live.current
      // similarity transform from canvas aspect space to (mirrored) photo aspect space
      const ua = youImg.naturalWidth / youImg.naturalHeight
      const uL = m ? [1 - eyes.r[0], eyes.r[1]] : eyes.l
      const uR = m ? [1 - eyes.l[0], eyes.l[1]] : eyes.r
      const BL = [bl[0] * ca, bl[1]], BR = [br[0] * ca, br[1]]
      const UL = [uL[0] * ua, uL[1]], UR = [uR[0] * ua, uR[1]]
      const vb = [BR[0] - BL[0], BR[1] - BL[1]]
      const vu = [UR[0] - UL[0], UR[1] - UL[1]]
      const scale = Math.hypot(vu[0], vu[1]) / Math.hypot(vb[0], vb[1])
      const th = Math.atan2(vu[1], vu[0]) - Math.atan2(vb[1], vb[0])
      const c = Math.cos(th) * scale, sn = Math.sin(th) * scale
      gl.uniformMatrix2fv(U.u_M, false, [c, sn, -sn, c])
      gl.uniform2f(U.u_BL, BL[0], BL[1])
      gl.uniform2f(U.u_UL, UL[0], UL[1])
      gl.uniform2f(U.u_bL, bl[0], bl[1])
      gl.uniform2f(U.u_bR, br[0], br[1])
      if (!fullRef.current) { look.tx = 0; look.ty = 0 }
      look.x += (look.tx - look.x) * 0.06
      look.y += (look.ty - look.y) * 0.06
      gl.uniform2f(U.u_look, reduced ? 0 : look.x, reduced ? 0 : look.y)
      gl.uniform1f(U.u_k, k)
      gl.uniform1f(U.u_self, s)
      gl.uniform1f(U.u_ca, ca)
      gl.uniform1f(U.u_ua, ua)
      gl.uniform2f(U.u_cover, sx, sy)
      gl.uniform2f(U.u_offset, ox, oy)
      gl.uniform1f(U.u_mirror, m ? 1 : 0)
      let slice = 0
      if (g && !reduced && fullRef.current) {
        if (now > nextGlitch) {
          glitchUntil = now + 70
          nextGlitch = now + 2200 + Math.random() * 4000
          gl.uniform1f(U.u_sliceY, 0.2 + Math.random() * 0.6)
        }
        if (now < glitchUntil) slice = (Math.random() > 0.5 ? 1 : -1) * 0.03
      }
      gl.uniform1f(U.u_slice, slice)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      cleanupListeners()
      gl.deleteTexture(texBase)
      gl.deleteTexture(texYou)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
    }
  }, [src, eyes.l[0], eyes.l[1], eyes.r[0], eyes.r[1]])

  if (fallback) {
    // No WebGL: show the stranger with your photo faintly over it.
    return (
      <div className={className} role="img" aria-label={alt} style={{ position: 'relative', overflow: 'hidden' }}>
        <img src={STRANGER.src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 35%' }} />
        <img src={src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 35%', opacity: Math.min(1, self), transform: mirror ? 'scaleX(-1)' : undefined, filter: `saturate(${1 - 0.2 * intensity})` }} />
      </div>
    )
  }
  return <canvas ref={canvasRef} className={className} role="img" aria-label={alt} />
}
