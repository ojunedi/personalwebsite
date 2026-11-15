import { useEffect, useRef, useState } from 'react'
import { ASCII_PORTRAIT } from '../data/asciiPortrait'

const LINES = ASCII_PORTRAIT.split('\n')
const ROWS = LINES.length
const COLS = Math.max(...LINES.map((l) => l.length))
const GLITCH = '.:-=+*#%@/\\|_<>01'
const PHOTO_SRC = '/portrait-reveal.webp'

// Cheap deterministic noise so edge characters flicker without Math.random churn.
function hash(a: number, b: number, c: number) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

const setting = (name: string, fallback: number) =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || fallback

/**
 * ASCII portrait beside the name. Draws in line by line on load.
 * Hovering reveals the real photo underneath in a lumpy blob that follows the
 * cursor; around the blob's edge the characters scramble and dissolve.
 * Settings: --portrait-width, --portrait-reveal-size, --portrait-reveal-wobble (src/index.css).
 */
export default function AsciiPortrait() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rowRefs = useRef<(HTMLSpanElement | null)[]>([])
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!wrap || !canvas || !ctx) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let photo: HTMLImageElement | null = null // loaded on first hover
    let hovering = false
    let raf = 0
    let x = 0, y = 0, tx = 0, ty = 0 // blob position (smoothed) and target
    let r = 0 // blob base radius, grows on hover / shrinks on leave
    let phases = [0, 0, 0] // re-rolled each hover so every blob is a different shape
    const shown = LINES.slice()

    // Blob outline: a circle whose radius ripples with three slow sine waves.
    // Returns the radius in direction `angle` at time `t`.
    const radiusAt = (angle: number, t: number, base: number, wobble: number) => {
      const w = reduceMotion ? 0 : t
      return base * (1 + wobble * (
        0.5 * Math.sin(3 * angle + phases[0] + w * 0.0011) +
        0.3 * Math.sin(5 * angle + phases[1] - w * 0.0017) +
        0.2 * Math.sin(2 * angle + phases[2] + w * 0.0007)
      ))
    }

    const setRow = (i: number, text: string) => {
      if (shown[i] === text) return
      shown[i] = text
      const el = rowRefs.current[i]
      if (el) el.textContent = text + '\n'
    }

    const drawPhoto = (t: number, base: number, wobble: number, w: number, h: number) => {
      const dpr = window.devicePixelRatio || 1
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      if (base < 1 || !photo?.complete) return
      // Soft edge: stack the blob shape from 100% down to 40% size, each layer
      // adding opacity, so the photo is solid in the middle and fades at the rim.
      const LAYERS = 9
      for (let k = 0; k < LAYERS; k++) {
        const s = 1 - (k / (LAYERS - 1)) * 0.6
        ctx.globalAlpha = k === LAYERS - 1 ? 1 : 0.2
        ctx.beginPath()
        for (let a = 0; a <= 64; a++) {
          const ang = (a / 64) * Math.PI * 2
          const rad = radiusAt(ang, t, base * s, wobble)
          const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad
          if (a === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.fill()
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-in' // keep the photo only where the blob is
      ctx.drawImage(photo, 0, 0, w, h)
      ctx.globalCompositeOperation = 'source-over'
    }

    const tick = (t: number) => {
      const rect = wrap.getBoundingClientRect()
      const wobble = setting('--portrait-reveal-wobble', 0.15)
      const target = hovering ? setting('--portrait-reveal-size', 90) : 0
      x += (tx - x) * 0.18
      y += (ty - y) * 0.18
      r += (target - r) * 0.12

      drawPhoto(t, r, wobble, rect.width, rect.height)

      const cw = rect.width / COLS
      const rh = rect.height / ROWS
      const reach = r * (1 + wobble) // furthest the blob can extend
      const bucket = reduceMotion ? 0 : Math.floor(t / 70) // edge flicker rate
      for (let i = 0; i < ROWS; i++) {
        const cy = (i + 0.5) * rh
        if (r < 1 || Math.abs(cy - y) > reach) {
          setRow(i, LINES[i])
          continue
        }
        let out = ''
        const src = LINES[i]
        for (let j = 0; j < COLS; j++) {
          const ch = src[j] ?? ' '
          const dx = (j + 0.5) * cw - x, dy = cy - y
          const dist = Math.hypot(dx, dy)
          if (dist > reach) { out += ch; continue }
          const d = dist / radiusAt(Math.atan2(dy, dx), t, r, wobble)
          if (d >= 1) out += ch
          else if (d < 0.45) out += ' ' // photo shows through
          else {
            // edge ring: the closer to the center, the more characters drop out or glitch
            const k = (1 - d) / 0.55
            const n = hash(i, j, bucket)
            out += n < k * 0.55 ? ' ' : n < k * 0.9 ? GLITCH[Math.floor(hash(j, i, bucket + 7) * GLITCH.length)] : ch
          }
        }
        setRow(i, out)
      }

      if (hovering || r > 0.5) raf = requestAnimationFrame(tick)
      else {
        r = 0
        drawPhoto(t, 0, wobble, rect.width, rect.height)
        LINES.forEach((l, i) => setRow(i, l))
        raf = 0
      }
    }

    const start = () => { if (!raf) raf = requestAnimationFrame(tick) }
    const local = (e: PointerEvent) => {
      const rect = wrap.getBoundingClientRect()
      return [e.clientX - rect.left, e.clientY - rect.top] as const
    }
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (!photo) { photo = new Image(); photo.src = PHOTO_SRC }
      ;[tx, ty] = local(e)
      if (r < 1) {
        x = tx; y = ty // grow from where the cursor came in
        phases = phases.map(() => Math.random() * Math.PI * 2) // new random shape
      }
      hovering = true
      setHovered(true)
      start()
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      ;[tx, ty] = local(e)
      if (!hovering) onEnter(e)
    }
    const onLeave = () => { hovering = false; start() }

    // Start fetching the photo once the page is idle, so the first hover is instant.
    const idle = window.setTimeout(() => { if (!photo) { photo = new Image(); photo.src = PHOTO_SRC } }, 2500)

    wrap.addEventListener('pointerenter', onEnter)
    wrap.addEventListener('pointermove', onMove)
    wrap.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(idle)
      wrap.removeEventListener('pointerenter', onEnter)
      wrap.removeEventListener('pointermove', onMove)
      wrap.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <div
      ref={wrapRef}
      className="hidden lg:block absolute top-40 right-0 select-none cursor-crosshair"
      style={{ width: 'calc(var(--portrait-width) * 1px)' }}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none" />
      <pre
        aria-hidden="true"
        className="relative m-0 font-mono-ui text-ink pointer-events-none"
        style={{
          // JetBrains Mono characters are 0.6em wide, so the art is exactly --portrait-width px wide.
          fontSize: `calc(var(--portrait-width) * 1px / ${COLS * 0.6})`,
          lineHeight: 1.09,
          fontFeatureSettings: '"liga" 0, "calt" 0',
        }}
      >
        {LINES.map((line, i) => (
          <span
            key={i}
            ref={(el) => { rowRefs.current[i] = el }}
            className="ascii-row"
            style={{ animationDelay: `${300 + i * (900 / ROWS)}ms` }}
          >
            {line + '\n'}
          </span>
        ))}
      </pre>

      {/* Hint: fades in after the portrait draws, fades away after the first hover. */}
      <div
        className="absolute right-0 top-full mt-4 transition-opacity duration-700 pointer-events-none"
        style={{ opacity: hovered ? 0 : 1 }}
      >
        <p className="ascii-hint flex items-center gap-2 font-mono-ui uppercase tracking-[0.22em] text-ink-mute text-label-sm">
          <span className="blink text-ink-soft" style={{ fontSize: '1.3em', lineHeight: 1 }}>↑</span>
          Hover to reveal
        </p>
      </div>
    </div>
  )
}
