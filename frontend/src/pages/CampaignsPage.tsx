import { useState, useEffect } from 'react'
import { Send, Plus, Trash2, Users, Mailbox as MailboxIcon, BarChart, FileText, CheckCircle2, AlertCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import api from '../api/client'

export default function CampaignsPage() {
  const navigate = useNavigate()
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [showWizard, setShowWizard] = useState(false)
  const [loading, setLoading] = useState(false)
  
  // Setup data
  const [mailboxes, setMailboxes] = useState<any[]>([])
  const [templates, setTemplates] = useState<any[]>([])
  const [categories, setCategories] = useState<string[]>([])

  const [form, setForm] = useState({
    name: '',
    mailbox_id: '',
    template_id: '',
    target_category: '',
    target_status: 'qualified',
    limit: 0
  })

  const fetchCampaigns = () => {
    setLoading(true)
    api.get<any[]>('/campaigns')
      .then(setCampaigns)
      .catch((e: any) => toast.error("Failed to load campaigns", { description: e.response?.data?.detail }))
      .finally(() => setLoading(false))
  }

  const loadDependencies = () => {
    api.get<any[]>('/email/mailboxes').then(setMailboxes).catch(console.error)
    api.get<any[]>('/email/templates').then(setTemplates).catch(console.error)
    api.get<any[]>('/maps').then(data => {
      const cats = Array.from(new Set(data.map(d => d.category).filter(Boolean))) as string[]
      setCategories(cats)
    }).catch(console.error)
  }

  useEffect(() => {
    fetchCampaigns()
    loadDependencies()
  }, [])

  const handleCreate = async () => {
    if (!form.name || !form.mailbox_id || !form.template_id) {
      return toast.warning("Please fill out all required fields")
    }

    try {
      const res = await api.post<any>('/campaigns', {
        ...form,
        mailbox_id: parseInt(form.mailbox_id),
        template_id: parseInt(form.template_id)
      })
      toast.success(`Campaign started! ${res.recipients_queued} leads queued.`)
      setShowWizard(false)
      setForm({
        name: '', mailbox_id: '', template_id: '', target_category: '', target_status: 'qualified', limit: 0
      })
      fetchCampaigns()
    } catch (e: any) {
      toast.error("Failed to create campaign", { description: e.response?.data?.detail || e.message })
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this campaign and all its tracking data?")) return
    try {
      await api.del(`/campaigns/${id}`)
      toast.success("Campaign deleted")
      fetchCampaigns()
    } catch (e: any) {
      toast.error("Failed to delete campaign", { description: e.response?.data?.detail || e.message })
    }
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-6 pb-16 pt-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Send className="h-6 w-6 text-primary" /> Campaign Manager
          </h2>
          <p className="text-muted-foreground mt-1">
            Automate your outreach. Send templates and AI-optimized emails in the background.
          </p>
        </div>
        <Button onClick={() => setShowWizard(true)}>
          <Plus className="mr-2 h-4 w-4" /> New Campaign
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <Send className="h-5 w-5" /> Active Campaigns
          </div>
          <div className="text-3xl font-bold">{campaigns.filter(c => c.status === 'active').length}</div>
        </div>
        <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <Users className="h-5 w-5" /> Total Queued
          </div>
          <div className="text-3xl font-bold">
            {campaigns.reduce((acc, c) => acc + c.total_recipients, 0)}
          </div>
        </div>
        <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Total Sent
          </div>
          <div className="text-3xl font-bold text-emerald-500">
            {campaigns.reduce((acc, c) => acc + c.sent_count, 0)}
          </div>
        </div>
      </div>

      <div className="bg-card border border-border/50 rounded-xl overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-6 py-4 font-medium">Campaign Name</th>
              <th className="px-6 py-4 font-medium">Status</th>
              <th className="px-6 py-4 font-medium">Progress</th>
              <th className="px-6 py-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-muted-foreground">
                  No campaigns running. Click "New Campaign" to get started.
                </td>
              </tr>
            )}
            {campaigns.map(c => (
              <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-6 py-4 font-medium">{c.name}</td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                    c.status === 'active' ? 'bg-emerald-500/10 text-emerald-500' : 
                    'bg-amber-500/10 text-amber-500'
                  }`}>
                    {c.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-24 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary" 
                        style={{ width: `${c.total_recipients > 0 ? (c.sent_count / c.total_recipients) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {c.sent_count} / {c.total_recipients}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => navigate(`/campaigns/${c.id}`)} className="text-blue-500 hover:bg-blue-500/10">
                      <BarChart className="h-4 w-4 mr-2" /> Report
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(c.id)} className="text-red-400 hover:text-red-300 hover:bg-red-400/10">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showWizard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card w-full max-w-[500px] rounded-xl border border-border/50 shadow-xl overflow-hidden flex flex-col">
            <div className="p-6 border-b border-border/50 space-y-1">
              <h2 className="text-xl font-bold">Create Email Campaign</h2>
              <p className="text-sm text-muted-foreground">
                Select an audience and a template. The background system will automatically dispatch emails based on your mailbox limits.
              </p>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto max-h-[60vh]">
              <div className="space-y-2">
                <label className="text-sm font-medium">Campaign Name</label>
                <Input 
                  placeholder="e.g. June Software Outreach" 
                  value={form.name}
                  onChange={e => setForm({...form, name: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <MailboxIcon className="h-4 w-4" /> Sender Mailbox
                  </label>
                  <select 
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={form.mailbox_id} 
                    onChange={e => setForm({...form, mailbox_id: e.target.value})}
                  >
                    <option value="" disabled>Select Mailbox</option>
                    {mailboxes.map(m => (
                      <option key={m.id} value={m.id.toString()}>{m.email}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <FileText className="h-4 w-4" /> Template
                  </label>
                  <select 
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={form.template_id} 
                    onChange={e => setForm({...form, template_id: e.target.value})}
                  >
                    <option value="" disabled>Select Template</option>
                    {templates.map(t => (
                      <option key={t.id} value={t.id.toString()}>{t.name} {t.is_ai_prompt ? '(AI)' : ''}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-4 bg-muted/30 border border-border/50 rounded-lg space-y-4 mt-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Users className="h-4 w-4" /> Audience Filters
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">Lead Status</label>
                    <select 
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      value={form.target_status} 
                      onChange={e => setForm({...form, target_status: e.target.value})}
                    >
                      <option value="qualified">Qualified Only</option>
                      <option value="raw">Raw</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">Category Filter (Optional)</label>
                    <select 
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      value={form.target_category} 
                      onChange={e => setForm({...form, target_category: e.target.value})}
                    >
                      <option value="">All Categories</option>
                      {categories.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-2 pt-2">
                  <label className="text-xs font-medium text-muted-foreground">Max Contacts (0 = Unlimited)</label>
                  <Input 
                    type="number" 
                    min="0"
                    value={form.limit}
                    onChange={e => setForm({...form, limit: parseInt(e.target.value) || 0})}
                  />
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-border/50 flex items-center justify-end gap-3 bg-muted/10">
              <Button variant="outline" onClick={() => setShowWizard(false)}>Cancel</Button>
              <Button onClick={handleCreate}>Start Campaign</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
