import { useEffect, useRef, useState } from 'react'
import emblem from './assets/launch-emblem.png'

// Greets each person once, from 1 to 7 January, every year.
function greetingKey() {
  const now = new Date()
  if (now.getMonth() !== 0 || now.getDate() > 7) return null
  return `sitepulse-new-year-${now.getFullYear()}`
}

function wasSeen(key: string) {
  try {
    return localStorage.getItem(key) === 'seen'
  } catch {
    return false
  }
}

type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string }

export default function NewYear({ name }: { name: string }) {
  const [key] = useState(greetingKey)
  const [open, setOpen] = useState(() => key !== null && !wasSeen(key))
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!open || !canvas || !context) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const colors = ['#8ce600', '#ffffff', '#ffd54a', '#4fd1ff', '#ff7a90']
    let sparks: Spark[] = []
    let frame = 0
    let ticks = 0

    const resize = () => {
      canvas.width = canvas.clientWidth
      canvas.height = canvas.clientHeight
    }

    const burst = () => {
      const x = canvas.width * (0.15 + Math.random() * 0.7)
      const y = canvas.height * (0.08 + Math.random() * 0.38)
      const color = colors[Math.floor(Math.random() * colors.length)]
      for (let i = 0; i < 46; i++) {
        const angle = (Math.PI * 2 * i) / 46
        const speed = 1 + Math.random() * 2.6
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color })
      }
    }

    const draw = () => {
      context.clearRect(0, 0, canvas.width, canvas.height)
      if (ticks % 34 === 0) burst()
      ticks += 1
      sparks = sparks.filter((spark) => spark.life > 0)
      for (const spark of sparks) {
        spark.x += spark.vx
        spark.y += spark.vy
        spark.vx *= 0.98
        spark.vy = spark.vy * 0.98 + 0.03
        spark.life -= 0.013
        context.globalAlpha = Math.max(spark.life, 0)
        context.fillStyle = spark.color
        context.beginPath()
        context.arc(spark.x, spark.y, 2.2, 0, Math.PI * 2)
        context.fill()
      }
      frame = requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    draw()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [open])

  if (!open || !key) return null

  const year = key.slice(-4)
  const firstName = name.trim().split(/\s+/)[0]

  const close = () => {
    try {
      localStorage.setItem(key, 'seen')
    } catch {
      // Storage can be blocked; the greeting simply shows again next time.
    }
    setOpen(false)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={`Happy New Year ${year}`} className="fixed inset-0 z-[100] overflow-y-auto bg-[#04162e] text-white">
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 h-full w-full" />
      <div className="relative mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-6 py-10 text-center">
        <img src={emblem} alt="" className="h-20 w-auto" />
        <p className="mt-8 text-sm font-bold uppercase tracking-[0.3em] text-slate-300">Happy New Year</p>
        <p className="text-8xl font-extrabold leading-none tracking-tight text-[#8ce600]">{year}</p>
        {firstName && <h2 className="mt-5 break-words text-2xl font-extrabold">{firstName}, welcome to a new year!</h2>}
        <p className="mt-3 text-[15px] leading-7 text-slate-200">
          Thank you for building with us. May your projects finish on time, your teams stay safe and your year be full of success.
        </p>
        <p className="mt-4 text-xs font-semibold text-slate-400">From SITEPULSE and Bush Ventures</p>
        <button type="button" autoFocus onClick={close} className="mt-8 w-full rounded-full bg-[#8ce600] px-6 py-4 text-base font-extrabold text-[#04162e]">
          Start {year} strong
        </button>
      </div>
    </div>
  )
}
