// Catálogo de textos en español (RF-UX-012, RNF-I18N-001).
export const es = {
  'marca.lema': 'Muchas mentes. Una inteligencia en evolución.',
  'accion.nuevaTarea': 'Nueva tarea',
  'navegacion.titulo': 'Navegación',
  'vista.control': 'Centro de control',
  'vista.projects': 'Proyectos',
  'vista.agents': 'Agentes',
  'vista.flows': 'Flujos de trabajo',
  'vista.skills': 'Skills',
  'vista.history': 'Historial',
  'vista.settings': 'Configuración',
  'barra.sinProyecto': 'Sin proyecto activo',
  'barra.recursos': 'Recursos no disponibles',
  'barra.aprobaciones': 'Aprobaciones',
  'barra.temaClaro': 'Cambiar a tema claro',
  'barra.temaOscuro': 'Cambiar a tema oscuro',
  'estado.noDisponible': 'No disponible',
  'estado.disponibleEn': 'Disponible en {entrega}',
  'estado.pendiente': 'Pendiente',
  'lateral.proyectos': 'Proyectos',
  'lateral.sinProyectos': 'Sin proyectos registrados',
  'lateral.entorno': 'Entorno',
  cargando: 'Cargando',
} as const;

export type MessageKey = keyof typeof es;

export function t(key: MessageKey, vars: Readonly<Record<string, string>> = {}): string {
  return es[key].replace(/\{(\w+)\}/g, (_m, name: string) => vars[name] ?? `{${name}}`);
}
