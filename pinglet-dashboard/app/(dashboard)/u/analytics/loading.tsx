import { ChartSkeleton, PageHeaderSkeleton, StatRowSkeleton } from "@/components/dashboard/skeletons"

export default function Loading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton actions={false} />
      <StatRowSkeleton />
      <div className="grid gap-6 xl:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
      <ChartSkeleton />
    </div>
  )
}
