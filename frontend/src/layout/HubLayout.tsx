import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import HubHeader, { type HubTab } from './HubHeader'

type HubDrawerContextValue = {
  isCompact: boolean
  leftOpen: boolean
  rightOpen: boolean
  closeDrawers: () => void
  setHasDraftOrder: (hasDraft: boolean) => void
}

const HubDrawerContext = createContext<HubDrawerContextValue | null>(null)

export function useHubDrawer(): HubDrawerContextValue {
  const ctx = useContext(HubDrawerContext)
  if (!ctx) throw new Error('useHubDrawer phải được dùng bên trong HubLayout')
  return ctx
}

type HubLayoutProps = {
  activeTab: HubTab
  onTabChange: (tab: HubTab) => void
  children: ReactNode
}

// HubLayout – Vỏ bố cục chung toàn trang (tách riêng HubHeader, chứa 2 Page Hub chung 1 đường dẫn)
export default function HubLayout({ activeTab, onTabChange, children }: HubLayoutProps) {
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  )
  const [leftOpen, setLeftOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1100 : true
  )
  const [rightOpen, setRightOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  )
  const [hasDraftOrder, setHasDraftOrder] = useState<boolean>(false)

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

  const toggleLeft = useCallback(() => {
    setLeftOpen((prev) => {
      const next = !prev
      if (isCompact && next) setRightOpen(false)
      return next
    })
  }, [isCompact])

  const toggleRight = useCallback(() => {
    setRightOpen((prev) => {
      const next = !prev
      if (isCompact && next) setLeftOpen(false)
      return next
    })
  }, [isCompact])

  const closeDrawers = useCallback(() => {
    setLeftOpen(false)
    setRightOpen(false)
  }, [])

  return (
    <HubDrawerContext.Provider value={{ isCompact, leftOpen, rightOpen, closeDrawers, setHasDraftOrder }}>
      <div className="flex h-full w-full overflow-hidden bg-background text-foreground">
        <div className="flex flex-col w-full h-full min-w-0">
          <HubHeader
            activeTab={activeTab}
            onTabChange={onTabChange}
            leftOpen={leftOpen}
            rightOpen={rightOpen}
            hasDraftOrder={hasDraftOrder}
            onToggleLeft={toggleLeft}
            onToggleRight={toggleRight}
          />
          <div className="flex-1 min-h-0 overflow-hidden bg-background">{children}</div>
        </div>
      </div>
    </HubDrawerContext.Provider>
  )
}
