import { useState, useEffect, type ReactNode } from 'react'
import { LogOut, MessageSquare, Package, PanelLeft, PanelRight, Radio, ShieldCheck, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth } from '@/providers/AuthProvider'

type HubLayoutProps = {
  activeTab: 'chat' | 'orders'
  onTabChange: (tab: 'chat' | 'orders') => void
  leftPane: ReactNode
  centerPane: ReactNode
  rightPane: ReactNode
  ordersView: ReactNode
  hasDraftOrder?: boolean
}

// HubLayout – shadcn/ui + Obsidian Dark Shell
export default function HubLayout({
  activeTab,
  onTabChange,
  leftPane,
  centerPane,
  rightPane,
  ordersView,
  hasDraftOrder = false
}: HubLayoutProps) {
  const { user, isAdmin, logout } = useAuth()
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  )

  const [leftOpen, setLeftOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1100 : true
  )
  const [rightOpen, setRightOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  )

  const isCompact = viewportWidth < 768

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        if (e.altKey) {
          setRightOpen((prev) => !prev)
        } else {
          setLeftOpen((prev) => !prev)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const toggleLeft = () => {
    setLeftOpen((prev) => {
      const next = !prev
      if (isCompact && next) setRightOpen(false)
      return next
    })
  }

  const toggleRight = () => {
    setRightOpen((prev) => {
      const next = !prev
      if (isCompact && next) setLeftOpen(false)
      return next
    })
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-background text-foreground">
      <div className="flex flex-col w-full h-full min-w-0">
        {/* Header toàn trang */}
        <header className="flex items-center justify-between gap-3 px-3 h-12 bg-[#0D0E11] border-b border-white/[0.08] shrink-0 select-none">
          {/* Cụm Trái: Toggle Left Sidebar + Brand Emblem */}
          <div className="flex items-center gap-2.5 min-w-0">
            {activeTab === 'chat' && (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={leftOpen ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={toggleLeft}
                      aria-label="Đóng mở danh sách hội thoại"
                      className="px-2"
                    >
                      <PanelLeft className="w-4 h-4" strokeWidth={1.6} />
                      <span className="hidden lg:inline">Hội thoại</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {leftOpen ? 'Thu gọn' : 'Mở'} danh sách hội thoại <kbd className="ml-1 font-mono text-[10px] text-zinc-400">Ctrl+B</kbd>
                  </TooltipContent>
                </Tooltip>
                <Separator orientation="vertical" className="h-4 hidden sm:block" />
              </>
            )}

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#17191D] border border-white/[0.12] flex items-center justify-center shrink-0">
                <svg
                  className="w-4 h-4 text-zinc-100"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3L4 7.5L12 12L20 7.5L12 3Z" />
                  <path d="M4 12.5L12 17L20 12.5" stroke="#0E8FA6" />
                  <path d="M4 16.5L12 21L20 16.5" stroke="#0E8FA6" strokeOpacity="0.65" />
                </svg>
              </div>
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-2">
                  <span className="font-display text-[13px] font-semibold tracking-[0.14em] uppercase text-zinc-100 truncate">
                    GOMDON HUB
                  </span>
                  {user && (
                    <Badge
                      variant="secondary"
                      className="hidden sm:inline-flex py-0.5 px-2 text-[10px] gap-1 text-zinc-300 shrink-0"
                      title={user.display_name}
                    >
                      {isAdmin ? (
                        <ShieldCheck className="w-3 h-3 text-zinc-400" strokeWidth={1.85} />
                      ) : (
                        <User className="w-3 h-3 text-zinc-400" strokeWidth={1.85} />
                      )}
                      <span className="font-mono uppercase">{user.role}</span>
                    </Badge>
                  )}
                </div>
                <div className="hidden md:block font-mono text-[9px] tracking-[0.14em] uppercase text-zinc-500 truncate">
                  FACEBOOK · ZALO · MULTICHANNEL
                </div>
              </div>
            </div>
          </div>

          {/* Cụm Giữa: shadcn Radix Tabs */}
          <Tabs
            value={activeTab}
            onValueChange={(val) => onTabChange(val as 'chat' | 'orders')}
            className="shrink-0"
          >
            <TabsList className="p-1 gap-1">
              <TabsTrigger value="chat" className="px-3 py-1">
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Hộp thư Chat</span>
                <span className="sm:hidden">Chat</span>
              </TabsTrigger>
              <TabsTrigger value="orders" className="px-3 py-1">
                <Package className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Đơn hàng gom</span>
                <span className="sm:hidden">Đơn gom</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Cụm Phải: Trạng thái + Đăng xuất + Toggle Right Sidebar */}
          <div className="flex items-center gap-2 shrink-0 min-w-[40px] justify-end">
            <Badge variant="secondary" className="hidden xl:inline-flex py-1 px-2.5 text-zinc-400">
              <Radio className="w-3 h-3 text-emerald-400" strokeWidth={2} />
              TRỰC TUYẾN
            </Badge>

            {user && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void logout()}
                    aria-label="Đăng xuất"
                    className="px-2 text-zinc-400 hover:text-zinc-100"
                  >
                    <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Đăng xuất ({user.username})
                </TooltipContent>
              </Tooltip>
            )}

            {activeTab === 'chat' && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant={rightOpen ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={toggleRight}
                    aria-label="Đóng mở phiếu đơn hàng"
                    className="relative px-2"
                  >
                    <span className="hidden lg:inline">Phiếu đơn</span>
                    <PanelRight className="w-4 h-4" strokeWidth={1.6} />
                    {!rightOpen && hasDraftOrder && (
                      <span
                        className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-[#0D0E11]"
                        title="Đang có đơn nháp chờ chốt"
                      />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {rightOpen ? 'Thu gọn' : 'Mở'} phiếu đơn hàng <kbd className="ml-1 font-mono text-[10px] text-zinc-400">Ctrl+Alt+B</kbd>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </header>

        {/* Vùng nội dung chính */}
        {activeTab === 'orders' ? (
          <div className="flex-1 min-h-0 overflow-hidden bg-background">{ordersView}</div>
        ) : (
          <div className="relative flex flex-1 min-h-0 overflow-hidden">
            {isCompact && (leftOpen || rightOpen) && (
              <div
                onClick={() => {
                  setLeftOpen(false)
                  setRightOpen(false)
                }}
                className="absolute inset-0 z-20 bg-black/70 transition-opacity"
              />
            )}

            {/* CỘT 1 – Danh sách hội thoại */}
            <aside
              className={
                isCompact
                  ? `absolute inset-y-0 left-0 z-30 w-[284px] max-w-[85vw] bg-card border-r border-white/[0.08] transform transition-transform duration-200 ease-out ${
                      leftOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
                    }`
                  : `shrink-0 bg-card overflow-hidden transition-[width] duration-200 ease-out ${
                      leftOpen ? 'w-[284px] border-r border-white/[0.08]' : 'w-0 border-r-0'
                    }`
              }
            >
              <div className="w-[284px] h-full overflow-y-auto">{leftPane}</div>
            </aside>

            {/* CỘT 2 – Khung chat trung tâm */}
            <main className="flex-1 flex flex-col min-w-0 bg-background">{centerPane}</main>

            {/* CỘT 3 – Phiếu đơn hàng */}
            <aside
              className={
                isCompact
                  ? `absolute inset-y-0 right-0 z-30 w-[352px] max-w-[92vw] bg-card border-l border-white/[0.08] transform transition-transform duration-200 ease-out ${
                      rightOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
                    }`
                  : `shrink-0 bg-card overflow-hidden transition-[width] duration-200 ease-out ${
                      rightOpen ? 'w-[352px] border-l border-white/[0.08]' : 'w-0 border-l-0'
                    }`
              }
            >
              <div className="w-[352px] h-full overflow-y-auto">{rightPane}</div>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
