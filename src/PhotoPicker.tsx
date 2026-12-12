import { useEffect, useMemo } from 'react'
import { Camera, X } from 'lucide-react'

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

      <label
        className={`mt-2 flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-3 text-sm font-semibold transition ${
          isLocked
            ? 'pointer-events-none border-slate-200 bg-slate-50 text-slate-400'
            : 'border-lime-300 bg-lime-50 text-lime-900 hover:bg-lime-100'
        }`}
      >
        <Camera size={18} />
        {isFull ? 'Photo limit reached' : photos.length === 0 ? 'Add photos' : 'Add more photos'}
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