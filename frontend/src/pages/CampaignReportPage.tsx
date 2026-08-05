import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, XCircle, MailOpen, Clock, Activity, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { format, parseISO } from 'date-fns'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'
import api from '../api/client'

import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'

interface RecipientData {
  id: number
  status: string
  email: string
  name: string
  sent_at: string | null
  opened_at: string | null
}

interface ReportData {
  campaign: {
    id: number
    name: string
    status: string
  }
  metrics: {
    total: number
    sent: number
    opened: number
    failed: number
    pending: number
  }
  recipients: RecipientData[]
}

export default function CampaignReportPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const res = await api.get<ReportData>(`/campaigns/${id}/report`)
        setData(res)
      } catch (err: any) {
        toast.error("Failed to load report", { description: err.response?.data?.detail || err.message })
      } finally {
        setLoading(false)
      }
    }
    fetchReport()
    // Poll every 30s
    const interval = setInterval(fetchReport, 30000)
    return () => clearInterval(interval)
  }, [id])

  if (loading && !data) {
    return <div className="w-full flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  }

  if (!data) return null

  const openRate = data.metrics.sent > 0 ? ((data.metrics.opened / data.metrics.sent) * 100).toFixed(1) : 0
  const deliveryRate = data.metrics.total > 0 ? ((data.metrics.sent / data.metrics.total) * 100).toFixed(1) : 0

  // Mock chart data for now, ideally derived from recipients list grouped by day
  const chartData = data.recipients.reduce((acc: any[], curr) => {
    if (curr.sent_at) {
      const day = format(parseISO(curr.sent_at), 'MMM dd')
      const existing = acc.find(item => item.name === day)
      if (existing) {
        existing.sent += 1
        if (curr.opened_at) existing.opened += 1
      } else {
        acc.push({ name: day, sent: 1, opened: curr.opened_at ? 1 : 0 })
      }
    }
    return acc
  }, [])

  return (
    <div className="w-full max-w-6xl mx-auto px-6 pb-16 pt-6">
      <Button variant="ghost" onClick={() => navigate('/campaigns')} className="mb-6 -ml-4 text-muted-foreground">
        <ArrowLeft className="h-4 w-4 mr-2" /> Back to Campaigns
      </Button>

      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <Activity className="h-7 w-7 text-primary" />
            {data.campaign.name}
            <Badge variant={data.campaign.status === 'completed' ? 'secondary' : 'default'} className="ml-2 uppercase text-xs">
              {data.campaign.status}
            </Badge>
          </h2>
          <p className="text-muted-foreground mt-1">Real-time performance analytics and recipient tracking.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-blue-500" /> Total Sent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data.metrics.sent}</div>
            <p className="text-xs text-muted-foreground mt-1">{deliveryRate}% of {data.metrics.total} leads</p>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <MailOpen className="h-4 w-4 text-emerald-500" /> Opened
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-500">{data.metrics.opened}</div>
            <p className="text-xs text-muted-foreground mt-1">{openRate}% Open Rate</p>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-500" /> Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data.metrics.pending}</div>
            <p className="text-xs text-muted-foreground mt-1">In dispatch queue</p>
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <XCircle className="h-4 w-4 text-destructive" /> Failed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{data.metrics.failed}</div>
            <p className="text-xs text-muted-foreground mt-1">Bounced / Errors</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        <Card className="lg:col-span-2 border-border/40 shadow-sm bg-card/60 backdrop-blur">
          <CardHeader>
            <CardTitle>Engagement Timeline</CardTitle>
            <CardDescription>Emails sent vs opened over time</CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length > 0 ? (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorSent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorOpened" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                    <Area type="monotone" dataKey="sent" stroke="#3b82f6" fillOpacity={1} fill="url(#colorSent)" name="Sent" />
                    <Area type="monotone" dataKey="opened" stroke="#10b981" fillOpacity={1} fill="url(#colorOpened)" name="Opened" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
               <div className="h-[300px] w-full flex items-center justify-center text-muted-foreground border border-dashed rounded-lg">
                 No engagement data yet.
               </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur">
          <CardHeader>
            <CardTitle>Delivery Overview</CardTitle>
            <CardDescription>Current campaign status</CardDescription>
          </CardHeader>
          <CardContent>
             <div className="space-y-4">
                <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
                  <span className="text-sm font-medium">Delivery Rate</span>
                  <span className="font-bold">{deliveryRate}%</span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-lg bg-emerald-500/10 text-emerald-500">
                  <span className="text-sm font-medium">Open Rate</span>
                  <span className="font-bold">{openRate}%</span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
                  <span className="text-sm font-medium">Remaining Queue</span>
                  <span className="font-bold">{data.metrics.pending}</span>
                </div>
             </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur">
        <CardHeader>
          <CardTitle>Recipient Activity Log</CardTitle>
          <CardDescription>Detailed tracking for all {data.metrics.total} leads in this campaign.</CardDescription>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lead</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent At</TableHead>
              <TableHead>Opened At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.recipients.map(r => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="text-muted-foreground">{r.email}</TableCell>
                <TableCell>
                  {r.status === 'opened' && <Badge variant="success" className="bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25">Opened</Badge>}
                  {r.status === 'sent' && <Badge variant="secondary" className="bg-blue-500/15 text-blue-500 hover:bg-blue-500/25">Sent</Badge>}
                  {r.status === 'pending' && <Badge variant="outline">Pending</Badge>}
                  {r.status === 'failed' && <Badge variant="destructive">Failed</Badge>}
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {r.sent_at ? format(parseISO(r.sent_at), 'MMM d, h:mm a') : '-'}
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {r.opened_at ? format(parseISO(r.opened_at), 'MMM d, h:mm a') : '-'}
                </TableCell>
              </TableRow>
            ))}
            {data.recipients.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No recipients found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
