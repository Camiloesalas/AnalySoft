/**
 * Clean SVG Data URIs for technical roles and languages in Cytoscape.js nodes.
 * Rendered crisp on dark background with primary accents.
 */

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const databaseSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
  <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
  <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
</svg>`;

const controllerSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
</svg>`;

const serviceSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="3"></circle>
  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
</svg>`;

const pageSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
  <line x1="8" y1="21" x2="16" y2="21"></line>
  <line x1="12" y1="17" x2="12" y2="21"></line>
</svg>`;

const guardSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
</svg>`;

const moduleSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
  <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
  <line x1="12" y1="22.08" x2="12" y2="12"></line>
</svg>`;

const fileCodeSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path>
  <polyline points="14 2 14 8 20 8"></polyline>
  <path d="m10 13-2 2 2 2"></path>
  <path d="m14 13 2 2-2 2"></path>
</svg>`;

export const ROLE_ICONS: Record<string, string> = {
  database: svgToDataUri(databaseSvg),
  entity: svgToDataUri(databaseSvg),
  repository: svgToDataUri(databaseSvg),

  controller: svgToDataUri(controllerSvg),
  'api-route': svgToDataUri(controllerSvg),
  gateway: svgToDataUri(controllerSvg),

  service: svgToDataUri(serviceSvg),
  application: svgToDataUri(serviceSvg),

  page: svgToDataUri(pageSvg),
  screen: svgToDataUri(pageSvg),
  layout: svgToDataUri(pageSvg),
  component: svgToDataUri(pageSvg),
  presentation: svgToDataUri(pageSvg),

  navigation: svgToDataUri(controllerSvg),
  state: svgToDataUri(serviceSvg),

  guard: svgToDataUri(guardSvg),
  interceptor: svgToDataUri(guardSvg),
  middleware: svgToDataUri(guardSvg),
  strategy: svgToDataUri(guardSvg),

  module: svgToDataUri(moduleSvg),
  bootstrap: svgToDataUri(moduleSvg),
  infrastructure: svgToDataUri(moduleSvg),

  util: svgToDataUri(fileCodeSvg),
  dto: svgToDataUri(fileCodeSvg),
  pipe: svgToDataUri(fileCodeSvg),
  hook: svgToDataUri(fileCodeSvg),
  cli: svgToDataUri(controllerSvg),
  tui: svgToDataUri(pageSvg),
  plugin: svgToDataUri(moduleSvg),
  parser: svgToDataUri(serviceSvg),
  detector: svgToDataUri(serviceSvg),
  script: svgToDataUri(fileCodeSvg),
  adapter: svgToDataUri(moduleSvg),
  config: svgToDataUri(databaseSvg),
  boundary: svgToDataUri(guardSvg),
  filter: svgToDataUri(guardSvg),
  unclassified: svgToDataUri(fileCodeSvg),
};

export interface RoleMetadata {
  displayName: string;
  category: string;
  badgeColor: string;
  borderColor: string;
}

export const ROLE_METADATA: Record<string, RoleMetadata> = {
  entity: { displayName: 'Entidad BD', category: 'Base de Datos', badgeColor: 'bg-amber-500/15 text-amber-400', borderColor: '#f59e0b' },
  repository: { displayName: 'Repositorio BD', category: 'Base de Datos', badgeColor: 'bg-amber-500/15 text-amber-400', borderColor: '#f59e0b' },
  database: { displayName: 'Base de Datos', category: 'Base de Datos', badgeColor: 'bg-amber-500/15 text-amber-400', borderColor: '#f59e0b' },

  controller: { displayName: 'Controlador API', category: 'Controlador / API', badgeColor: 'bg-blue-500/15 text-blue-400', borderColor: '#3b82f6' },
  'api-route': { displayName: 'Ruta API', category: 'Controlador / API', badgeColor: 'bg-purple-500/15 text-purple-400', borderColor: '#a855f7' },

  service: { displayName: 'Servicio de Negocio', category: 'Servicio Lógico', badgeColor: 'bg-emerald-500/15 text-emerald-400', borderColor: '#10b981' },

  page: { displayName: 'Página Web', category: 'Interfaz de Usuario', badgeColor: 'bg-indigo-500/15 text-indigo-400', borderColor: '#6366f1' },
  screen: { displayName: 'Pantalla Móvil', category: 'Interfaz de Usuario', badgeColor: 'bg-indigo-500/15 text-indigo-400', borderColor: '#6366f1' },
  layout: { displayName: 'Layout UI', category: 'Interfaz de Usuario', badgeColor: 'bg-violet-500/15 text-violet-400', borderColor: '#8b5cf6' },
  component: { displayName: 'Componente UI', category: 'Interfaz de Usuario', badgeColor: 'bg-cyan-500/15 text-cyan-400', borderColor: '#06b6d4' },
  navigation: { displayName: 'Navegación Móvil', category: 'Controlador / API', badgeColor: 'bg-purple-500/15 text-purple-400', borderColor: '#a855f7' },
  state: { displayName: 'Estado / Context', category: 'Servicio Lógico', badgeColor: 'bg-emerald-500/15 text-emerald-400', borderColor: '#10b981' },
  hook: { displayName: 'Hook React', category: 'Interfaz de Usuario', badgeColor: 'bg-pink-500/15 text-pink-400', borderColor: '#ec4899' },

  guard: { displayName: 'Guardia de Seguridad', category: 'Seguridad / Middleware', badgeColor: 'bg-red-500/15 text-red-400', borderColor: '#ef4444' },
  middleware: { displayName: 'Middleware', category: 'Seguridad / Middleware', badgeColor: 'bg-red-500/15 text-red-400', borderColor: '#ef4444' },
  interceptor: { displayName: 'Interceptador', category: 'Seguridad / Middleware', badgeColor: 'bg-rose-500/15 text-rose-400', borderColor: '#f43f5e' },
  strategy: { displayName: 'Estrategia Auth', category: 'Seguridad / Middleware', badgeColor: 'bg-red-500/15 text-red-400', borderColor: '#ef4444' },

  module: { displayName: 'Módulo de Sistema', category: 'Módulo / Estructura', badgeColor: 'bg-teal-500/15 text-teal-400', borderColor: '#14b8a6' },
  bootstrap: { displayName: 'Punto de Entrada', category: 'Módulo / Estructura', badgeColor: 'bg-teal-500/15 text-teal-400', borderColor: '#14b8a6' },

  dto: { displayName: 'Objeto Transferencia (DTO)', category: 'Core / Lib', badgeColor: 'bg-gray-500/15 text-gray-400', borderColor: '#6b7280' },
  util: { displayName: 'Core / Utilidad', category: 'Core / Lib', badgeColor: 'bg-sky-500/15 text-sky-400', borderColor: '#0ea5e9' },
  pipe: { displayName: 'Tubería / Pipe', category: 'Core / Lib', badgeColor: 'bg-gray-500/15 text-gray-400', borderColor: '#6b7280' },
  cli: { displayName: 'CLI / Comando', category: 'CLI / Entrypoint', badgeColor: 'bg-blue-500/15 text-blue-400', borderColor: '#3b82f6' },
  tui: { displayName: 'TUI / Interfaz', category: 'TUI / UI', badgeColor: 'bg-violet-500/15 text-violet-400', borderColor: '#8b5cf6' },
  plugin: { displayName: 'Hook / Plugin', category: 'Hooks / Plugins', badgeColor: 'bg-pink-500/15 text-pink-400', borderColor: '#ec4899' },
  parser: { displayName: 'Parser / AST', category: 'Core / Lib', badgeColor: 'bg-emerald-500/15 text-emerald-400', borderColor: '#10b981' },
  detector: { displayName: 'Detector / Analizador', category: 'Core / Lib', badgeColor: 'bg-teal-500/15 text-teal-400', borderColor: '#14b8a6' },
  script: { displayName: 'Script / Tooling', category: 'CLI / Entrypoint', badgeColor: 'bg-indigo-500/15 text-indigo-300', borderColor: '#6366f1' },
  adapter: { displayName: 'Adaptador / I/O', category: 'Infraestructura', badgeColor: 'bg-amber-500/15 text-amber-400', borderColor: '#f59e0b' },
  config: { displayName: 'Configuración', category: 'Infraestructura', badgeColor: 'bg-slate-500/15 text-slate-300', borderColor: '#64748b' },
  boundary: { displayName: 'Error Boundary', category: 'Interfaz de Usuario', badgeColor: 'bg-rose-500/15 text-rose-400', borderColor: '#f43f5e' },
  filter: { displayName: 'Filtro Excepciones', category: 'Seguridad / Middleware', badgeColor: 'bg-rose-500/15 text-rose-400', borderColor: '#f43f5e' },
  unclassified: { displayName: 'Archivo de Código', category: 'General', badgeColor: 'bg-gray-800 text-gray-400', borderColor: '#4b5563' },
};

export function getRoleMeta(role: string | null): RoleMetadata {
  return ROLE_METADATA[role ?? 'unclassified'] ?? {
    displayName: role ? role.toUpperCase() : 'General',
    category: 'General',
    badgeColor: 'bg-gray-800 text-gray-400',
    borderColor: '#6b7280',
  };
}

export function getRoleIcon(role: string | null): string {
  return ROLE_ICONS[role ?? 'unclassified'] ?? ROLE_ICONS.unclassified;
}
