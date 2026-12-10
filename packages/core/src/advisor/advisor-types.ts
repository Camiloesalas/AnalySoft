export type HealthVerdict = 'healthy' | 'risky' | 'critical';

export type PenaltyFactor =
  | 'complexity'
  | 'cycle'
  | 'fanIn'
  | 'godObject'
  | 'domainInstability';

export interface PenaltyBreakdown {
  factor: PenaltyFactor;
  label: string;
  pointsLost: number;
  explanation: string;
  suggestion: string;
}

export interface ConnectionImpact {
  nodeId: string;
  direction: 'impacts' | 'dependsOn';
  isCircular: boolean;
  neighborHealth: number;
  riskLevel: 'high' | 'medium' | 'low';
  reason: string;
}

export interface NodeDiagnosis {
  nodeId: string;
  healthScore: number;
  verdict: HealthVerdict;
  verdictLabel: 'Sano' | 'Riesgoso' | 'Crítico';
  summary: string;
  penalties: PenaltyBreakdown[];
  recommendations: string[];
  impactsOnOthers: ConnectionImpact[];
  dependsOnRisks: ConnectionImpact[];
  blastRadiusCount: number;
}

export interface ProjectRecommendation {
  id: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  why: string;
  action: string;
  estimatedHealthGain: number;
  targetNodeIds: string[];
}

export interface TopOffender {
  nodeId: string;
  healthScore: number;
  loc: number;
  topReason: string;
}

export interface ProjectDiagnosis {
  overallScore: number;
  verdict: HealthVerdict;
  verdictLabel: 'Sano' | 'Riesgoso' | 'Crítico';
  summary: string;
  topOffenders: TopOffender[];
  recommendations: ProjectRecommendation[];
}

