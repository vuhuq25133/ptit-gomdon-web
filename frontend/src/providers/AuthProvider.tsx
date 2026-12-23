import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

export type AuthRole = 'admin' | 'warehouse' | 'staff'

export type AuthUser = {
  username: string
  role: AuthRole
  display_name: string
  is_admin: boolean
  is_warehouse?: boolean
}

type LoginResult = {
  ok: boolean
  error?: string
  status?: number
}

type AuthContextValue = {
  user: AuthUser | null
  isAdmin: boolean
  isWarehouse: boolean
  canManageWarehouse: boolean
  loading: boolean
  login: (username: string, password: string) => Promise<LoginResult>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { credentials: 'same-origin' })
      if (!res.ok) {
        setUser(null)
        return
      }
      const json = await res.json()
      if (json?.success && json.authenticated && json.user) {
        setUser(json.user as AuthUser)
      } else {
        setUser(null)
      }
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshSession()
  }, [refreshSession])

  const login = useCallback(async (username: string, password: string): Promise<LoginResult> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json?.success && json.user) {
        setUser(json.user as AuthUser)
        return { ok: true, status: res.status }
      }
      return {
        ok: false,
        status: res.status,
        error: json?.error || 'Đăng nhập thất bại. Vui lòng thử lại.'
      }
    } catch {
      return { ok: false, error: 'Không thể kết nối máy chủ xác thực.' }
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
    } catch {
      // Xóa trạng thái cục bộ kể cả khi mạng tạm ngắt
    } finally {
      setUser(null)
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    const isAdmin = Boolean(user?.is_admin || user?.role === 'admin')
    const isWarehouse = Boolean(user?.is_warehouse || user?.role === 'warehouse')
    return {
      user,
      isAdmin,
      isWarehouse,
      canManageWarehouse: isAdmin || isWarehouse,
      loading,
      login,
      logout,
      refreshSession
    }
  }, [user, loading, login, logout, refreshSession])

  if (loading) {
    return (
      <div className="h-full w-full bg-[#090A0C] text-zinc-300 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#38C6DF]" strokeWidth={1.75} />
        <p className="font-mono text-xs text-zinc-500">Đang kiểm tra phiên đăng nhập...</p>
      </div>
    )
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth phải được gọi bên trong AuthProvider')
  }
  return ctx
}
