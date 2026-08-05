import { useState, useEffect } from 'react'
import { Building2, Save, Globe, RefreshCw, Briefcase, Target, Wand2, Bot, Sparkles, UserCircle, Phone, PhoneCall } from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/client'

import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Textarea } from '../components/ui/textarea'

export default function BusinessProfilePage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [scraping, setScraping] = useState(false)
  
  const [form, setForm] = useState({
    company_name: '',
    website: '',
    industry: '',
    target_audience: '',
    services_list: '',
    value_proposition: '',
    additional_context: '',
    owner_name: '',
    owner_designation: '',
    phone_number: '',
    landline_number: ''
  })

  useEffect(() => {
    api.get<any>('/business')
      .then(data => {
        if (data) {
          setForm({
            company_name: data.company_name || '',
            website: data.website || '',
            industry: data.industry || '',
            target_audience: data.target_audience || '',
            services_list: data.services_list || '',
            value_proposition: data.value_proposition || '',
            additional_context: data.additional_context || '',
            owner_name: data.owner_name || '',
            owner_designation: data.owner_designation || '',
            phone_number: data.phone_number || '',
            landline_number: data.landline_number || ''
          })
        }
      })
      .catch(e => {
        console.error(e)
      })
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    if (!form.company_name || !form.company_name.trim()) {
      toast.warning("Company Name is required.")
      return
    }

    setSaving(true)
    try {
      await api.put('/business', form)
      toast.success("Profile saved successfully!")
    } catch (e: any) {
      toast.error("Failed to save profile", {
        description: e.response?.data?.detail || e.message
      })
    } finally {
      setSaving(false)
    }
  }

  const handleScrape = async () => {
    if (!form.website) {
      toast.warning("Please enter your website URL first.")
      return
    }
    
    setScraping(true)
    try {
      const data = await api.post<any>('/business/scrape', { website: form.website })
      const parseStr = (val: any) => Array.isArray(val) ? val.map(s => `• ${s}`).join('\n') : val;

      setForm(prev => ({
        ...prev,
        industry: parseStr(data.industry) || prev.industry,
        target_audience: parseStr(data.target_audience) || prev.target_audience,
        services_list: parseStr(data.services_list) || prev.services_list,
        value_proposition: parseStr(data.value_proposition) || prev.value_proposition
      }))
      toast.success("Website analyzed and fields populated!")
    } catch (e: any) {
      toast.error("Failed to scrape website.", {
        description: e.response?.data?.detail || e.message
      })
    } finally {
      setScraping(false)
    }
  }

  if (loading) return <div className="p-8">Loading profile...</div>

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Business Profile</h1>
          <p className="text-muted-foreground mt-2">
            Configure your business identity. This data is injected into the AI Personalization Engine 
            so Gemini can map your exact services to your leads' needs.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Profile
        </Button>
      </div>

      <div className="bg-card border border-border/50 rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Building2 className="h-4 w-4 text-indigo-400" /> Company Name
            </label>
            <Input 
              placeholder="e.g. Acme Software Ltd" 
              value={form.company_name}
              onChange={e => setForm({...form, company_name: e.target.value})}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Globe className="h-4 w-4 text-emerald-400" /> Website URL
            </label>
            <div className="flex gap-2">
              <Input 
                placeholder="https://acme.com" 
                value={form.website}
                onChange={e => setForm({...form, website: e.target.value})}
              />
              <Button 
                variant="secondary" 
                onClick={handleScrape} 
                disabled={scraping} 
                className={`gap-2 shrink-0 transition-all duration-300 relative overflow-hidden ${
                  scraping ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30' : ''
                }`}
              >
                {scraping && (
                  <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-indigo-500/10 to-transparent" />
                )}
                {scraping ? (
                  <div className="relative flex items-center justify-center">
                    <Bot className="h-4 w-4 animate-pulse text-indigo-500" />
                    <Sparkles className="h-3 w-3 absolute -top-1 -right-2 animate-ping text-amber-400" />
                  </div>
                ) : (
                  <Wand2 className="h-4 w-4 text-indigo-400" />
                )}
                <span className="relative z-10">{scraping ? 'Extracting...' : 'AI Extract'}</span>
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-amber-400" /> Industry
            </label>
            <Input 
              placeholder="e.g. B2B SaaS, Marketing Agency" 
              value={form.industry}
              onChange={e => setForm({...form, industry: e.target.value})}
              className={`transition-all duration-500 ${scraping ? 'animate-pulse bg-indigo-500/5 border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.15)] text-indigo-300' : ''}`}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Target className="h-4 w-4 text-rose-400" /> Target Audience
            </label>
            <Input 
              placeholder="e.g. Local Restaurants, Healthcare Providers" 
              value={form.target_audience}
              onChange={e => setForm({...form, target_audience: e.target.value})}
              className={`transition-all duration-500 ${scraping ? 'animate-pulse bg-indigo-500/5 border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.15)] text-indigo-300' : ''}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-2 border-b border-border/50">
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <UserCircle className="h-4 w-4 text-slate-400" /> Sender / Owner Name
            </label>
            <Input 
              placeholder="e.g. John Doe" 
              value={form.owner_name}
              onChange={e => setForm({...form, owner_name: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-slate-400" /> Designation / Title
            </label>
            <Input 
              placeholder="e.g. CEO, Sales Manager" 
              value={form.owner_designation}
              onChange={e => setForm({...form, owner_designation: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Phone className="h-4 w-4 text-emerald-400" /> Mobile / Direct Phone
            </label>
            <Input 
              placeholder="e.g. +971 50 123 4567" 
              value={form.phone_number}
              onChange={e => setForm({...form, phone_number: e.target.value})}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <PhoneCall className="h-4 w-4 text-indigo-400" /> Landline (Optional)
            </label>
            <Input 
              placeholder="e.g. +971 4 123 4567" 
              value={form.landline_number}
              onChange={e => setForm({...form, landline_number: e.target.value})}
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Services List</label>
          <Textarea 
            className={`min-h-[100px] transition-all duration-500 ${scraping ? 'animate-pulse bg-indigo-500/5 border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.15)] text-indigo-300' : ''}`}
            placeholder="Bullet point list or comma separated list of the main services you offer..."
            value={form.services_list}
            onChange={e => setForm({...form, services_list: e.target.value})}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Value Proposition</label>
          <Textarea 
            className={`min-h-[100px] transition-all duration-500 ${scraping ? 'animate-pulse bg-indigo-500/5 border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.15)] text-indigo-300' : ''}`}
            placeholder="Why should they choose you? e.g. We help clinics increase patient retention by 40% using automated SMS."
            value={form.value_proposition}
            onChange={e => setForm({...form, value_proposition: e.target.value})}
          />
        </div>
        
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Additional AI Context (Optional)</label>
          <Textarea 
            className="min-h-[80px]"
            placeholder="Any other rules for the AI? e.g. 'Always mention our free 14-day trial'..."
            value={form.additional_context}
            onChange={e => setForm({...form, additional_context: e.target.value})}
          />
        </div>
      </div>
    </div>
  )
}
