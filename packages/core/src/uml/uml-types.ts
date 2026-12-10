export type UmlDiagramType = 'component' | 'class' | 'sequence';

export type UmlScopeMode = 'macro' | 'package' | 'focus';

export interface UmlOptions {
  diagramType: UmlDiagramType;
  scopeMode: UmlScopeMode;
  packageFilter?: string | null;
  focusNodeId?: string | null;
  maxNodes?: number;
}

export interface UmlEntity {
  id: string;
  alias: string;
  name: string;
  stereotype: string;
  group: string;
  healthScore: number;
  loc: number;
  members: string[];
  originalNodeId: string | null;
}

export interface UmlRelation {
  fromAlias: string;
  toAlias: string;
  fromId: string;
  toId: string;
  label: string;
  isCircular: boolean;
  isLayerInversion: boolean;
  weight: number;
}

export interface UmlSequenceStep {
  order: number;
  fromAlias: string;
  toAlias: string;
  label: string;
  isCircular: boolean;
}

export interface UmlModel {
  title: string;
  diagramType: UmlDiagramType;
  scopeMode: UmlScopeMode;
  entities: UmlEntity[];
  relations: UmlRelation[];
  sequenceSteps: UmlSequenceStep[];
  availableGroups: string[];
  totalProjectNodes: number;
}

