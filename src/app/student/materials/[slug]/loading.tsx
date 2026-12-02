export default function StudentMaterialDetailLoading() {
  return (
    <div
      data-materi-page="true"
      aria-busy="true"
      aria-label="Memuat layar belajar materi"
      className="mx-auto max-w-[680px] space-y-6 pb-8"
    >
      <div className="space-y-3">
        <div className="h-4 w-32 rounded bg-surface-2" />
        <div className="h-8 w-4/5 rounded bg-surface-2" />
        <div className="h-1 w-full rounded-full bg-surface-2" />
      </div>

      <div className="space-y-3 pt-4">
        <div className="h-5 w-full rounded bg-surface-2" />
        <div className="h-5 w-11/12 rounded bg-surface-2" />
        <div className="h-5 w-4/5 rounded bg-surface-2" />
      </div>
    </div>
  );
}
