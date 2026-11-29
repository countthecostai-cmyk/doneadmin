import { BrandLoader } from "@/components/brand/BrandLoader";

// Root-level fallback: /admin/layout.tsx runs an async `requireAdmin()`
// Supabase check before it returns any JSX (including the max-w-6xl
// wrapper), so per-route loading.tsx files below it can only cover a
// page's own fetch — they can't cover that gate. This boundary, one level
// up, covers the gate too on first navigation into any route.
export default function RootLoading() {
  return <BrandLoader variant="admin" />;
}
