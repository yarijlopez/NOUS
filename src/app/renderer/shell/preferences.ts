// Aplica tema y movimiento en la raíz del documento (DESIGN_SYSTEM §3; RF-UX-002, RF-UX-009) a partir de las
// preferencias persistidas en main (RF-STUDIO-012).
import { useEffect, useState } from 'react';
import { useStore } from '../state/store';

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
  const tema = useStore((s) => s.prefs.tema);
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  return tema === 'sistema' ? (systemDark ? 'dark' : 'light') : tema === 'oscuro' ? 'dark' : 'light';
}

/** Movimiento reducido efectivo: preferencia de NOUS o, si es «sistema», la del sistema operativo. */
export function useReducedMotion(): boolean {
  const movimiento = useStore((s) => s.prefs.movimiento);
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return movimiento === 'reducido' || (movimiento === 'sistema' && systemReduced);
}

export function useAppliedPreferences(): void {
  const effective = useEffectiveTheme();
  const reduced = useReducedMotion();
  useEffect(() => {
    document.documentElement.dataset['theme'] = effective;
  }, [effective]);
  useEffect(() => {
    if (reduced) document.documentElement.dataset['motion'] = 'reduced';
    else delete document.documentElement.dataset['motion'];
  }, [reduced]);
}
