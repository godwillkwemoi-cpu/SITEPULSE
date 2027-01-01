import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Images, SwitchCamera, X } from 'lucide-react'

type CameraCaptureProps = {
  onPhoto: (photo: File) => void
  onClose: () => void
}

// A live camera inside the app, so no phone can swap it for the gallery.
function CameraCapture({ onPhoto, onClose }: CameraCaptureProps) {
  const video = useRef<HTMLVideoElement>(null)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stream: MediaStream | null = null
    let closed = false
    setReady(false)
    setError('')

    async function start() {
      try {
        const next = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        })
        if (closed) {
          next.getTracks().forEach((track) => track.stop())
          return
        }
        stream = next
        if (video.current) {
          video.current.srcObject = next
          await video.current.play()
        }
      } catch (cause) {
        if (closed) return
        const name = cause instanceof DOMException ? cause.name : ''
        setError(
          name === 'NotAllowedError'
            ? 'The camera is blocked. Allow the camera for SitePulse in your phone settings, then try again.'
            : 'The camera could not start. Close other camera apps, then try again.',
        )
      }
    }

    void start()
    return () => {
      closed = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [facing, attempt])

  function capture() {
    const source = video.current
    if (!source || !source.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = source.videoWidth
    canvas.height = source.videoHeight
    canvas.getContext('2d')?.drawImage(source, 0, 0)
    setReady(false)
    canvas.toBlob(
      (blob) => {
        if (blob) onPhoto(new File([blob], `site-photo-${Date.now()}.jpg`, { type: 'image/jpeg' }))
      },
      'image/jpeg',
      0.92,
    )
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Camera" className="fixed inset-0 z-[70] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-base font-semibold">Take a site photo</p>
        <button type="button" aria-label="Close camera" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
          <X size={22} />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <video ref={video} playsInline muted onPlaying={() => setReady(true)} className="h-full w-full object-contain" />
        {error ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
            <p role="alert" className="text-sm leading-6">{error}</p>
            <button type="button" onClick={() => setAttempt((count) => count + 1)} className="min-h-11 rounded-full bg-[#8ce600] px-6 text-sm font-bold text-[#04142d]">
              Try again
            </button>
          </div>
        ) : (
          !ready && <p className="absolute inset-0 flex items-center justify-center text-sm">Opening camera…</p>
        )}
      </div>

      <div className="grid grid-cols-3 items-center justify-items-center px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4">
        <label className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/15">
          <Images size={22} />
          <input
            type="file"
            accept="image/*"
            aria-label="Choose from gallery"
            className="sr-only"
            onChange={(event) => {
              const photo = event.target.files?.[0]
              if (photo) onPhoto(photo)
            }}
          />
        </label>
        <button type="button" aria-label="Take photo" disabled={!ready} onClick={capture} className="h-20 w-20 rounded-full border-4 border-white p-1 disabled:opacity-40">
          <span className="block h-full w-full rounded-full bg-[#8ce600]" />
        </button>
        <button type="button" aria-label="Switch camera" onClick={() => setFacing((side) => (side === 'environment' ? 'user' : 'environment'))} className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
          <SwitchCamera size={22} />
        </button>
      </div>
    </div>,
    document.body,
  )
}

export default CameraCapture
