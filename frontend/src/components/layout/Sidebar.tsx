import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  MapPin,
  ChevronLeft,
  Zap,
  Mail,
  FileText,
  Send,
  Briefcase,
  Settings
} from 'lucide-react'
import { Button } from '../ui/button'
import { cn } from '../../lib/utils'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

function NavItem({ to, icon: Icon, label, collapsed, badge }: any) {
  const location = useLocation()
  const isActive = location.pathname === to || location.pathname.startsWith(to + '/')
  return (
    <NavLink
      to={to}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all ${
        isActive 
          ? 'bg-indigo-500/10 text-indigo-400 font-medium' 
          : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
      }`}
      title={collapsed ? label : undefined}
    >
      <Icon size={18} className="shrink-0" />
      {!collapsed && (
        <div className="flex flex-1 items-center justify-between">
          <span className="text-sm">{label}</span>
          {badge && <span className="bg-indigo-500/20 text-indigo-400 text-[10px] px-1.5 py-0.5 rounded-full font-semibold">{badge}</span>}
        </div>
      )}
    </NavLink>
  )
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <aside className={`flex flex-col border-r border-border/50 bg-card/50 backdrop-blur transition-all duration-300 ${collapsed ? 'w-[72px]' : 'w-[260px]'}`}>
      {/* Logo */}
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border/50 px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500 text-white shadow-md shadow-indigo-500/20">
          <Zap size={18} className="fill-current" />
        </div>
        {!collapsed && (
          <div className="flex flex-col overflow-hidden">
            <span className="text-sm font-bold tracking-tight text-foreground leading-tight">
              Zeronix
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
              Intelligence
            </span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 scrollbar-thin scrollbar-thumb-white/10">
        <nav className="space-y-1.5 px-3">
          <div className="px-3 mb-2">
            <p className={cn("text-xs font-semibold text-muted-foreground uppercase tracking-wider", collapsed && "sr-only")}>Data Extraction</p>
          </div>
          <NavItem to="/dashboard" icon={LayoutDashboard} label="Dashboard" collapsed={collapsed} />
          <NavItem to="/maps" icon={MapPin} label="Maps Scraper" collapsed={collapsed} />
        </nav>

        <nav className="space-y-1.5 px-3 mt-8">
          <div className="px-3 mb-2">
            <p className={cn("text-xs font-semibold text-muted-foreground uppercase tracking-wider", collapsed && "sr-only")}>Email Marketing</p>
          </div>
          <NavItem to="/mailboxes" icon={Mail} label="Mailboxes" collapsed={collapsed} />
          <NavItem to="/templates" icon={FileText} label="Templates" collapsed={collapsed} />
          <NavItem to="/campaigns" icon={Send} label="Campaigns" collapsed={collapsed} />
          <NavItem to="/business" icon={Briefcase} label="Business Profile" collapsed={collapsed} />
          <NavItem to="/settings" icon={Settings} label="Settings" collapsed={collapsed} />
        </nav>
      </div>

      {/* Footer */}
      <div className="border-t border-border/50 p-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggle}
          className={`w-full text-muted-foreground hover:text-foreground ${collapsed ? 'justify-center px-0' : 'justify-start'}`}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronLeft
            size={16}
            className={`shrink-0 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`}
          />
          {!collapsed && <span className="ml-2">Collapse</span>}
        </Button>
      </div>
    </aside>
  )
}
