export default function StudentDashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Memuat Beranda"
      data-dashboard-loading="true"
      className="space-y-5"
    >
      <div className="space-y-2">
        <div className="h-8 w-44 animate-pulse rounded-lg bg-surface-2 motion-reduce:animate-none" />
        <div className="h-4 w-56 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="h-52 animate-pulse rounded-[22px] bg-[#0E1330]/80 motion-reduce:animate-none" />
        </div>
        <div className="space-y-5 lg:col-span-5">
          <div className="h-28 animate-pulse rounded-[22px] bg-surface-2 motion-reduce:animate-none" />
          <div className="h-24 animate-pulse rounded-2xl bg-surface-2 motion-reduce:animate-none" />
        </div>
      </div>
      <span className="sr-only">Memuat Beranda...</span>
    </div>
  );
}
