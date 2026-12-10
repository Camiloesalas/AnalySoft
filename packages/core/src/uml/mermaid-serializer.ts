import type { UmlEntity, UmlModel } from './uml-types';

function cleanLabel(text: string): string {
  return text.replace(/["`<>|]/g, '').replace(/\r?\n/g, ' ').trim();
}

function serializeClassMermaid(model: UmlModel): string {
  const lines = ['classDiagram'];
  for (const entity of model.entities) {
    lines.push(`  class ${entity.alias}["${cleanLabel(entity.name)}"] {`);
    lines.push(`    <<${cleanLabel(entity.stereotype)}>>`);
    for (const member of entity.members) {
      lines.push(`    +${cleanLabel(member)}`);
    }
    lines.push('  }');
  }
  for (const rel of model.relations) {
    const arrow = rel.isCircular || rel.isLayerInversion ? '..>' : '-->';
    const label = rel.label ? ` : ${cleanLabel(rel.label)}` : '';
    lines.push(`  ${rel.fromAlias} ${arrow} ${rel.toAlias}${label}`);
  }
  return lines.join('\n');
}

function serializeComponentMermaid(model: UmlModel): string {
  const lines = ['flowchart LR'];
  const byGroup = new Map<string, UmlEntity[]>();
  for (const entity of model.entities) {
    const list = byGroup.get(entity.group) ?? [];
    list.push(entity);
    byGroup.set(entity.group, list);
  }

  let sgIdx = 0;
  for (const [group, items] of byGroup.entries()) {
    lines.push(`  subgraph G${sgIdx++}["${cleanLabel(group)}"]`);
    for (const item of items) {
      lines.push(`    ${item.alias}["${cleanLabel(item.name)} (${item.healthScore}/100)"]`);
    }
    lines.push('  end');
  }
  for (const rel of model.relations) {
    const arrow = rel.isCircular ? '-.->' : '-->';
    const label = rel.label ? `|${cleanLabel(rel.label)}|` : '';
    lines.push(`  ${rel.fromAlias} ${arrow}${label} ${rel.toAlias}`);
  }
  return lines.join('\n');
}

function serializeSequenceMermaid(model: UmlModel): string {
  const lines = ['sequenceDiagram'];
  for (const entity of model.entities) {
    lines.push(`  participant ${entity.alias} as ${cleanLabel(entity.name)}`);
  }
  for (const step of model.sequenceSteps) {
    const arrow = step.isCircular ? '--x' : '->>';
    lines.push(`  ${step.fromAlias}${arrow}${step.toAlias}: ${step.order}. ${cleanLabel(step.label)}`);
  }
  return lines.join('\n');
}

export function serializeToMermaid(model: UmlModel): string {
  if (model.diagramType === 'class') return serializeClassMermaid(model);
  if (model.diagramType === 'sequence') return serializeSequenceMermaid(model);
  return serializeComponentMermaid(model);
}

