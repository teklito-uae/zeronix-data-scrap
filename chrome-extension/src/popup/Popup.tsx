import { useState, useEffect } from 'react'
import { Download, UploadCloud, MapPin, Search, AlertCircle, CheckCircle, Database } from 'lucide-react'

interface Listing {
  name: string
  address: string
  phone: string
  website: string
  email: string
  rating: string
  reviews: string
  category: string
  url: string
}

export default function Popup() {
  const [listings, setListings] = useState<Listing[]>([])
  const [isScraping, setIsScraping] = useState(false)
  const [isPushing, setIsPushing] = useState(false)
  const [isDeepChecking, setIsDeepChecking] = useState(false)
  const [status, setStatus] = useState<{ type: 'info' | 'success' | 'error', msg: string }>({
    type: 'info',
    msg: 'Open Google Maps and search to begin'
  })

  // Listen for messages from content script
  useEffect(() => {
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === 'SCRAPED_DATA') {
        setListings(message.data)
        setIsScraping(message.isScraping)
        if (message.isScraping) {
          setStatus({ type: 'info', msg: `Scraping in progress... Found ${message.data.length}` })
        } else {
          setStatus({ type: 'success', msg: `Scraping complete! Found ${message.data.length}` })
        }
      }
    })

    // Request initial state from active tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0].id) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_STATE' }).catch(() => {
          setStatus({ type: 'error', msg: 'Not a Google Maps page or script not loaded' })
        })
      }
    })
  }, [])

  const startScraping = () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0].id) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'START_SCRAPING' })
        setIsScraping(true)
        setStatus({ type: 'info', msg: 'Starting scraper...' })
      }
    })
  }

  const stopScraping = () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0].id) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'STOP_SCRAPING' })
        setIsScraping(false)
        setStatus({ type: 'info', msg: 'Scraping stopped manually' })
      }
    })
  }

  const exportCSV = () => {
    if (listings.length === 0) return

    const headers = ['Name', 'Category', 'Address', 'Phone', 'Website', 'Email', 'Rating', 'Reviews', 'URL']
    const csvContent = [
      headers.join(','),
      ...listings.map(l => [
        `"${(l.name || '').replace(/"/g, '""')}"`,
        `"${(l.category || '').replace(/"/g, '""')}"`,
        `"${(l.address || '').replace(/"/g, '""')}"`,
        `"${(l.phone || '').replace(/"/g, '""')}"`,
        `"${(l.website || '').replace(/"/g, '""')}"`,
        `"${(l.email || '').replace(/"/g, '""')}"`,
        `"${(l.rating || '').replace(/"/g, '""')}"`,
        `"${(l.reviews || '').replace(/"/g, '""')}"`,
        `"${(l.url || '').replace(/"/g, '""')}"`
      ].join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `maps-export-${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const pushToBackend = async () => {
    if (listings.length === 0) return
    setIsPushing(true)
    setStatus({ type: 'info', msg: 'Pushing to Zeronix...' })

    try {
      const res = await fetch('http://localhost:8000/api/maps/listings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          listings: listings.map(l => ({
            name: l.name,
            category: l.category,
            address: l.address,
            phone: l.phone,
            website: l.website,
            email: l.email,
            rating: l.rating ? parseFloat(l.rating) : null,
            reviews_count: l.reviews ? parseInt(l.reviews.replace(/,/g, '')) : null,
            maps_url: l.url
          }))
        })
      })

      if (!res.ok) throw new Error('Backend responded with error')
      
      const data = await res.json()
      setStatus({ type: 'success', msg: `Pushed ${data.inserted} new listings to portal!` })
    } catch (err) {
      console.error(err)
      setStatus({ type: 'error', msg: 'Failed to push. Is backend running on localhost:8000?' })
    } finally {
      setIsPushing(false)
    }
  }

  const performDeepCheck = async () => {
    if (listings.length === 0) return
    setIsDeepChecking(true)
    
    // Find listings that have a website but maybe are missing email or phone
    const toCheck = listings.filter(l => l.website)
    if (toCheck.length === 0) {
      setStatus({ type: 'info', msg: 'No websites found to deep check.' })
      setIsDeepChecking(false)
      return
    }

    setStatus({ type: 'info', msg: `Starting deep check for ${toCheck.length} websites...` })

    const newListings = [...listings]
    
    for (let i = 0; i < toCheck.length; i++) {
      const listing = toCheck[i]
      setStatus({ type: 'info', msg: `Deep checking ${i + 1}/${toCheck.length}: ${listing.name}...` })
      
      try {
        const res = await fetch('http://localhost:8000/api/maps/listings/deep-check', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ url: listing.website })
        })
        
        if (res.ok) {
          const data = await res.json()
          
          // Find index in main listings array
          const index = newListings.findIndex(l => l.url === listing.url)
          if (index !== -1) {
            if (data.email) newListings[index].email = data.email
            if (data.phone && !newListings[index].phone) newListings[index].phone = data.phone
            setListings([...newListings])
          }
        }
      } catch (err) {
        console.error('Deep check error for', listing.website, err)
      }
    }

    setStatus({ type: 'success', msg: `Deep check complete!` })
    setIsDeepChecking(false)
  }


  return (
    <div className="w-[800px] h-[600px] flex flex-col bg-gray-950 font-sans text-gray-200">
      {/* Header */}
      <header className="flex items-center justify-between p-4 bg-gray-900 border-b border-gray-800">
        <div className="flex items-center gap-2 text-blue-500">
          <Database size={24} />
          <h1 className="text-lg font-bold text-white tracking-tight">Zeronix Maps Extractor</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 
            ${status.type === 'error' ? 'bg-red-500/20 text-red-400 border border-red-500/50' : 
              status.type === 'success' ? 'bg-green-500/20 text-green-400 border border-green-500/50' : 
              'bg-blue-500/20 text-blue-400 border border-blue-500/50'}`}>
            {status.type === 'error' && <AlertCircle size={12} />}
            {status.type === 'success' && <CheckCircle size={12} />}
            {status.type === 'info' && isScraping && <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />}
            {status.msg}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden p-4">
        {/* Controls Toolbar */}
        <div className="flex items-center justify-between mb-4 bg-gray-900/50 p-2 rounded-lg border border-gray-800">
          <div className="flex gap-2">
            {!isScraping ? (
              <button 
                onClick={startScraping}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-md font-medium transition-colors shadow-lg shadow-blue-500/20"
              >
                <Search size={16} />
                Start Extraction
              </button>
            ) : (
              <button 
                onClick={stopScraping}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-md font-medium transition-colors shadow-lg shadow-red-500/20"
              >
                <div className="w-3 h-3 bg-white rounded-sm" />
                Stop Extraction
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button 
              onClick={exportCSV}
              disabled={listings.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors border border-gray-700"
            >
              <Download size={16} />
              CSV
            </button>
            <button 
              onClick={performDeepCheck}
              disabled={listings.length === 0 || isDeepChecking || isPushing}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors shadow-lg shadow-purple-500/20"
            >
              <Search size={16} />
              {isDeepChecking ? 'Deep Checking...' : 'Deep Check'}
            </button>
            <button 
              onClick={pushToBackend}
              disabled={listings.length === 0 || isPushing || isDeepChecking}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md font-medium transition-colors shadow-lg shadow-emerald-500/20"
            >
              <UploadCloud size={16} />
              {isPushing ? 'Pushing...' : 'Push to Portal'}
            </button>
          </div>
        </div>

        {/* Data Table Area */}
        <div className="flex-1 border border-gray-800 rounded-lg overflow-hidden bg-gray-900 shadow-xl shadow-black/20 flex flex-col">
          <div className="overflow-auto flex-1">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="sticky top-0 bg-gray-950 shadow-sm z-10">
                <tr className="text-gray-400 font-semibold uppercase text-xs tracking-wider">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3 min-w-[180px]">Business Name</th>
                  <th className="px-4 py-3 min-w-[120px]">Category</th>
                  <th className="px-4 py-3 min-w-[100px]">Rating</th>
                  <th className="px-4 py-3 min-w-[150px]">Address</th>
                  <th className="px-4 py-3 min-w-[150px]">Email</th>
                  <th className="px-4 py-3 min-w-[120px]">Phone</th>
                  <th className="px-4 py-3 min-w-[150px]">Website</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/50">
                {listings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-24 text-center text-gray-500">
                      <MapPin className="w-12 h-12 mx-auto mb-3 opacity-20" />
                      <p className="text-lg font-medium text-gray-400">No data collected yet</p>
                      <p className="text-sm mt-1">Navigate to Google Maps, search for a business type, and click Start Extraction</p>
                    </td>
                  </tr>
                ) : (
                  listings.map((l, i) => (
                    <tr key={i} className="hover:bg-gray-800/50 transition-colors">
                      <td className="px-4 py-2 text-gray-500 font-mono text-xs">{i + 1}</td>
                      <td className="px-4 py-2 font-medium text-gray-200">
                        <div className="truncate max-w-[250px]" title={l.name}>{l.name || '-'}</div>
                      </td>
                      <td className="px-4 py-2 text-gray-400">
                        <div className="truncate max-w-[150px]" title={l.category}>{l.category || '-'}</div>
                      </td>
                      <td className="px-4 py-2">
                        {l.rating ? (
                          <span className="inline-flex items-center gap-1 text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded text-xs font-bold">
                            ★ {l.rating} ({l.reviews})
                          </span>
                        ) : <span className="text-gray-600">-</span>}
                      </td>
                      <td className="px-4 py-2 text-gray-400">
                        <div className="truncate max-w-[200px]" title={l.address}>{l.address || '-'}</div>
                      </td>
                      <td className="px-4 py-2 text-blue-400">
                        <div className="truncate max-w-[200px]" title={l.email}>{l.email || '-'}</div>
                      </td>
                      <td className="px-4 py-2 text-gray-300">
                        <div className="truncate max-w-[150px]" title={l.phone}>{l.phone || '-'}</div>
                      </td>
                      <td className="px-4 py-2">
                        {l.website ? (
                          <a href={l.website} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline truncate max-w-[200px] inline-block" title={l.website}>
                            {new URL(l.website).hostname.replace('www.', '')}
                          </a>
                        ) : <span className="text-gray-600">-</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          
          {/* Footer stats */}
          {listings.length > 0 && (
            <div className="p-2 border-t border-gray-800 bg-gray-950 text-xs text-gray-400 flex justify-between">
              <span>Extracted: {listings.length} items</span>
              <span>Memory limit: ~10,000 items</span>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
