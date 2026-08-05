import { useState, useEffect } from 'react'
import { Bot, Sparkles, X, Mail } from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/client'
import { Button } from './ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'

interface AIPersonalizationPreviewProps {
  listingId: number
  onClose: () => void
}

export default function AIPersonalizationPreview({ listingId, onClose }: AIPersonalizationPreviewProps) {
  const [templates, setTemplates] = useState<any[]>([])
  const [selectedTemplate, setSelectedTemplate] = useState<string>('')
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api.get<any[]>('/email/templates').then(setTemplates).catch(console.error)
  }, [])

  const generatePreview = async () => {
    if (!selectedTemplate) {
      toast.warning("Please select a template first.")
      return
    }
    setLoading(true)
    try {
      const res = await api.post<{email_body: string}>('/email/preview', {
        listing_id: listingId,
        template_id: parseInt(selectedTemplate)
      })
      setPreview(res.email_body)
    } catch (err: any) {
      toast.error("Failed to generate preview.", {
        description: err.response?.data?.detail || err.message
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <div className="bg-card border border-border/50 shadow-xl rounded-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        <div className="flex items-center justify-between p-4 border-b border-border/50 bg-muted/20">
          <h3 className="font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-400" /> AI Email Preview
          </h3>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div className="space-y-2">
            <label className="text-sm font-medium">Select Template</label>
            <div className="flex gap-2">
              <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                <SelectTrigger className="flex-1"><SelectValue placeholder="Choose a template..." /></SelectTrigger>
                <SelectContent>
                  {templates.map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name} {t.is_ai_prompt === 1 ? '(AI)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={generatePreview} disabled={loading || !selectedTemplate} className="gap-2">
                <Bot className="h-4 w-4" /> {loading ? "Generating..." : "Generate"}
              </Button>
            </div>
          </div>

          {preview && (
            <div className="space-y-2 mt-4">
              <label className="text-sm font-medium flex items-center gap-2 text-indigo-400">
                <Mail className="h-4 w-4" /> Generated Email
              </label>
              <div className="bg-background/50 border border-border/50 rounded-md p-4 whitespace-pre-wrap text-sm font-mono h-64 overflow-y-auto">
                {preview}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
