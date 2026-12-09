import * as React from 'react'
import { cn } from '@/lib/utils'

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<'textarea'>>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex min-h-[56px] w-full rounded-md border border-white/[0.10] bg-[#14161A] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 transition-colors focus-visible:outline-none focus-visible:border-[#0E8FA6] disabled:cursor-not-allowed disabled:opacity-60',
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = 'Textarea'

export { Textarea }
