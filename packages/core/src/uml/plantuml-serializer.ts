import type { UmlEntity, UmlModel, UmlRelation } from './uml-types';

function escapeQuoted(text: string): string {
  return text.replace(/"/g, "'").replace(/\r?\n/g, ' ');
}

function groupEntities(entities: UmlEntity[]): Map<string, UmlEntity[]> {
  const grouped = new Map<string, UmlEntity[]>();
  for (const entity of entities) {
    const list = grouped.get(entity.group) ?? [];
    list.push(entity);
    grouped.set(entity.group, list);
  }
  return grouped;
}

function formatRelationArrow(rel: UmlRelation): string {
  const lbl = rel.label ? ` : ${escapeQuoted(rel.label)}` : '';
  if (rel.isCircular) return `${rel.fromAlias} -[#ef4444,dashed]-> ${rel.toAlias}${lbl} [CIRCULAR]`;
  if (rel.isLayerInversion) return `${rel.fromAlias} -[#f59e0b,dashed]-> ${rel.toAlias}${lbl} [CAPA]`;
  return `${rel.fromAlias} --> ${rel.toAlias}${lbl}`;
}

function serializeSequencePlantUml(model: UmlModel): string {
  const lines = [
    '@startuml',
    `title ${escapeQuoted(model.title)}`,
    'skinparam shadowing false',
    'skinparam sequenceParticipantBackgroundColor #1e293b',
    'skinparam sequenceParticipantBorderColor #6366f1',
    'skinparam sequenceParticipantFontColor #f8fafc',
    '',
  ];
  for (const entity of model.entities) {
    lines.push(`participant "${escapeQuoted(entity.name)}\\n<<${entity.stereotype}>>" as ${entity.alias}`);
  }
  lines.push('');
  for (const step of model.sequenceSteps) {
    const arrow = step.isCircular ? '-[#ef4444]>' : '->';
    lines.push(`${step.fromAlias} ${arrow} ${step.toAlias} : ${step.order}. ${escapeQuoted(step.label)}`);
  }
  lines.push('@enduml');
  return lines.join('\n');
}

function serializeStructurePlantUml(model: UmlModel): string {
  const isClass = model.diagramType === 'class';
  const lines = [
    '@startuml',
    `title ${escapeQuoted(model.title)}`,
    'left to right direction',
    'skinparam shadowing false',
    'skinparam packageStyle rectangle',
    'skinparam classBackgroundColor #0f172a',
    'skinparam classBorderColor #6366f1',
    'skinparam classFontColor #f8fafc',
    '',
  ];

  for (const [group, items] of groupEntities(model.entities).entries()) {
    lines.push(`package "${escapeQuoted(group)}" {`);
    for (const item of items) {
      if (isClass) {
        lines.push(`  class "${escapeQuoted(item.name)}" as ${item.alias} <<${item.stereotype}>> {`);
        for (const member of item.members) {
          lines.push(`    + ${escapeQuoted(member)}`);
        }
        lines.push(`    --`);
        lines.push(`    Salud: ${item.healthScore}/100 | ${item.loc} LOC`);
        lines.push('  }');
      } else {
        lines.push(`  component "${escapeQuoted(item.name)}\\n(${item.healthScore}/100)" as ${item.alias} <<${item.stereotype}>>`);
      }
    }
    lines.push('}', '');
  }

  for (const rel of model.relations) {
    lines.push(formatRelationArrow(rel));
  }
  lines.push('@enduml');
  return lines.join('\n');
}

export function serializeToPlantUml(model: UmlModel): string {
  if (model.diagramType === 'sequence') {
    return serializeSequencePlantUml(model);
  }
  return serializeStructurePlantUml(model);
}

