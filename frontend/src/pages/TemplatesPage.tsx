import { useState, useEffect } from 'react'
import { FileText, Plus, Trash2, Bot, Sparkles, AlertCircle, Copy, Edit3, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/client'

import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Badge } from '../components/ui/badge'

interface Template {
  id: number
  name: string
  subject: string
  body: string
  is_ai_prompt: number
}

const TEMPLATE_VARS = [
  { tag: '{{name}}', label: 'Contact Name' },
  { tag: '{{company_name}}', label: 'Company Name' },
  { tag: '{{category}}', label: 'Industry/Category' },
  { tag: '{{address}}', label: 'Address' },
  { tag: '{{website}}', label: 'Website' },
]

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [enhancing, setEnhancing] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState({
    name: '',
    subject: '',
    body: '',
    is_ai_prompt: 0
  })

  const fetchTemplates = () => {
    setLoading(true)
    api.get<Template[]>('/email/templates')
      .then(d => { setTemplates(d); setLoading(false) })
      .catch(() => {
        setLoading(false)
        toast.error("Failed to load templates")
      })
  }

  useEffect(() => { fetchTemplates() }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingId) {
        await api.put(`/email/templates/${editingId}`, form)
        toast.success("Template updated successfully")
      } else {
        await api.post('/email/templates', form)
        toast.success("Template added successfully")
      }
      setShowAdd(false)
      setEditingId(null)
      fetchTemplates()
      setForm({ name: '', subject: '', body: '', is_ai_prompt: 0 })
    } catch (err: any) {
      console.error(err)
      toast.error(`Failed to ${editingId ? 'update' : 'add'} template`, { description: err.response?.data?.detail || err.message })
    }
  }

  const handleEdit = (t: Template) => {
    setForm({ name: t.name, subject: t.subject || '', body: t.body, is_ai_prompt: t.is_ai_prompt })
    setEditingId(t.id)
    setShowAdd(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleGenerateSamples = async () => {
    setGenerating(true)
    try {
      await api.post('/email/templates/generate-samples', {})
      toast.success("Successfully auto-generated 3 templates from your Business Profile!")
      fetchTemplates()
    } catch (err: any) {
      console.error(err)
      toast.error("Failed to generate samples", { description: err.response?.data?.detail || err.message })
    } finally {
      setGenerating(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this template?")) return
    try {
      await api.del(`/email/templates/${id}`)
      toast.success("Template deleted")
      fetchTemplates()
    } catch (err: any) {
      console.error(err)
      toast.error("Failed to delete template", { description: err.response?.data?.detail || err.message })
    }
  }

  const insertTag = (tag: string) => {
    setForm(prev => ({ ...prev, body: prev.body + (prev.body.endsWith(' ') ? '' : ' ') + tag + ' ' }))
  }

  const handleAIEnhance = async () => {
    if (!form.body) {
      toast.warning("Please enter some text in the body first!")
      return
    }
    setEnhancing(true)
    try {
      const response = await api.post<{optimized_text: string}>('/email/enhance', { text: form.body })
      setForm(prev => ({
        ...prev, 
        body: response.optimized_text
      }))
      toast.success("Template optimized by AI")
    } catch (err: any) {
      console.error(err)
      toast.error("Failed to optimize text with AI.", { description: err.response?.data?.detail || err.message })
    } finally {
      setEnhancing(false)
    }
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-6 pb-16 pt-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" /> Email Templates
          </h2>
          <p className="text-muted-foreground mt-1">Manage your email templates and AI prompts.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={handleGenerateSamples} disabled={generating} className="gap-2 bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
            Auto-Generate Samples
          </Button>
          <Button onClick={() => {
            setEditingId(null)
            setForm({ name: '', subject: '', body: '', is_ai_prompt: 0 })
            setShowAdd(!showAdd)
          }}>
            <Plus className="mr-2 h-4 w-4" /> Create Template
          </Button>
        </div>
      </div>

      {showAdd && (
        <Card className="mb-8 border-border/40 shadow-sm bg-card/60 backdrop-blur">
          <CardHeader>
            <CardTitle>{editingId ? "Edit Template" : "New Template"}</CardTitle>
            <CardDescription>{editingId ? "Update your email template settings." : "Create a standard email template or an AI prompt template."}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              
              <div className="space-y-4 bg-muted/20 p-4 rounded-lg border border-border/50">
                <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="is_ai_prompt" 
                    checked={form.is_ai_prompt === 1}
                    onChange={e => setForm({...form, is_ai_prompt: e.target.checked ? 1 : 0})}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <label htmlFor="is_ai_prompt" className="text-sm font-semibold cursor-pointer flex items-center gap-1.5">
                    <Bot className="h-4 w-4 text-indigo-400" /> Dynamic AI Prompt Mode
                  </label>
                </div>
                {form.is_ai_prompt === 1 && (
                  <p className="text-xs text-muted-foreground pl-6">
                    When active, this template acts as instructions for Gemini. Gemini will scrape the lead's website and write a brand new, highly personalized email from scratch using these instructions.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Template Name</label>
                <Input required value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. Initial Outreach" />
              </div>

              {!form.is_ai_prompt && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Email Subject</label>
                  <Input required={!form.is_ai_prompt} value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="{{company_name}} - Partnership Opportunity" />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex justify-between items-end">
                  <label className="text-sm font-medium">
                    {form.is_ai_prompt ? "AI Instructions / System Prompt" : "Email Body"}
                  </label>
                  <Button type="button" variant="outline" size="sm" onClick={handleAIEnhance} disabled={enhancing} className="h-8 gap-1.5 text-indigo-400 border-indigo-500/30 hover:bg-indigo-500/10">
                    <Sparkles className="h-3.5 w-3.5" /> {enhancing ? "Optimizing..." : "Optimize with AI"}
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2 mb-2">
                  {TEMPLATE_VARS.map(v => (
                    <Badge key={v.tag} variant="secondary" className="cursor-pointer hover:bg-primary/20 hover:text-primary transition-colors text-[10px]" onClick={() => insertTag(v.tag)}>
                      {v.label} <span className="ml-1 opacity-50 font-mono">{v.tag}</span>
                    </Badge>
                  ))}
                </div>

                <textarea 
                  required 
                  className="w-full min-h-[200px] p-4 rounded-md border border-input bg-background/50 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 transition-all font-mono"
                  value={form.body} 
                  onChange={e => setForm({...form, body: e.target.value})} 
                  placeholder={form.is_ai_prompt ? "Write an email to {{name}} at {{company_name}}. Focus on their recent website updates..." : "Hi {{name}},\n\nI noticed that {{company_name}}..."}
                />
              </div>

              <div className="flex justify-end gap-2 mt-4">
                <Button type="button" variant="ghost" onClick={() => {
                  setShowAdd(false)
                  setEditingId(null)
                  setForm({ name: '', subject: '', body: '', is_ai_prompt: 0 })
                }}>Cancel</Button>
                <Button type="submit">{editingId ? "Update Template" : "Save Template"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-border/40 shadow-sm bg-card/60 backdrop-blur">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Subject / Content</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={4} className="text-center py-8">Loading...</TableCell></TableRow>
            ) : templates.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No templates found.</TableCell></TableRow>
            ) : (
              templates.map(t => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell>
                    {t.is_ai_prompt === 1 ? (
                      <Badge variant="secondary" className="bg-indigo-500/10 text-indigo-400 gap-1.5"><Bot className="h-3 w-3" /> AI Prompt</Badge>
                    ) : (
                      <Badge variant="outline">Standard</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground truncate max-w-[300px]">
                    {t.is_ai_prompt === 1 ? <span className="italic text-xs">(Dynamic generated)</span> : t.subject}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="text-blue-400 hover:bg-blue-400/10 mr-1" onClick={() => handleEdit(t)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(t.id)}>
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
