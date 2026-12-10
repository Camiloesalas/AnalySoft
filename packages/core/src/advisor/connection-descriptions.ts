import type { GraphNode } from '@analysoft/types';
import { isLayerInversion } from './blast-radius';

export interface ImpactDescription {
  riskLevel: 'high' | 'medium' | 'low';
  reason: string;
}

function shortName(id: string): string {
  const parts = id.split('/');
  return parts[parts.length - 1] || id;
}

export function describeOutgoingImpact(
  node: GraphNode,
  target: GraphNode,
  isCircular: boolean,
): ImpactDescription {
  const name = shortName(target.id);
  if (isCircular) {
    return {
      riskLevel: 'high',
      reason: `Ciclo circular con ${name}: ambos quedan acoplados y fallan al refactorizarse o testearse por separado.`,
    };
  }
  if (isLayerInversion(node.layer, target.layer)) {
    return {
      riskLevel: 'high',
      reason: `Inversión de capa (${node.layer} → ${target.layer}): acopla reglas internas a ${name}.`,
    };
  }
  if (target.healthScore < 50) {
    return {
      riskLevel: 'high',
      reason: `Depende de un módulo crítico (${target.healthScore}/100): la inestabilidad de ${name} puede romper este archivo.`,
    };
  }
  if (target.healthScore < 80) {
    return {
      riskLevel: 'medium',
      reason: `Depende de un módulo riesgoso (${target.healthScore}/100): conviene aislar ${name} tras una interfaz estable.`,
    };
  }
  return {
    riskLevel: 'low',
    reason: `Dependencia saludable (${target.healthScore}/100) con bajo riesgo de ruptura.`,
  };
}

export function describeIncomingImpact(
  node: GraphNode,
  consumer: GraphNode,
  isCircular: boolean,
): ImpactDescription {
  const name = shortName(consumer.id);
  if (isCircular) {
    return {
      riskLevel: 'high',
      reason: `Ciclo bidireccional con ${name}: cambios aquí pueden generar bucles de inicialización o imports rotos.`,
    };
  }
  if (node.healthScore < 50) {
    return {
      riskLevel: 'high',
      reason: `Al estar crítico (${node.healthScore}/100), cualquier cambio o bug aquí propaga alto riesgo de regresión a ${name}.`,
    };
  }
  if (node.healthScore < 80) {
    return {
      riskLevel: 'medium',
      reason: `Este archivo es riesgoso (${node.healthScore}/100); refactorizar sus exports obligará a revisar ${name}.`,
    };
  }
  if (node.metrics.fanIn >= 6) {
    return {
      riskLevel: 'medium',
      reason: `Módulo central (${node.metrics.fanIn} dependientes): un breaking change aquí rompe ${name} y otros ${node.metrics.fanIn - 1} archivos.`,
    };
  }
  return {
    riskLevel: 'low',
    reason: `${name} consume este módulo sano (${node.healthScore}/100); impacto controlado si mantienes sus firmas.`,
  };
}

