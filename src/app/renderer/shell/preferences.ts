// Aplica tema y movimiento en la raíz del documento (DESIGN_SYSTEM §3; RF-UX-002, RF-UX-009).
import { useEffect, useState } from 'react';
import { useUi } from '../state/ui-store';

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

export function useEffectiveTheme(): 'light' | 'dark' {
  const theme = useUi((s) => s.theme);
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
}

export function useAppliedPreferences(): void {
  const effective = useEffectiveTheme();
  const motion = useUi((s) => s.motion);
  useEffect(() => {
    document.documentElement.dataset['theme'] = effective;
  }, [effective]);
  useEffect(() => {
    if (motion === 'reduced') document.documentElement.dataset['motion'] = 'reduced';
    else delete document.documentElement.dataset['motion'];
  }, [motion]);
}
