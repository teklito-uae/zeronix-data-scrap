import { useState, useEffect } from 'react'
import { Settings, Save, RefreshCw, Bot, Key } from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/client'

import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'

export default function SettingsPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  
  const [form, setForm] = useState({
    gemini_api_key: '',
    gemini_model_name: ''
  })

  useEffect(() => {
    api.get<any>('/settings')
      .then(data => {
        if (data) {
          setForm({
            gemini_api_key: data.gemini_api_key || '',
            gemini_model_name: data.gemini_model_name || 'gemini-flash-latest'
          })
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await api.put('/settings', form)
      toast.success("Settings saved successfully!")
    } catch (e: any) {
      toast.error("Failed to save settings.", {
        description: e.response?.data?.detail || e.message
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="p-8">Loading settings...</div>

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">App Settings</h1>
          <p className="text-muted-foreground mt-2">
            Configure global application settings and AI integrations.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Settings
        </Button>
      </div>

      <div className="bg-card border border-border/50 rounded-xl p-6 space-y-6">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Bot className="h-5 w-5 text-indigo-400" /> AI Configuration (Gemini)
        </h2>
        <p className="text-sm text-muted-foreground">
          Enter your Google Gemini API Key and Model Name. The model name controls which AI brain powers the website extractor and email personalization engine. 
          Standard models are <code>gemini-1.5-flash</code> or <code>gemini-1.5-pro</code>.
        </p>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Key className="h-4 w-4 text-emerald-400" /> Gemini API Key
            </label>
            <Input 
              type="password"
              placeholder="AIzaSy..." 
              value={form.gemini_api_key}
              onChange={e => setForm({...form, gemini_api_key: e.target.value})}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Bot className="h-4 w-4 text-amber-400" /> Model Name
            </label>
            <select
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              value={form.gemini_model_name}
              onChange={e => setForm({...form, gemini_model_name: e.target.value})}
            >
              <option value="gemini-flash-latest">gemini-flash-latest (Recommended & Fast)</option>
              <option value="gemini-pro-latest">gemini-pro-latest (Advanced Reasoning)</option>
              <option value="gemini-2.5-flash">gemini-2.5-flash</option>
              <option value="gemini-2.5-pro">gemini-2.5-pro</option>
              <option value="gemini-3.5-flash">gemini-3.5-flash</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  )
}
