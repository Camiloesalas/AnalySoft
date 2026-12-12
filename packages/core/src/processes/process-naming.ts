const ROLE_SUFFIX_RE =
  /(?:\.(?:controller|controllers|route|routes|router|handler|handlers|endpoint|endpoints|service|services|page|pages|screen|screens|view|views|layout|module|dto|entity|model|repository|repo|guard|interceptor|pipe|filter|strategy|hook|use-?case|usecase|action|actions|command|commands|cmd|cli|tui|spec|test|helper|helpers|util|utils))+$|(?:Controller|Router|Route|Handler|Endpoint|Service|Page|Screen|View|Layout|Module|UseCase|Action|Command|Cli|Tui)$/;

const GENERIC_SEGMENTS = new Set([
  'src', 'app', 'apps', 'packages', 'pkg', 'lib', 'libs', 'internal', 'core',
  'modules', 'module', 'features', 'feature', 'domains', 'domain',
  'controllers', 'controller', 'routes', 'route', 'routers', 'router',
  'handlers', 'handler', 'endpoints', 'endpoint', 'api', 'apis', 'v1', 'v2', 'v3',
  'pages', 'page', 'screens', 'screen', 'views', 'view', 'components', 'component',
  'services', 'service', 'repositories', 'repository', 'models', 'entities',
  'utils', 'util', 'helpers', 'helper', 'shared', 'common', 'types', 'dto', 'dtos',
  'config', 'configs', 'middleware', 'middlewares', 'guards', 'pipes', 'filters',
  'index', 'main', 'mod', 'default', 'layout', 'loading', 'error', 'not-found',
  'cli', 'cmd', 'commands', 'bin', 'scripts', 'web', 'server', 'backend', 'frontend',
]);

const FRIENDLY_NAMES: Record<string, string> = {
  auth: 'Autenticación',
  authentication: 'Autenticación',
  login: 'Login',
  signin: 'Login',
  'sign-in': 'Login',
  register: 'Registro',
  signup: 'Registro',
  'sign-up': 'Registro',
  registration: 'Registro',
  logout: 'Cierre de Sesión',
  health: 'Health Check',
  analyze: 'Análisis de Arquitectura',
  binary: 'Auditoría Binaria',
  uml: 'Diagramas UML',
  neural: 'Mapa Neuronal',
  advisor: 'Diagnóstico de Salud',
  users: 'Usuarios',
  user: 'Usuarios',
  profile: 'Perfil',
  payments: 'Pagos',
  payment: 'Pagos',
  billing: 'Facturación',
  checkout: 'Checkout',
  orders: 'Pedidos',
  order: 'Pedidos',
  notifications: 'Notificaciones',
  notification: 'Notificaciones',
  dashboard: 'Dashboard',
  settings: 'Configuración',
  search: 'Búsqueda',
  reports: 'Reportes',
  report: 'Reportes',
};

function stripFileExtension(fileName: string): string {
  const dotIdx = fileName.indexOf('.');
  if (dotIdx <= 0) return fileName;
  return fileName.slice(0, fileName.lastIndexOf('.'));
}

function toKebabSlug(raw: string): string {
  return raw
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .replace(/[^a-zA-Z0-9\u00C0-\u024F-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

function isDynamicRouteSegment(seg: string): boolean {
  return (seg.startsWith('[') && seg.endsWith(']')) || seg.startsWith(':') || (seg.startsWith('(') && seg.endsWith(')'));
}

const ACTION_VERBS = new Set([
  'create', 'update', 'edit', 'delete', 'remove', 'destroy', 'store',
  'list', 'detail', 'get', 'show', 'search',
  'apply', 'submit', 'verify', 'reset',
  'export', 'import', 'upload', 'download',
  'cancel', 'approve', 'reject', 'callback', 'webhook', 'status',
]);

/**
 * Extracts a normalized process key from a file path (e.g.
 * "src/auth/login.controller.ts" -> "login",
 * "app/api/vacancies/apply/route.ts" -> "vacancies-apply",
 * "src/postulaciones/postulacion.controller.ts" -> "postulaciones").
 */
export function extractProcessSlug(nodeId: string): string | null {
  const normalized = nodeId.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length === 0) return null;

  const fileName = parts[parts.length - 1];
  const noExt = stripFileExtension(fileName);
  const cleanedStem = toKebabSlug(noExt.replace(ROLE_SUFFIX_RE, ''));

  // Walk backwards through directory segments to collect meaningful domain context
  const meaningfulDirs: string[] = [];
  for (let i = parts.length - 2; i >= 0 && meaningfulDirs.length < 2; i--) {
    const seg = parts[i];
    if (isDynamicRouteSegment(seg)) continue;
    const slug = toKebabSlug(seg);
    if (!slug || GENERIC_SEGMENTS.has(slug)) continue;
    meaningfulDirs.unshift(slug);
  }

  // Specific stem (like "login", "register", "apply-vacancy") wins cleanly
  if (cleanedStem && !GENERIC_SEGMENTS.has(cleanedStem)) {
    const parent = meaningfulDirs[meaningfulDirs.length - 1];
    if (parent && parent !== cleanedStem && !cleanedStem.includes(parent) && !parent.includes(cleanedStem)) {
      if (ACTION_VERBS.has(cleanedStem)) {
        return `${parent}-${cleanedStem}`;
      }
    }
    return cleanedStem;
  }

  // Otherwise derive from meaningful folder path (Next.js app/login/page.tsx -> "login", app/vacancies/apply/route.ts -> "vacancies-apply")
  if (meaningfulDirs.length > 0) {
    return meaningfulDirs.join('-');
  }

  return null;
}

export function formatProcessName(slug: string): string {
  const friendly = FRIENDLY_NAMES[slug];
  if (friendly) return friendly;

  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => {
      const mapped = FRIENDLY_NAMES[word];
      if (mapped && slug.split('-').length === 1) return mapped;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function extractFeatureDirectory(nodeId: string): string | null {
  const normalized = nodeId.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const dir = parts.slice(0, -1).join('/');
  const leafDir = toKebabSlug(parts[parts.length - 2]);
  if (!leafDir || GENERIC_SEGMENTS.has(leafDir)) return null;
  return dir;
}

