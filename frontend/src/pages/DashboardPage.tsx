import { useState, useEffect } from 'react'
import { MapPin, Target, CheckCircle, Clock, BarChart2, Mail, Phone, Globe } from 'lucide-react'
import api from '../api/client'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'

interface Stats {
  total_maps_listings: number
  qualified_maps: number
  raw_maps: number
  rejected_maps: number
  with_email: number
  with_phone: number
  with_website: number
}

interface StatCardProps {
  icon: React.ElementType
  label: string
  value: number | string
  sub?: string
  color: string
  bg: string
}

function StatCard({ icon: Icon, label, value, sub, color, bg }: StatCardProps) {
  return (
    <Card className="border-border/40 bg-card/60 backdrop-blur shadow-sm hover:border-border/80 hover:shadow-md transition-all group overflow-hidden">
      <CardContent className="p-4 sm:p-5 flex items-center gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105" style={{ background: bg }}>
          <Icon size={20} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-muted-foreground truncate">{label}</div>
          <div className="flex items-baseline gap-2">
            <div className="text-2xl font-bold tracking-tight text-foreground">{value}</div>
            {sub && <div className="text-[11px] font-medium text-muted-foreground/80 truncate">{sub}</div>}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function LoadingGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {[...Array(8)].map((_, i) => (
        <Card key={i} className="border-border/40 bg-card/40">
          <CardContent className="p-4 sm:p-5 flex items-center gap-4">
            <div className="h-10 w-10 shrink-0 rounded-lg bg-muted/50 animate-pulse" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-20 bg-muted/50 rounded animate-pulse" />
              <div className="h-6 w-16 bg-muted/50 rounded animate-pulse" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<Stats>('/dashboard/stats')
      .then(s => { setStats(s); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  return (
    <div className="w-full max-w-5xl mx-auto px-6 pb-16 pt-6">

      {error && (
        <div className="mb-6 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm font-medium text-destructive">
          ⚠ Could not load stats: {error}.
        </div>
      )}

      {loading ? <LoadingGrid /> : stats ? (
        <div className="flex flex-col gap-6">
          {/* Main Pipeline Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon={MapPin} label="Total Extracted" value={stats.total_maps_listings}
              color="#818cf8" bg="var(--indigo-bg)"
            />
            <StatCard
              icon={CheckCircle} label="Qualified Leads" value={stats.qualified_maps}
              color="#10b981" bg="var(--emerald-bg)"
            />
            <StatCard
              icon={Clock} label="Raw Leads" value={stats.raw_maps}
              color="#f59e0b" bg="var(--amber-bg)"
            />
            <StatCard
              icon={Target} label="Rejected Leads" value={stats.rejected_maps}
              color="#f43f5e" bg="var(--rose-bg)"
            />
          </div>

          {/* Data Enrichment Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              icon={Mail} label="Emails Found" value={stats.with_email}
              sub={`${Math.round((stats.with_email / (stats.total_maps_listings || 1)) * 100)}% coverage`}
              color="#22d3ee" bg="var(--cyan-bg)"
            />
            <StatCard
              icon={Phone} label="Phones Found" value={stats.with_phone}
              sub={`${Math.round((stats.with_phone / (stats.total_maps_listings || 1)) * 100)}% coverage`}
              color="#a855f7" bg="var(--purple-bg, rgba(168,85,247,0.15))"
            />
            <StatCard
              icon={Globe} label="Websites Found" value={stats.with_website}
              sub={`${Math.round((stats.with_website / (stats.total_maps_listings || 1)) * 100)}% coverage`}
              color="#10b981" bg="var(--emerald-bg)"
            />
          </div>

          {/* Data Qualification Pipeline */}
          <Card className="border-border/40 shadow-sm overflow-hidden bg-card/60 backdrop-blur mt-2">
            <CardHeader className="bg-muted/10 border-b border-border/40 py-4 px-6">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-indigo-400" />
                <CardTitle className="text-base font-semibold">Qualification Pipeline</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex flex-col gap-5">
                {[
                  { label: 'Qualified (Ready)', value: stats.qualified_maps, total: stats.total_maps_listings, color: '#10b981' },
                  { label: 'Raw (Needs Review)', value: stats.raw_maps, total: stats.total_maps_listings, color: '#f59e0b' },
                  { label: 'Rejected (Discarded)', value: stats.rejected_maps, total: stats.total_maps_listings, color: '#f43f5e' },
                ].map(({ label, value, total, color }) => {
                  const pct = total > 0 ? Math.round((value / total) * 100) : 0
                  return (
                    <div key={label}>
                      <div className="mb-1.5 flex justify-between items-baseline text-sm">
                        <span className="font-medium text-foreground/90">{label}</span>
                        <span className="font-bold text-sm" style={{ color }}>
                          {value} <span className="text-muted-foreground font-medium text-xs ml-1">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
                        <div
                          className="h-full rounded-full transition-all duration-1000 ease-out"
                          style={{ width: `${pct}%`, backgroundColor: color, boxShadow: `0 0 8px ${color}60` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  )
}
