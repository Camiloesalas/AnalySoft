/**
 * tree-map-utils.ts
 * Pure utility functions extracted from tree-map-layout.tsx.
 */

export function roleEmoji(role: string | null): string {
  const r = role ?? 'unclassified';
  if (['entity', 'repository', 'database'].includes(r)) return '🗄️';
  if (['controller', 'api-route', 'gateway'].includes(r)) return '⚡';
  if (['service', 'application'].includes(r)) return '⚙️';
  if (['page', 'layout', 'component', 'boundary'].includes(r)) return '🎨';
  if (['guard', 'interceptor', 'middleware', 'strategy'].includes(r)) return '🛡️';
  if (['module', 'bootstrap'].includes(r)) return '📦';
  if (['hook'].includes(r)) return '🪝';
  if (['dto', 'pipe'].includes(r)) return '📋';
  return '📄';
}

export function healthColor(score: number): string {
  if (score >= 80) return '#10b981';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}
