import clsx from 'clsx'

export function Button({ children, variant = 'default', size = 'sm', onClick, className, ...props }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-md font-sans font-medium transition-all duration-150 cursor-pointer',
        size === 'sm' && 'px-3 py-1.5 text-xs',
        size === 'md' && 'px-4 py-2 text-sm',
        variant === 'default' && 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300',
        variant === 'primary' && 'bg-navy-800 text-white hover:bg-navy-700',
        variant === 'danger' && 'bg-red-50 border border-red-200 text-red-600 hover:bg-red-100',
        variant === 'ghost' && 'text-gray-500 hover:bg-gray-100',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
