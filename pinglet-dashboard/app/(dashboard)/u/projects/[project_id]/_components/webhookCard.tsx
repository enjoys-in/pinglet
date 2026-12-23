import { ChevronRight, Plus, Webhook } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import type { WebhookResponse } from '@/lib/interfaces/webhook.interface'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { SectionCard } from '@/components/dashboard/section-card'
import { EmptyState } from '@/components/dashboard/empty-state'
import { cn } from '@/lib/utils'

/**
 * Webhooks are configured per account (they have no project relation in the API),
 * so this card lists the account's webhooks — each one fires for every project.
 */
const WebhookCard = ({ webhooks, loading = false }: { webhooks: WebhookResponse[]; loading?: boolean }) => {
  return (
    <SectionCard
      title="Webhooks"
      description="Account-wide, triggered for all of your projects"
      icon={Webhook}
      flush
      actions={
        <Button asChild variant="ghost" size="sm">
          <Link href="/u/webhooks">Manage</Link>
        </Button>
      }
    >
      {loading ? (
        <div className="divide-y">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-2 px-5 py-3.5">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : webhooks.length > 0 ? (
        <div className="divide-y">
          {webhooks.map((webhook) => (
            <Link
              key={webhook.id}
              href={`/u/webhooks/${webhook.id}`}
              className="group flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-muted/50"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span
                    className={cn('h-1.5 w-1.5 shrink-0 rounded-full', webhook.is_active ? 'bg-success' : 'bg-muted-foreground/60')}
                    aria-label={webhook.is_active ? 'Active' : 'Inactive'}
                  />
                  <span className="truncate text-sm font-medium">{webhook.name || `Webhook #${webhook.id}`}</span>
                  <Badge variant="muted" className="font-mono text-[10px] uppercase">
                    {webhook.type}
                  </Badge>
                </div>
                <p className="numeric truncate pl-3.5 text-xs text-muted-foreground">
                  {(webhook.triggers_on ?? []).length} event{(webhook.triggers_on ?? []).length === 1 ? '' : 's'}
                  {typeof webhook.triggers === 'number' ? ` · ${webhook.triggers} deliveries` : ''}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          compact
          icon={Webhook}
          title="No webhooks configured"
          description="Set up webhooks to receive real-time updates."
          action={
            <Button asChild size="sm">
              <Link href="/u/webhooks/create">
                <Plus className="mr-2 h-4 w-4" />
                Add webhook
              </Link>
            </Button>
          }
        />
      )}
    </SectionCard>
  )
}

export default WebhookCard
