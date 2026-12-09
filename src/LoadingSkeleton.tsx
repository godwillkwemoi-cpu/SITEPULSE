type LoadingPage = 'today' | 'projects' | 'daily-log' | 'reports' | 'tasks'

type LoadingSkeletonProps = {
  page: LoadingPage
}

function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-slate-200 ${className}`}
    />
  )
}

// Same pulse treatment, tuned for use on a dark navy surface
// (e.g. the Today page's featured project card).
function SkeletonBlockDark({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-slate-700 ${className}`}
    />
  )
}

function LoadingSkeleton({ page }: LoadingSkeletonProps) {
  return (
    <main
      role="status"
      aria-label={`Loading ${page.replace('-', ' ')} content`}
      className="mx-auto max-w-7xl px-5 py-7 lg:px-8 lg:py-10"
    >
      <span className="sr-only">Loading {page.replace('-', ' ')}…</span>

      <div className="mb-7 space-y-3">
        <SkeletonBlock className="h-3 w-28 rounded-full" />
        <SkeletonBlock className="h-9 w-56 max-w-full rounded-lg" />
        <SkeletonBlock className="h-4 w-72 max-w-full rounded-full" />
      </div>

      {page === 'today' && (
        <section className="space-y-5">
          {/* Featured project card — dark surface */}
          <div className="rounded-3xl bg-slate-900 p-6 shadow-sm sm:p-7">
            <SkeletonBlockDark className="h-3 w-40 rounded-full" />
            <SkeletonBlockDark className="mt-4 h-6 w-3/4" />
            <div className="mt-5 flex items-center justify-between">
              <SkeletonBlockDark className="h-3 w-16 rounded-full" />
              <SkeletonBlockDark className="h-4 w-10 rounded-full" />
            </div>
            <SkeletonBlockDark className="mt-2 h-1.5 w-full rounded-full" />
            <SkeletonBlockDark className="mt-5 h-11 w-full rounded-xl" />
          </div>

          {/* Today's plan — task list */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-3 flex items-center justify-between">
              <SkeletonBlock className="h-3 w-28 rounded-full" />
              <SkeletonBlock className="h-3 w-14 rounded-full" />
            </div>
            <div className="mb-3 flex gap-2">
              <SkeletonBlock className="h-7 w-24 rounded-full" />
              <SkeletonBlock className="h-7 w-28 rounded-full" />
            </div>
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 border-t border-slate-100 py-3 first:border-0"
              >
                <SkeletonBlock className="h-10 w-10 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <SkeletonBlock className="h-3.5 w-2/3" />
                  <SkeletonBlock className="h-3 w-1/3" />
                </div>
                <SkeletonBlock className="h-6 w-20 shrink-0 rounded-full" />
              </div>
            ))}
          </div>

          {/* Site issue banner */}
          <SkeletonBlock className="h-16 w-full rounded-2xl" />
        </section>
      )}

      {page === 'projects' && (
        <section className="grid gap-5 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <article
              key={index}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7"
            >
              <div className="flex items-start gap-4">
                <SkeletonBlock className="h-12 w-12 shrink-0 rounded-2xl" />
                <div className="flex-1 space-y-3">
                  <SkeletonBlock className="h-5 w-3/4" />
                  <SkeletonBlock className="h-4 w-1/2" />
                </div>
              </div>
              <SkeletonBlock className="mt-7 h-3 w-full rounded-full" />
              <div className="mt-6 flex gap-3">
                <SkeletonBlock className="h-9 w-28" />
                <SkeletonBlock className="h-9 w-24" />
              </div>
            </article>
          ))}
        </section>
      )}

      {page === 'daily-log' && (
        <section className="space-y-3">
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
            <SkeletonBlock className="h-12 flex-1" />
            <SkeletonBlock className="h-12 sm:w-48" />
          </div>
          {Array.from({ length: 4 }, (_, index) => (
            <article
              key={index}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <SkeletonBlock className="h-4 w-36" />
              <SkeletonBlock className="mt-4 h-4 w-full" />
              <SkeletonBlock className="mt-2 h-4 w-4/5" />
            </article>
          ))}
        </section>
      )}

      {page === 'reports' && (
        <section>
          <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <SkeletonBlock className="h-10 w-10 rounded-xl" />
                <SkeletonBlock className="mt-5 h-4 w-24" />
                <SkeletonBlock className="mt-2 h-8 w-16" />
              </div>
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <SkeletonBlock className="h-5 w-40" />
              <SkeletonBlock className="mt-6 h-3 w-full rounded-full" />
              <SkeletonBlock className="mt-4 h-4 w-24" />
            </div>
            <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <SkeletonBlock className="h-5 w-44" />
              <SkeletonBlock className="h-20 w-full" />
              <SkeletonBlock className="h-20 w-full" />
            </div>
          </div>
        </section>
      )}

      {page === 'tasks' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="flex items-center gap-4 border-b border-slate-100 py-4 last:border-0"
            >
              <SkeletonBlock className="hidden h-12 w-12 shrink-0 sm:block" />
              <div className="flex-1 space-y-2">
                <SkeletonBlock className="h-4 w-2/3" />
                <SkeletonBlock className="h-3 w-1/2" />
              </div>
              <SkeletonBlock className="h-7 w-20 rounded-full" />
            </div>
          ))}
        </section>
      )}
    </main>
  )
}

export default LoadingSkeleton