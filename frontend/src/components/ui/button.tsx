import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-[#14A6C0]',
        express: 'bg-[#B45309] text-white hover:bg-[#C25E0A]',
        secondary: 'bg-secondary text-secondary-foreground border border-white/[0.10] hover:bg-[#1E2127]',
        outline: 'border border-white/[0.10] bg-transparent text-zinc-300 hover:bg-[#17191D] hover:text-zinc-100',
        ghost: 'text-zinc-400 hover:bg-[#17191D] hover:text-zinc-100',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-red-500',
        'subtle-destructive':
          'border border-white/[0.10] bg-transparent text-zinc-400 hover:border-red-500/35 hover:bg-red-500/[0.08] hover:text-red-300',
        active: 'bg-[#17191D] text-[#38C6DF] border border-[#0E8FA6]/45',
      },
      size: {
        default: 'h-8 px-3 py-1.5',
        sm: 'h-7 rounded-md px-2.5 text-[11px]',
        xs: 'h-6 rounded-md px-2 text-[10.5px]',
        lg: 'h-9 rounded-lg px-4 text-xs font-semibold',
        icon: 'h-8 w-8',
        'icon-sm': 'h-7 w-7',
        'icon-xs': 'h-6 w-6',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
