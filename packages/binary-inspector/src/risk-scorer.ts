import type {
  BinaryRecommendation,
  BinaryRiskLevel,
  BinarySecretFinding,
  BinaryTechnology,
  PeSectionInfo,
} from '@analysoft/types';
import { buildBinaryRecommendations } from './risk-recommendations';

export interface RiskScoringInput {
  technology: BinaryTechnology;
  packerDetected: string | null;
  isSigned: boolean;
  pdbPath: string | null;
  sections: PeSectionInfo[];
  findings: BinarySecretFinding[];
  readabilityScore: number | null;
}

export interface RiskScoringOutput {
  clonabilityRiskScore: number;
  riskLevel: BinaryRiskLevel;
  recommendations: BinaryRecommendation[];
}

const BASE_RISK_BY_TECH: Record<BinaryTechnology, number> = {
  electron: 82,
  dotnet: 74,
  java: 72,
  'python-pyinstaller': 62,
  go: 32,
  rust: 26,
  native: 22,
  unknown: 30,
};

function resolveRiskLevel(score: number): BinaryRiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 55) return 'high';
  if (score >= 35) return 'medium';
  return 'low';
}

export function computeClonabilityRisk(input: RiskScoringInput): RiskScoringOutput {
  let score = BASE_RISK_BY_TECH[input.technology];

  const hasHighEntropyExec = input.sections.some((s) => s.isExecutable && s.isHighEntropy);
  if (input.packerDetected || hasHighEntropyExec) score -= 18;
  if (input.pdbPath) score += 8;
  if (!input.isSigned) score += 5;

  const criticalCount = input.findings.filter((f) => f.severity === 'critical').length;
  const highCount = input.findings.filter((f) => f.severity === 'high').length;
  score += Math.min(20, criticalCount * 10 + highCount * 6);

  if (input.readabilityScore !== null) {
    score += Math.round((input.readabilityScore - 50) * 0.25);
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const recommendations = buildBinaryRecommendations({
    technology: input.technology,
    hasSevereSecrets: criticalCount + highCount > 0,
    hasPdbPath: Boolean(input.pdbPath),
    isSigned: input.isSigned,
  });

  return {
    clonabilityRiskScore: clamped,
    riskLevel: resolveRiskLevel(clamped),
    recommendations,
  };
}
