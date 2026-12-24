import { ChartSkeleton, PageHeaderSkeleton, StatRowSkeleton, TableSkeleton } from "@/components/dashboard/skeletons"

export default function Loading() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeaderSkeleton actions={false} />
      <StatRowSkeleton />
      <div className="grid gap-6 xl:grid-cols-3">
        <ChartSkeleton className="xl:col-span-2" />
        <ChartSkeleton />
      </div>
      <TableSkeleton rows={5} columns={4} toolbar={false} />
    </div>
  )
}
