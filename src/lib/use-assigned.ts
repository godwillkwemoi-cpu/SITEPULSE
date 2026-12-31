import { useEffect, useState } from 'react'
import { loadCrewAssignments, loadEquipmentAssignments } from './assignments'

// Counts what is assigned to one project. The last count is kept for offline use.
export function useAssignedCounts(organizationId: string, projectId: string | undefined) {
  const key = `sitepulse.cache.assigned.${organizationId}.${projectId ?? ''}`
  const [loaded, setLoaded] = useState<{ key: string; crew: number; equipment: number } | null>(null)

  useEffect(() => {
    if (!projectId) return
    let cancelled = false
    Promise.all([
      loadCrewAssignments(organizationId, projectId),
      loadEquipmentAssignments(organizationId, projectId),
    ])
      .then(([crew, equipment]) => {
        const counts = { crew: crew.length, equipment: equipment.length }
        try {
          localStorage.setItem(key, JSON.stringify(counts))
        } catch {
          // The counts still show for this visit.
        }
        if (!cancelled) setLoaded({ key, ...counts })
      })
      .catch(() => {
        // Offline: the saved counts below are used.
      })
    return () => {
      cancelled = true
    }
  }, [organizationId, projectId, key])

  if (loaded?.key === key) return loaded
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as { crew: number; equipment: number } | null
  } catch {
    return null
  }
}
