import { useMemo, useState } from 'react'
import { CalendarDays, FileText, Search } from 'lucide-react'

type SiteUpdate = {
  id: string
  text: string
  type: string
  createdAt: string
}

type DailyLogProps = {
  updates: SiteUpdate[]
}

function DailyLog({ updates }: DailyLogProps) {
  const [search, setSearch] = useState('')
  const [selectedType, setSelectedType] = useState('All')

  const updateTypes = [
    'All',
    ...Array.from(new Set(updates.map((update) => update.type))),
  ]

  const filteredUpdates = useMemo(() => {
    const query = search.trim().toLowerCase()

    return updates.filter((update) => {
      const matchesType =
        selectedType === 'All' || update.type === selectedType

      const matchesSearch =
        !query ||
        update.text.toLowerCase().includes(query) ||
        update.type.toLowerCase().includes(query)

      return matchesType && matchesSearch
    })
  }, [updates, search, selectedType])

  return (
    <main className="mx-auto max-w-4xl px-5 py-7 lg:px-8 lg:py-10">
      <section className="mb-7">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
          Site records
        </p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Daily log
        </h1>
        <p className="mt-2 text-slate-600">
          Browse and search the updates recorded for your site.
        </p>
      </section>

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex sm:items-center sm:gap-3">
        <label className="relative block flex-1">
          <span className="sr-only">Search updates</span>
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search site updates"
            className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
          />
        </label>

        <label className="mt-3 block sm:mt-0 sm:w-48">
          <span className="sr-only">Filter by update type</span>
          <select
            value={selectedType}
            onChange={(event) => setSelectedType(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
          >
            {updateTypes.map((type) => (
              <option key={type} value={type}>
                {type === 'All' ? 'All update types' : type}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium text-slate-600">
          {filteredUpdates.length}{' '}
          {filteredUpdates.length === 1 ? 'update' : 'updates'}
        </p>
      </div>

      {filteredUpdates.length > 0 ? (
        <section className="space-y-3">
          {filteredUpdates.map((update) => (
            <article
              key={update.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
                  <FileText size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {update.type}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <CalendarDays size={14} />
                      {new Date(update.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-800">
                    {update.text}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <FileText size={28} className="mx-auto text-slate-400" />
          <h2 className="mt-3 font-semibold text-slate-800">
            {updates.length === 0 ? 'No site updates yet' : 'No matching updates'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {updates.length === 0
              ? 'Add an update from the Today screen and it will appear here.'
              : 'Try another search or choose a different update type.'}
          </p>
        </div>
      )}
    </main>
  )
}

export default DailyLog