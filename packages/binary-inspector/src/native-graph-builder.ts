import type {
  ArchitectureLayer,
  BinaryAuditReport,
  GraphEdge,
  GraphNode,
  NativeCapabilityCategory,
  ProjectGraph,
} from '@analysoft/types';
import { CAPABILITY_LABELS } from './native-capabilities';

const LAYER_BY_CATEGORY: Record<NativeCapabilityCategory, ArchitectureLayer> = {
  ui: 'presentation',
  network: 'infrastructure',
  filesystem: 'infrastructure',
  registry: 'infrastructure',
  crypto: 'domain',
  process: 'application',
  system: 'infrastructure',
};

const ROLE_BY_CATEGORY: Record<NativeCapabilityCategory, string> = {
  ui: 'component',
  network: 'gateway',
  filesystem: 'repository',
  registry: 'repository',
  crypto: 'guard',
  process: 'service',
  system: 'module',
};

function makeSyntheticNode(
  id: string,
  frameworkRole: string,
  layer: ArchitectureLayer,
  loc: number,
  healthScore: number,
  exports: string[],
  fanIn: number,
  fanOut: number,
): GraphNode {
  return {
    id,
    language: 'rs',
    frameworkRole,
    loc: Math.max(10, loc),
    exports: exports.slice(0, 25),
    metrics: { fanIn, fanOut, cyclomaticComplexity: 2, cycleLength: 1 },
    healthScore,
    layer,
    packageScope: 'binary',
  };
}

/**
 * Builds an interactive ProjectGraph from PE sections, capabilities, and Win32 DLL imports
 * so native binaries (C/C++/Delphi/Go/Rust) also render in Neural Map, Architecture Map, and Graph Viewer.
 */
export function buildNativeBinaryGraph(report: BinaryAuditReport): ProjectGraph {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const imports = report.imports ?? [];
  const rootId = `bin/${report.fileName}`;

  const categories = [...new Set(imports.map((imp) => imp.category))];
  const rootHealth = Math.max(30, 100 - report.clonabilityRiskScore);

  nodes.push(
    makeSyntheticNode(
      rootId,
      'bootstrap',
      'application',
      Math.round(report.fileSizeBytes / 1024),
      rootHealth,
      [report.technologyLabel],
      0,
      categories.length + report.sections.length,
    ),
  );

  for (const sec of report.sections) {
    const secId = `sections/${sec.name}`;
    const secHealth = sec.isHighEntropy ? 58 : 88;
    nodes.push(
      makeSyntheticNode(
        secId,
        sec.isExecutable ? 'service' : 'entity',
        'domain',
        Math.round(sec.rawSize / 512),
        secHealth,
        [`entropy:${sec.entropy.toFixed(2)}`],
        1,
        0,
      ),
    );
    edges.push({
      source: rootId,
      target: secId,
      type: 'import',
      importedSymbols: [`entropy:${sec.entropy.toFixed(2)}`],
      isCircular: false,
    });
  }

  for (const cat of categories) {
    const catId = `capabilities/${cat}`;
    const catImports = imports.filter((i) => i.category === cat);
    nodes.push(
      makeSyntheticNode(
        catId,
        ROLE_BY_CATEGORY[cat],
        'domain',
        catImports.reduce((sum, i) => sum + Math.max(10, i.functions.length * 4), 0),
        85,
        [CAPABILITY_LABELS[cat]],
        1,
        catImports.length,
      ),
    );
    edges.push({
      source: rootId,
      target: catId,
      type: 'import',
      importedSymbols: [CAPABILITY_LABELS[cat]],
      isCircular: false,
    });

    for (const imp of catImports) {
      const dllId = `imports/${imp.dll}`;
      nodes.push(
        makeSyntheticNode(
          dllId,
          ROLE_BY_CATEGORY[imp.category],
          LAYER_BY_CATEGORY[imp.category],
          Math.max(15, imp.functions.length * 5),
          86,
          imp.functions,
          1,
          0,
        ),
      );
      edges.push({
        source: catId,
        target: dllId,
        type: 'import',
        importedSymbols: imp.functions.slice(0, 15),
        isCircular: false,
      });
    }
  }

  return {
    schemaVersion: '1.0.0',
    meta: {
      projectName: report.fileName,
      generatedAt: report.analyzedAt,
      detectedFrameworks: [report.technology, ...categories],
      detectedArchitecture: 'layered',
      architectureConfidence: nodes.length > 1 ? 75 : 0,
      overallHealthScore: rootHealth,
      parseErrors: [],
    },
    nodes,
    edges,
    binaryAudit: report,
  };
}

