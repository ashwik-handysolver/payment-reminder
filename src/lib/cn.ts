import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** tailwind-merge must know our custom font-size tokens so `text-hero` isn't mistaken for a colour. */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'micro',
            'page',
            'bar',
            'note',
            'xs',
            'sm',
            'base',
            'lg',
            'brand',
            'xl',
            '2xl',
            'figure',
            '3xl',
            '4xl',
            'hero',
          ],
        },
      ],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
