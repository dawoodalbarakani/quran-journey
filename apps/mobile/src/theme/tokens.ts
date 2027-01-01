export const colors = {
  brand: '#176B48',
  accent: '#D5B77A',
  background: '#F5F1E8',
  surface: '#FFFFFF',
  foreground: '#202923',
  muted: '#5B655E',
  border: '#E4DED1',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
} as const;

export const layout = {
  direction: 'rtl' as const,
  minimumTouchTarget: 48,
} as const;
