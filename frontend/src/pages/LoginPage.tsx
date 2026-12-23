import { useState, type FormEvent } from 'react'
import { AlertCircle, Eye, EyeOff, Loader2, Lock, ShieldCheck, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/providers/AuthProvider'

export default function LoginPage() {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)
    setSubmitting(true)
    const result = await login(username.trim(), password)
    if (!result.ok) {
      setError(result.error || 'Tên đăng nhập hoặc mật khẩu không chính xác.')
    }
    setSubmitting(false)
  }

  return (
    <div className="min-h-full w-full bg-[#090A0C] text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-[390px] space-y-5">
        <div className="flex flex-col items-center text-center gap-2.5">
          <div className="w-11 h-11 rounded-xl bg-[#17191D] border border-white/[0.12] flex items-center justify-center">
            <svg
              className="w-6 h-6 text-zinc-100"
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
          <div>
            <h1 className="font-display text-lg font-semibold tracking-[0.14em] uppercase text-zinc-100">
              GOMDON HUB
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Hệ thống Gom đơn Đa nền tảng · Tích hợp VietShip
            </p>
          </div>
        </div>

        <Card className="bg-[#0D0E11] border-white/[0.08]">
          <CardHeader className="pb-4 space-y-1">
            <CardTitle className="text-sm font-semibold tracking-normal normal-case text-zinc-100">
              Đăng nhập hệ thống
            </CardTitle>
            <p className="text-xs text-zinc-500">
              Sử dụng tài khoản Quản trị viên, Quản lý kho hoặc Nhân viên được cấp.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <label htmlFor="login-username" className="text-xs font-medium text-zinc-300 block">
                  Tên đăng nhập
                </label>
                <div className="relative flex items-center">
                  <User className="w-3.5 h-3.5 text-zinc-500 absolute left-3 pointer-events-none" strokeWidth={1.75} />
                  <Input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin / warehouse / staff"
                    autoComplete="username"
                    autoFocus
                    required
                    className="pl-9 bg-[#090A0C]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="text-xs font-medium text-zinc-300 block">
                  Mật khẩu
                </label>
                <div className="relative flex items-center">
                  <Lock className="w-3.5 h-3.5 text-zinc-500 absolute left-3 pointer-events-none" strokeWidth={1.75} />
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    autoComplete="current-password"
                    required
                    className="pl-9 pr-9 bg-[#090A0C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-2.5 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-300">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>{error}</span>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={submitting || !username.trim() || !password}>
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                    <span>Đang xác thực...</span>
                  </>
                ) : (
                  <span>Đăng nhập</span>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
          <ShieldCheck className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
          <span>Phiên xác thực bảo vệ bằng JWT Cookie HttpOnly &amp; RBAC</span>
        </div>
      </div>
    </div>
  )
}
