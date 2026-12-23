import { CardGridSkeleton, PageHeaderSkeleton } from "@/components/dashboard/skeletons"

export default function Loading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton />
      <CardGridSkeleton count={3} />
    </div>
  )
}
