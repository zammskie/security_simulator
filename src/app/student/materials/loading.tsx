export default function StudentMaterialsLoading() {
  return (
    <div
      data-materi-page="true"
      aria-busy="true"
      aria-label="Memuat daftar materi"
      className="mx-auto max-w-[780px] space-y-8 pb-6"
    >
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-6">
        <div className="h-3.5 w-28 rounded bg-surface-2" />
        <div className="h-7 w-3/4 rounded bg-surface-2" />
        <div className="h-4 w-48 rounded bg-surface-2" />
        <div className="h-1 w-full max-w-md rounded-full bg-surface-2" />
      </div>

      <div className="divide-y divide-line border-y border-line">
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="space-y-2.5 py-5">
            <div className="h-5 w-2/3 rounded bg-surface-2" />
            <div className="h-4 w-full max-w-xl rounded bg-surface-2" />
            <div className="h-3.5 w-44 rounded bg-surface-2" />
          </div>
        ))}
      </div>
    </div>
  );
}
