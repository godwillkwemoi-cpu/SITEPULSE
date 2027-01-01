import { useEffect, useMemo, useState } from 'react'
import { Camera, Images, X } from 'lucide-react'
import CameraCapture from './CameraCapture'

type PhotoPickerProps = {
  photos: File[]
  onChange: (photos: File[]) => void
  max: number
  disabled?: boolean
}

function PhotoPicker({ photos, onChange, max, disabled = false }: PhotoPickerProps) {
  const previews = useMemo(() => photos.map((photo) => URL.createObjectURL(photo)), [photos])

  useEffect(() => {
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [previews])

  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const isFull = photos.length >= max
  const isLocked = disabled || isFull

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">
          Photos <span className="font-normal text-slate-500">(optional)</span>
        </p>
        <span className="text-xs font-semibold text-slate-500">
          {photos.length}/{max}
        </span>
      </div>

      {isFull ? (
        <p className="mt-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm font-semibold text-slate-400">
          Photo limit reached
        </p>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setIsCameraOpen(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-lime-300 bg-lime-50 px-2 py-3 text-sm font-semibold text-lime-900 hover:bg-lime-100 disabled:opacity-50"
          >
            <Camera size={18} />
            Take photo
          </button>
          <label className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-lime-300 bg-lime-50 px-2 py-3 text-sm font-semibold text-lime-900 hover:bg-lime-100 ${isLocked ? 'pointer-events-none opacity-50' : ''}`}>
            <Images size={18} />
            Gallery
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              disabled={isLocked}
              onChange={(event) => {
                const picked = Array.from(event.target.files ?? [])
                onChange([...photos, ...picked].slice(0, max))
                event.target.value = ''
              }}
            />
          </label>
        </div>
      )}

      {isCameraOpen && (
        <CameraCapture
          onClose={() => setIsCameraOpen(false)}
          onPhoto={(photo) => {
            setIsCameraOpen(false)
            onChange([...photos, photo].slice(0, max))
          }}
        />
      )}

      {photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-4 gap-2">
          {photos.map((photo, index) => (
            <li
              key={`${photo.name}-${index}`}
              className="relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
            >
              <img src={previews[index]} alt="Chosen photo" className="h-full w-full object-cover" />
              <button
                type="button"
                aria-label="Remove photo"
                disabled={disabled}
                onClick={() => onChange(photos.filter((_, photoIndex) => photoIndex !== index))}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white disabled:opacity-50"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default PhotoPicker