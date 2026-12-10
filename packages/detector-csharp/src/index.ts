import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface CSharpFrameworkDetectionResult {
  isAspNetCore: boolean;
  packageScope: string | null;
}

/**
 * Checks if a project/directory is a C# or ASP.NET Core project (.csproj, .sln, Program.cs).
 */
export function detectCSharpProject(csprojOrSlnPath: string): CSharpFrameworkDetectionResult {
  const dir = path.dirname(csprojOrSlnPath);

  let content = '';
  try {
    content = fs.readFileSync(csprojOrSlnPath, 'utf-8').toLowerCase();
  } catch {
    // Project file unreadable; fall back to directory heuristics
  }

  const isAspNetCore =
    content.includes('microsoft.aspnetcore') ||
    content.includes('sdk="microsoft.net.sdk.web"') ||
    fs.existsSync(path.join(dir, 'Program.cs')) ||
    fs.existsSync(path.join(dir, 'Startup.cs')) ||
    fs.existsSync(path.join(dir, 'appsettings.json'));

  return {
    isAspNetCore,
    packageScope: csprojOrSlnPath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Controllers / Endpoints / Desktop Views & Forms
  { patterns: ['**/Controllers/*.cs', '**/*Controller.cs', '**/Endpoints/*.cs', '**/*Endpoint.cs', '**/*Form.cs', '**/*Window.cs', '**/*Window.xaml.cs', '**/Views/*.cs', '**/Controls/*.cs'], role: 'controller', layer: 'presentation' },
  // ViewModels
  { patterns: ['**/ViewModels/*.cs', '**/*ViewModel.cs'], role: 'service', layer: 'application' },
  // Entities / Models / Domain
  { patterns: ['**/Entities/*.cs', '**/*Entity.cs', '**/Models/*.cs', '**/Domain/*.cs'], role: 'entity', layer: 'domain' },
  // Services / Use Cases
  { patterns: ['**/Services/*.cs', '**/*Service.cs', '**/UseCases/*.cs'], role: 'service', layer: 'application' },
  // Repositories / Data / DbContext
  { patterns: ['**/Repositories/*.cs', '**/*Repository.cs', '**/Data/*.cs', '**/*DbContext.cs', '**/Persistence/*.cs'], role: 'repository', layer: 'infrastructure' },
  // Middleware
  { patterns: ['**/Middleware/*.cs', '**/*Middleware.cs', '**/Middlewares/*.cs'], role: 'middleware', layer: 'infrastructure' },
  // DTOs
  { patterns: ['**/DTOs/*.cs', '**/*Dto.cs', '**/Dtos/*.cs'], role: 'dto', layer: 'presentation' },
  // Entrypoint / Program / Startup
  { patterns: ['**/Program.cs', '**/Startup.cs'], role: 'bootstrap', layer: 'application' },
];

/**
 * Classifies a single C# node based on ASP.NET Core conventions.
 */
export function classifyCSharpNode(node: GraphNode): GraphNode {
  for (const rule of CLASSIFICATION_RULES) {
    if (micromatch.isMatch(node.id, rule.patterns, { dot: true, nocase: true })) {
      node.frameworkRole = rule.role;
      node.layer = rule.layer;
      return node;
    }
  }

  node.frameworkRole = 'unclassified';
  node.layer = null;
  return node;
}

/**
 * Classifies all C# nodes belonging to a packageScope.
 */
export function classifyCSharpNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifyCSharpNode(node);
  });
}
