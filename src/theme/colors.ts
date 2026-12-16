/** Raw colors for places className can't reach (icons, gradients, native tab bar). Keep in sync with tailwind.config.js. */
export const C = {
  saffron: '#F59E0B',
  marigold: '#F97316',
  deep: '#C2410C',
  cream: '#FFF7ED',
  ink: '#1C1917',
  muted: '#78716C',
  credit: '#DC2626',
  paid: '#16A34A',
  ai: '#7C3AED',
  aiDeep: '#4F46E5',
  white: '#FFFFFF',
} as const;

export const GRADIENTS = {
  /** warm page backdrop the glass sits on */
  page: ['#FFEDD5', '#FFF7ED', '#FCE7F3'] as const,
  hero: ['#F59E0B', '#F97316', '#E11D48'] as const,
  ai: ['#7C3AED', '#4F46E5'] as const,
  khata: ['#DC2626', '#F97316'] as const,
  stock: ['#0D9488', '#16A34A'] as const,
};
