import {
  BarChart3,
  LogOut,
  MessageSquare,
  Package,
  PanelLeft,
  PanelRight,
  Radio,
  ShieldCheck,
  Tag,
  User,
  Warehouse
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth, type AuthRole } from '@/providers/AuthProvider'

export type HubTab = 'chat' | 'orders' | 'warehouse' | 'promotions' | 'analytics'

export function getAllowedTabsForRole(role?: AuthRole | null): HubTab[] {
  if (role === 'admin') return ['chat', 'orders', 'warehouse', 'promotions', 'analytics']
  if (role === 'warehouse') return ['warehouse']
  return ['chat', 'orders']
}

type HubHeaderProps = {
  activeTab: HubTab
  onTabChange: (tab: HubTab) => void
  leftOpen: boolean
  rightOpen: boolean
  hasDraftOrder: boolean
  onToggleLeft: () => void
  onToggleRight: () => void
}

const ROLE_LABEL: Record<AuthRole, string> = {
  admin: 'ADMIN',
  warehouse: 'KHO',
  staff: 'STAFF'
}

export default function HubHeader({
  activeTab,
  onTabChange,
  leftOpen,
  rightOpen,
  hasDraftOrder,
  onToggleLeft,
  onToggleRight
}: HubHeaderProps) {
  const { user, isAdmin, isWarehouse, logout } = useAuth()
  const allowedTabs = getAllowedTabsForRole(user?.role)

  return (
    <header className="no-print flex items-center justify-between gap-2 px-3 h-12 bg-[#0D0E11] border-b border-white/[0.08] shrink-0 select-none">
      {/* Cụm Trái: Toggle Left Sidebar + Brand Emblem + Role */}
      <div className="flex items-center gap-2 min-w-0">
        {activeTab === 'chat' && (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={leftOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={onToggleLeft}
                  aria-label="Đóng mở danh sách hội thoại"
                  className="px-2"
                >
                  <PanelLeft className="w-4 h-4" strokeWidth={1.6} />
                  <span className="hidden xl:inline">Hội thoại</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {leftOpen ? 'Thu gọn' : 'Mở'} danh sách hội thoại <kbd className="ml-1 font-mono text-[10px] text-zinc-400">Ctrl+B</kbd>
              </TooltipContent>
            </Tooltip>
            <Separator orientation="vertical" className="h-4 hidden sm:block" />
          </>
        )}

        <div className="flex items-center gap-2 min-w-0">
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
            <div className="flex items-center gap-1.5">
              <span className="font-display text-[13px] font-semibold tracking-[0.14em] uppercase text-zinc-100 truncate">
                GOMDON HUB
              </span>
              {user && (
                <Badge
                  variant={isAdmin ? 'teal' : isWarehouse ? 'amber' : 'secondary'}
                  className="hidden sm:inline-flex py-0.5 px-2 text-[10px] gap-1 shrink-0"
                  title={user.display_name}
                >
                  {isAdmin ? (
                    <ShieldCheck className="w-3 h-3" strokeWidth={1.85} />
                  ) : isWarehouse ? (
                    <Warehouse className="w-3 h-3" strokeWidth={1.85} />
                  ) : (
                    <User className="w-3 h-3" strokeWidth={1.85} />
                  )}
                  <span className="font-mono uppercase">{ROLE_LABEL[user.role] || user.role}</span>
                </Badge>
              )}
            </div>
            <div className="hidden lg:block font-mono text-[9px] tracking-[0.14em] uppercase text-zinc-500 truncate">
              STOREFRONT · FACEBOOK · ZALO · SÀN TMĐT
            </div>
          </div>
        </div>
      </div>

      {/* Cụm Giữa: Thanh chuyển Tab theo đúng vai trò */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          const next = val as HubTab
          if (allowedTabs.includes(next)) onTabChange(next)
        }}
        className="shrink-0"
      >
        <TabsList className="p-1 gap-0.5">
          {allowedTabs.includes('chat') && (
            <TabsTrigger value="chat" className="px-2.5 py-1 text-xs">
              <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden md:inline">Hộp thư</span>
            </TabsTrigger>
          )}
          {allowedTabs.includes('orders') && (
            <TabsTrigger value="orders" className="px-2.5 py-1 text-xs">
              <Package className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden md:inline">Đơn gom</span>
            </TabsTrigger>
          )}
          {allowedTabs.includes('warehouse') && (
            <TabsTrigger value="warehouse" className="px-2.5 py-1 text-xs">
              <Warehouse className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden md:inline">Kho &amp; Đóng gói</span>
              <span className="md:hidden">Kho</span>
            </TabsTrigger>
          )}
          {allowedTabs.includes('promotions') && (
            <TabsTrigger value="promotions" className="px-2.5 py-1 text-xs">
              <Tag className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden md:inline">Khuyến mãi</span>
            </TabsTrigger>
          )}
          {allowedTabs.includes('analytics') && (
            <TabsTrigger value="analytics" className="px-2.5 py-1 text-xs">
              <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden md:inline">Thống kê</span>
            </TabsTrigger>
          )}
        </TabsList>
      </Tabs>

      {/* Cụm Phải: Trạng thái + Đăng xuất + Toggle Right Sidebar */}
      <div className="flex items-center gap-1.5 shrink-0 min-w-[40px] justify-end">
        <Badge variant="secondary" className="hidden 2xl:inline-flex py-1 px-2.5 text-zinc-400">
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
            <TooltipContent>Đăng xuất ({user.display_name} - {user.username})</TooltipContent>
          </Tooltip>
        )}

        {activeTab === 'chat' && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant={rightOpen ? 'secondary' : 'ghost'}
                size="sm"
                onClick={onToggleRight}
                aria-label="Đóng mở phiếu đơn hàng"
                className="relative px-2"
              >
                <span className="hidden xl:inline">Phiếu đơn</span>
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
  )
}
