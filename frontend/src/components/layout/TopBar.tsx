import { useLocation } from 'react-router-dom'
import { ExternalLink, Circle, Bell, Sun, Moon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTheme } from '../ThemeProvider'

import { Button } from '../ui/button'

export default function TopBar() {
  const location = useLocation()
  const [backendUp, setBackendUp] = useState<boolean | null>(null)
  const { theme, setTheme } = useTheme()

  const apiRoot = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  useEffect(() => {
    fetch(`${apiRoot}/`)
      .then(r => r.ok ? setBackendUp(true) : setBackendUp(false))
      .catch(() => setBackendUp(false))
  }, [location.pathname, apiRoot])

  return (
    <header className="h-16 shrink-0 border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex items-center justify-between px-6">
      <div className="flex flex-1 items-center gap-4">
        {/* We keep the left side clean as requested by the user */}
      </div>

      <div className="flex items-center gap-4">
        {/* Backend status */}
        <div className="hidden sm:flex items-center gap-2 text-xs font-medium bg-card border border-border/50 px-3 py-1.5 rounded-full shadow-sm">
          <Circle
            size={8}
            fill={backendUp === true ? '#10b981' : backendUp === false ? '#f43f5e' : '#f59e0b'}
            stroke="none"
            className={backendUp === null ? 'animate-pulse' : ''}
          />
          <span className="text-muted-foreground">
            {backendUp === true ? 'Backend Online' : backendUp === false ? 'Backend Offline' : 'Checking...'}
          </span>
        </div>

        {/* Theme Toggle */}
        <Button 
          variant="ghost" 
          size="icon" 
          className="text-muted-foreground hover:text-foreground"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </Button>

        {/* API Docs */}
        <Button variant="ghost" size="sm" asChild className="hidden sm:flex text-muted-foreground hover:text-foreground">
          <a href={`${apiRoot}/docs`} target="_blank" rel="noreferrer" className="flex items-center gap-2">
            <ExternalLink size={14} />
            API Docs
          </a>
        </Button>
        
        {/* Notifications */}
        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
          <Bell size={18} />
        </Button>

        {/* Avatar */}
        <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-indigo-500 to-emerald-400 flex items-center justify-center text-xs font-bold text-white shadow-md ring-2 ring-background">
          Z
        </div>
      </div>
    </header>
  )
}
