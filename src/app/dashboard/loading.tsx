import { SkeletonBar, SkeletonPage } from "@/components/Skeleton";

// This route sits outside admin/layout.tsx, so it isn't wrapped by that
// layout's own container — it wraps itself the same way its page.tsx does.
export default function AdminDashboardLoading() {
  return (
    <SkeletonPage>
      <div className="mx-auto max-w-6xl space-y-8 px-5 py-6 md:px-10 md:py-10">
        <div>
          <SkeletonBar className="h-8 w-48" />
          <SkeletonBar className="mt-2 h-4 w-64" />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-neutral-200 bg-white p-5">
              <SkeletonBar className="h-3 w-24" />
              <SkeletonBar className="mt-4 h-8 w-12" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonPage>
  );
}
