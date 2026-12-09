import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-white/[0.08] bg-[#17191D] text-zinc-300',
        outline: 'border-white/[0.12] bg-transparent text-zinc-300',
        teal: 'border-[#0E8FA6]/35 bg-[#0E8FA6]/12 text-[#38C6DF]',
        amber: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
        emerald: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
        destructive: 'border-red-500/25 bg-red-500/10 text-red-300',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
