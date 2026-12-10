import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface PythonFrameworkDetectionResult {
  isDjango: boolean;
  isFastApi: boolean;
  packageScope: string | null;
}

/**
 * Checks if a directory is a Django or FastAPI project.
 */
export function detectDjangoProject(
  requirementsOrPyprojectPath: string,
): PythonFrameworkDetectionResult {
  const dir = path.dirname(requirementsOrPyprojectPath);

  let content = '';
  try {
    content = fs.readFileSync(requirementsOrPyprojectPath, 'utf-8').toLowerCase();
  } catch {
    // Manifest unreadable; fall back to directory heuristics
  }

  const isDjango =
    content.includes('django') ||
    fs.existsSync(path.join(dir, 'manage.py')) ||
    fs.existsSync(path.join(dir, 'wsgi.py')) ||
    fs.existsSync(path.join(dir, 'asgi.py'));

  const isFastApi =
    content.includes('fastapi') ||
    content.includes('starlette');

  if (!isDjango && !isFastApi) {
    return { isDjango: false, isFastApi: false, packageScope: null };
  }

  return {
    isDjango,
    isFastApi,
    packageScope: requirementsOrPyprojectPath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Views / Controllers / Endpoints
  { patterns: ['**/views.py', '**/views/*.py', '**/endpoints/*.py', '**/routers/*.py', '**/api/*.py', '**/routes.py'], role: 'controller', layer: 'presentation' },
  // Models / Schemas
  { patterns: ['**/models.py', '**/models/*.py', '**/schemas.py', '**/schemas/*.py'], role: 'entity', layer: 'domain' },
  // Services / Use Cases
  { patterns: ['**/services.py', '**/services/*.py', '**/use_cases/*.py', '**/domain/*.py'], role: 'service', layer: 'application' },
  // Repositories / Data Access / CRUD
  { patterns: ['**/repositories.py', '**/repositories/*.py', '**/crud.py', '**/crud/*.py', '**/db.py'], role: 'repository', layer: 'infrastructure' },
  // Middleware
  { patterns: ['**/middleware.py', '**/middlewares/*.py'], role: 'middleware', layer: 'infrastructure' },
  // Forms / Serializers
  { patterns: ['**/forms.py', '**/serializers.py', '**/serializers/*.py'], role: 'dto', layer: 'presentation' },
  // Entrypoint / Settings / URLs
  { patterns: ['**/urls.py', '**/settings.py', '**/asgi.py', '**/wsgi.py', '**/main.py', '**/manage.py', '**/config.py'], role: 'bootstrap', layer: 'application' },
  // Admin / Celery / Tasks
  { patterns: ['**/admin.py', '**/tasks.py', '**/celery.py'], role: 'util', layer: 'application' },
];

export function classifyDjangoNode(
  node: GraphNode,
  _packageScopeDir: string,
): GraphNode {
  for (const rule of CLASSIFICATION_RULES) {
    const matched = micromatch.isMatch(node.id, rule.patterns, {
      dot: true,
    });
    if (matched) {
      node.frameworkRole = rule.role;
      node.layer = rule.layer;
      return node;
    }
  }

  node.frameworkRole = 'unclassified';
  node.layer = null;
  return node;
}

export function classifyDjangoNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  const scopeDir = path.dirname(packageScopePath);
  const scopeRelative = scopeDir.replace(/\\/g, '/');

  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifyDjangoNode(node, scopeRelative);
  });
}
