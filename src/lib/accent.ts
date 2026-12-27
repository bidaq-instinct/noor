export const ACCENTS = [
  { id: 'petrol', label: 'أخضر', color: '#0c6a5f' },
  { id: 'blue', label: 'أزرق', color: '#1f5a96' },
  { id: 'plum', label: 'بنفسجي', color: '#6b3f7c' },
  { id: 'brown', label: 'بني', color: '#7c4f2c' },
] as const;

export type Accent = (typeof ACCENTS)[number]['id'];
const KEY = 'noor-accent';

export function readAccent(): Accent {
  try {
    const saved = localStorage.getItem(KEY);
    return ACCENTS.find((a) => a.id === saved)?.id ?? 'petrol';
  } catch {
    return 'petrol';
  }
}

export function applyAccent(accent: Accent = readAccent()) {
  document.documentElement.dataset.accent = accent;
  try {
    localStorage.setItem(KEY, accent);
  } catch {
    // storage blocked: the colour still applies for this session
  }
}
