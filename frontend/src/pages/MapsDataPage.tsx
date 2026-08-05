import { useState, useEffect, useCallback, useRef } from 'react'
import { Search, Download, Trash2, MapPin, Star, CheckCircle, XCircle, RotateCcw, ExternalLink, Phone, Globe, PlayCircle, StopCircle, Clock, Bot } from 'lucide-react'
import api from '../api/client'

import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { Input } from '../components/ui/input'
import { Checkbox } from '../components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import AIPersonalizationPreview from '../components/AIPersonalizationPreview'

interface MapsListing {
  id: number
  name: string
  category?: string
  address?: string
  phone?: string
  website?: string
  email?: string
  rating?: number
  reviews_count?: number
  maps_url?: string
  source_query?: string
  status: 'raw' | 'qualified' | 'rejected'
  scraped_at?: string
}

interface MapsResponse {
  total: number
  listings: MapsListing[]
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'qualified') return <Badge variant="success" className="gap-1.5"><CheckCircle className="h-3 w-3" /> Qualified</Badge>
  if (status === 'rejected') return <Badge variant="destructive" className="gap-1.5"><XCircle className="h-3 w-3" /> Rejected</Badge>
  return <Badge variant="warning" className="gap-1.5"><Clock className="h-3 w-3" /> Raw</Badge>
}

function StarRating({ rating }: { rating?: number }) {
  if (!rating) return <span className="text-muted-foreground">—</span>
  const full = Math.floor(rating)
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-amber-400 tracking-widest text-xs">{'★'.repeat(full)}{'☆'.repeat(5 - full)}</span>
      <span className="text-xs font-semibold text-muted-foreground">{rating}</span>
    </div>
  )
}

export default function MapsDataPage() {
  const [data, setData] = useState<MapsResponse>({ total: 0, listings: [] })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [minRating, setMinRating] = useState('')
  const [hasEmail, setHasEmail] = useState(false)
  const [hasPhone, setHasPhone] = useState(false)
  const [hasWebsite, setHasWebsite] = useState(false)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [page, setPage] = useState(0)
  const [toast, setToast] = useState('')
  const [isDeepChecking, setIsDeepChecking] = useState(false)
  const stopDeepCheckRef = useRef(false)
  const [previewId, setPreviewId] = useState<number | null>(null)

  const PAGE_SIZE = 10

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const fetchListings = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (category && category !== "all") params.set('category', category)
    if (status && status !== "all") params.set('status', status)
    if (minRating && minRating !== "all") params.set('min_rating', minRating)
    if (hasEmail) params.set('has_email', 'true')
    if (hasPhone) params.set('has_phone', 'true')
    if (hasWebsite) params.set('has_website', 'true')
    params.set('skip', String(page * PAGE_SIZE))
    params.set('limit', String(PAGE_SIZE))

    api.get<MapsResponse>(`/maps/listings?${params}`)
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [search, category, status, minRating, hasEmail, hasPhone, hasWebsite, page])

  useEffect(() => { fetchListings() }, [fetchListings])

  // Debounced dynamic search
  useEffect(() => {
    const handler = setTimeout(() => {
      setSearch(searchInput)
      setPage(0)
    }, 400)
    return () => clearTimeout(handler)
  }, [searchInput])

  const toggleSelect = (id: number) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (selected.size === data.listings.length) setSelected(new Set())
    else setSelected(new Set(data.listings.map(l => l.id)))
  }

  const updateStatus = async (ids: number[], newStatus: string) => {
    await Promise.all(ids.map(id => api.put(`/maps/listings/${id}/status`, { status: newStatus })))
    setSelected(new Set())
    fetchListings()
    showToast(`✓ Updated ${ids.length} listing(s) to "${newStatus}"`)
  }

  const deleteSelected = async () => {
    if (!window.confirm(`Delete ${selected.size} selected listing(s)?`)) return
    await Promise.all([...selected].map(id => api.del(`/maps/listings/${id}`)))
    setSelected(new Set())
    fetchListings()
    showToast(`✓ Deleted ${selected.size} listing(s)`)
  }

  const exportCSV = () => {
    const url = api.downloadUrl(`/maps/listings/export${status && status !== 'all' ? `?status=${status}` : ''}`)
    window.open(url, '_blank')
  }

  const performDeepCheck = async () => {
    if (selected.size === 0) return
    setIsDeepChecking(true)
    stopDeepCheckRef.current = false

    const ids = [...selected]
    let checked = 0

    for (const id of ids) {
      if (stopDeepCheckRef.current) break
      try {
        await api.post(`/maps/listings/${id}/deep-check`, {})
        checked++
        fetchListings()
      } catch (e) {
        console.error("Deep check failed for", id, e)
      }
    }

    setIsDeepChecking(false)
    setSelected(new Set())
    showToast(`✓ Deep checked ${checked} listings`)
  }

  const resetFilters = () => {
    setSearchInput(''); setSearch(''); setCategory('all'); setStatus('all');
    setMinRating('all'); setHasEmail(false); setHasPhone(false); setHasWebsite(false); setPage(0)
  }

  const categories = [...new Set(data.listings.map(l => l.category).filter(Boolean))] as string[]
  const totalPages = Math.ceil(data.total / PAGE_SIZE)

  return (
    <div className="w-full px-6 pb-16 pt-6">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-500 shadow-lg backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* Filters & Actions */}
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-white/5 bg-card/80 backdrop-blur p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-56">
            <Input
              placeholder="Search business, address..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              className="bg-background/40 h-9"
            />
          </div>

          <div className="w-40">
            <Select value={category || "all"} onValueChange={(val) => { setCategory(val); setPage(0) }}>
              <SelectTrigger className="bg-background/40 h-9">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="w-32">
            <Select value={status || "all"} onValueChange={(val) => { setStatus(val); setPage(0) }}>
              <SelectTrigger className="bg-background/40 h-9">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="raw">Raw</SelectItem>
                <SelectItem value="qualified">Qualified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-36">
            <Select value={minRating || "all"} onValueChange={(val) => { setMinRating(val); setPage(0) }}>
              <SelectTrigger className="bg-background/40 h-9">
                <SelectValue placeholder="Any Rating" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Rating</SelectItem>
                <SelectItem value="4.5">4.5+ ⭐⭐⭐⭐½</SelectItem>
                <SelectItem value="4">4.0+ ⭐⭐⭐⭐</SelectItem>
                <SelectItem value="3">3.0+ ⭐⭐⭐</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-3 border-l border-white/10 pl-3 text-sm text-muted-foreground">
            <label className="flex items-center gap-1.5 cursor-pointer hover:text-foreground">
              <Checkbox checked={hasEmail} onCheckedChange={(c) => { setHasEmail(!!c); setPage(0) }} /> Email
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer hover:text-foreground">
              <Checkbox checked={hasPhone} onCheckedChange={(c) => { setHasPhone(!!c); setPage(0) }} /> Phone
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer hover:text-foreground">
              <Checkbox checked={hasWebsite} onCheckedChange={(c) => { setHasWebsite(!!c); setPage(0) }} /> Website
            </label>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {selected.size > 0 ? (
              <>
                <Badge className="bg-indigo-500 hover:bg-indigo-600 px-2 py-0.5 text-xs mr-2">{selected.size} Selected</Badge>
                {!isDeepChecking ? (
                  <Button size="sm" onClick={performDeepCheck} className="gap-1.5 h-9">
                    <PlayCircle className="h-3.5 w-3.5" /> Deep Check
                  </Button>
                ) : (
                  <Button size="sm" variant="destructive" onClick={() => { stopDeepCheckRef.current = true }} className="gap-1.5 h-9">
                    <StopCircle className="h-3.5 w-3.5" /> Stop Check
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => updateStatus([...selected], 'qualified')} disabled={isDeepChecking} className="text-emerald-500 hover:text-emerald-400 gap-1.5 border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 h-9">
                  <CheckCircle className="h-3.5 w-3.5" /> Qualify
                </Button>
                <Button size="sm" variant="outline" onClick={() => updateStatus([...selected], 'raw')} disabled={isDeepChecking} className="gap-1.5 h-9">
                  <RotateCcw className="h-3.5 w-3.5" /> Raw
                </Button>
                <Button size="sm" variant="outline" onClick={() => updateStatus([...selected], 'rejected')} disabled={isDeepChecking} className="text-rose-500 hover:text-rose-400 gap-1.5 border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/10 h-9">
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </Button>
                <Button size="sm" variant="destructive" onClick={deleteSelected} disabled={isDeepChecking} className="gap-1.5 h-9 px-2">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={resetFilters} className="text-muted-foreground hover:text-foreground h-9">
                  Reset
                </Button>
                <Button variant="outline" size="sm" onClick={exportCSV} className="gap-2 h-9 border-white/10 bg-background/50 hover:bg-background/80 hover:text-foreground text-muted-foreground">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Info banner if empty */}
      {!loading && data.total === 0 && !search && !category && !status && (
        <div className="mb-6 flex items-center gap-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-6">
          <MapPin className="h-8 w-8 text-emerald-500 shrink-0" />
          <div>
            <div className="mb-1 font-bold text-foreground">No Maps data yet</div>
            <div className="text-sm text-muted-foreground">
              Install the <strong className="text-emerald-500 font-semibold">Zeronix Maps Scraper</strong> Chrome extension,
              open Google Maps, search for businesses, and click <strong className="text-emerald-500 font-semibold">"Push to Backend"</strong>.
            </div>
          </div>
        </div>
      )}

      {/* Shadcn Table */}
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-12 text-center">
              <Checkbox
                checked={selected.size === data.listings.length && data.listings.length > 0}
                onCheckedChange={toggleAll}
              />
            </TableHead>
            <TableHead className="w-12">#</TableHead>
            <TableHead className="w-64">Business Name</TableHead>
            <TableHead className="w-32">Category</TableHead>
            <TableHead className="w-56">Address</TableHead>
            <TableHead className="w-40">Website</TableHead>
            <TableHead className="w-48">Email</TableHead>
            <TableHead className="w-40">Phone</TableHead>
            <TableHead className="w-32">Rating</TableHead>
            <TableHead className="w-24">Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={11} className="h-32 text-center">
                <div className="flex items-center justify-center gap-2 text-muted-foreground">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  Loading listings...
                </div>
              </TableCell>
            </TableRow>
          ) : data.listings.length === 0 ? (
            <TableRow>
              <TableCell colSpan={11} className="h-32 text-center text-muted-foreground">
                No listings match your filters.
              </TableCell>
            </TableRow>
          ) : (
            data.listings.map((l, i) => (
              <TableRow key={l.id} data-state={selected.has(l.id) ? "selected" : undefined}>
                <TableCell className="text-center">
                  <Checkbox
                    checked={selected.has(l.id)}
                    onCheckedChange={() => toggleSelect(l.id)}
                  />
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {page * PAGE_SIZE + i + 1}
                </TableCell>
                <TableCell className="max-w-[280px] whitespace-normal break-words">
                  <div className="font-semibold text-foreground text-sm">
                    {l.maps_url ? (
                      <a href={l.maps_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                        {l.name}
                        <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                      </a>
                    ) : l.name}
                  </div>
                  {l.source_query && (
                    <div className="mt-1 text-[11px] text-muted-foreground line-clamp-1" title={l.source_query}>
                      Q: {l.source_query}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  {l.category ? <Badge variant="secondary" className="whitespace-nowrap">{l.category}</Badge> : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="max-w-[200px]">
                  <div className="text-xs text-muted-foreground line-clamp-2" title={l.address || ''}>
                    {l.address || '—'}
                  </div>
                </TableCell>
                <TableCell>
                  {l.website ? (
                    <a href={l.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300">
                      <Globe className="h-3 w-3 shrink-0" />
                      <span className="truncate max-w-[120px]">{l.website.replace(/^https?:\/\//, '')}</span>
                    </a>
                  ) : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell>
                  {l.email ? (
                    <div className="flex flex-col gap-1">
                      {l.email.split(',').map((email, idx) => (
                        <div key={idx} className="text-xs text-foreground/80">{email.trim()}</div>
                      ))}
                    </div>
                  ) : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell>
                  {l.phone ? (
                    <div className="flex flex-col gap-1">
                      {l.phone.split(',').map((phone, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-xs text-foreground/80">
                          <Phone className="h-3 w-3 shrink-0 text-muted-foreground" /> {phone.trim()}
                        </div>
                      ))}
                    </div>
                  ) : <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell><StarRating rating={l.rating} /></TableCell>
                <TableCell><StatusBadge status={l.status} /></TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {l.status !== 'qualified' && (
                      <Button variant="outline" size="icon" className="h-7 w-7 text-emerald-500 hover:text-emerald-400 hover:bg-emerald-500/10 border-emerald-500/30 bg-emerald-500/5" onClick={() => updateStatus([l.id], 'qualified')} title="Qualify">
                        <CheckCircle className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {l.status !== 'rejected' && (
                      <Button variant="outline" size="icon" className="h-7 w-7 text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 border-rose-500/30 bg-rose-500/5" onClick={() => updateStatus([l.id], 'rejected')} title="Reject">
                        <XCircle className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10" onClick={() => setPreviewId(l.id)} title="AI Email Preview">
                      <Bot className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={async () => { await api.del(`/maps/listings/${l.id}`); fetchListings() }} title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span className="text-sm text-muted-foreground">
            Showing <strong className="text-foreground font-medium">{page * PAGE_SIZE + 1}</strong> to <strong className="text-foreground font-medium">{Math.min((page + 1) * PAGE_SIZE, data.total)}</strong> of <strong className="text-foreground font-medium">{data.total}</strong> records
          </span>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => setPage(0)} disabled={page === 0}>« First</Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>‹ Prev</Button>

            <div className="flex items-center gap-1 px-2">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let p = page;
                if (page < 2) p = i;
                else if (page > totalPages - 3) p = totalPages - 5 + i;
                else p = page - 2 + i;

                if (p < 0 || p >= totalPages) return null;

                return (
                  <Button
                    key={p}
                    variant={page === p ? "default" : "ghost"}
                    size="icon"
                    className="h-8 w-8 text-sm"
                    onClick={() => setPage(p)}
                  >
                    {p + 1}
                  </Button>
                )
              })}
            </div>

            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>Next ›</Button>
            <Button variant="outline" size="sm" onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1}>Last »</Button>
          </div>
        </div>
      )}

      {previewId && (
        <AIPersonalizationPreview listingId={previewId} onClose={() => setPreviewId(null)} />
      )}
    </div>
  )
}
