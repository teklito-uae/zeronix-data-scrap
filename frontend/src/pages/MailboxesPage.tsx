import { useState, useEffect } from 'react'
import { Mail, Plus, Trash2, Edit2, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/client'

import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'

interface Mailbox {
  id: number
  email: string
  provider: string
  smtp_host?: string
  smtp_port?: number
  smtp_user?: string
  daily_limit: number
  cool_off_seconds: number
  status: string
}

export default function MailboxesPage() {
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({
    email: '',
    provider: 'smtp',
    smtp_host: '',
    smtp_port: 587,
    smtp_user: '',
    smtp_pass: '',
    imap_host: '',
    imap_port: 993,
    daily_limit: 100,
    cool_off_seconds: 300
  })
  const [saving, setSaving] = useState(false)

  const fetchMailboxes = () => {
    setLoading(true)
    api.get<Mailbox[]>('/email/mailboxes')
      .then(d => { setMailboxes(d); setLoading(false) })
      .catch(() => {
        setLoading(false)
        toast.error("Failed to load mailboxes")
      })
  }

  useEffect(() => { fetchMailboxes() }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const loadId = toast.loading("Verifying IMAP/SMTP credentials and sending test email...")
    try {
      await api.post('/email/mailboxes', form)
      setShowAdd(false)
      toast.success("Mailbox verified and added successfully", { id: loadId })
      fetchMailboxes()
      setForm({
        email: '', provider: 'smtp', smtp_host: '', smtp_port: 587, 
        smtp_user: '', smtp_pass: '', imap_host: '', imap_port: 993,
        daily_limit: 100, cool_off_seconds: 300
      })
    } catch (err: any) {
      console.error(err)
      toast.error("Failed to verify mailbox", { 
        id: loadId,
        description: err.response?.data?.detail || err.message 
      })
      // Even if failed, we refresh because backend might have saved it with "error" status
      fetchMailboxes()
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this mailbox?")) return
    try {
      await api.del(`/email/mailboxes/${id}`)
      toast.success("Mailbox deleted")
      fetchMailboxes()
    } catch (err: any) {
      console.error(err)
      toast.error("Failed to delete mailbox", { description: err.response?.data?.detail || err.message })
    }
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-6 pb-16 pt-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Mail className="h-6 w-6 text-primary" /> Mailbox Management
          </h2>
          <p className="text-muted-foreground mt-1">Connect SMTP or OAuth accounts to send personalized campaigns.</p>
        </div>
        <Button onClick={() => setShowAdd(!showAdd)}>
          <Plus className="mr-2 h-4 w-4" /> Add Mailbox
        </Button>
      </div>

      {showAdd && (
        <Card className="mb-8 border-border/40 shadow-sm bg-card/60 backdrop-blur">
          <CardHeader>
            <CardTitle>Connect New Mailbox</CardTitle>
            <CardDescription>Enter your SMTP credentials to send emails via this mailbox.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Email Address</label>
                  <Input required type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="you@domain.com" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Provider</label>
                  <Select value={form.provider} onValueChange={v => setForm({...form, provider: v})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="smtp">Custom SMTP / App Password</SelectItem>
                      <SelectItem value="oauth_gmail">Gmail OAuth (Coming Soon)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {form.provider === 'smtp' && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">SMTP Host</label>
                      <Input required value={form.smtp_host} onChange={e => setForm({...form, smtp_host: e.target.value})} placeholder="smtp.gmail.com" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">SMTP Port</label>
                      <Input required type="number" value={form.smtp_port} onChange={e => setForm({...form, smtp_port: parseInt(e.target.value)})} placeholder="587" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">SMTP Username</label>
                      <Input required value={form.smtp_user} onChange={e => setForm({...form, smtp_user: e.target.value})} placeholder="Username / Email" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">SMTP Password / App Password</label>
                      <Input required type="password" value={form.smtp_pass} onChange={e => setForm({...form, smtp_pass: e.target.value})} placeholder="••••••••" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">IMAP Host</label>
                      <Input required value={form.imap_host} onChange={e => setForm({...form, imap_host: e.target.value})} placeholder="imap.gmail.com" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">IMAP Port</label>
                      <Input required type="number" value={form.imap_port} onChange={e => setForm({...form, imap_port: parseInt(e.target.value)})} placeholder="993" />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Daily Send Limit</label>
                  <Input required type="number" value={form.daily_limit} onChange={e => setForm({...form, daily_limit: parseInt(e.target.value)})} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Cool-off Seconds (between emails)</label>
                  <Input required type="number" value={form.cool_off_seconds} onChange={e => setForm({...form, cool_off_seconds: parseInt(e.target.value)})} />
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-4">
                <Button type="button" variant="ghost" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Button>
                <Button type="submit" disabled={saving}>
                  {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying & Saving...</> : "Test Connection & Save"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Daily Limit</TableHead>
              <TableHead>Cool-off</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
            ) : mailboxes.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No mailboxes connected.</TableCell></TableRow>
            ) : (
              mailboxes.map(mb => (
                <TableRow key={mb.id}>
                  <TableCell className="font-medium">{mb.email}</TableCell>
                  <TableCell><Badge variant="secondary" className="uppercase text-[10px]">{mb.provider}</Badge></TableCell>
                  <TableCell>{mb.daily_limit} / day</TableCell>
                  <TableCell>{mb.cool_off_seconds}s</TableCell>
                  <TableCell>
                    {mb.status === 'active' ? (
                      <Badge variant="success" className="gap-1.5"><ShieldCheck className="h-3 w-3" /> Active</Badge>
                    ) : (
                      <Badge variant="destructive" className="gap-1.5"><AlertCircle className="h-3 w-3" /> Error</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(mb.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}
