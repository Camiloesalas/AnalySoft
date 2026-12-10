'use client';

import { useState, useCallback } from 'react';
import type { GraphNode } from '@analysoft/types';
import { healthTier } from '@/components/graph-layout';

export type FilterTier = 'all' | 'green' | 'yellow' | 'red';

interface UseNodeFilterReturn {
  filterTier: FilterTier;
  filterRole: string;
  setFilterTier: (t: FilterTier) => void;
  setFilterRole: (r: string) => void;
  applyFilter: (nodes: GraphNode[]) => GraphNode[];
}

export function useNodeFilter(): UseNodeFilterReturn {
  const [filterTier, setFilterTier] = useState<FilterTier>('all');
  const [filterRole, setFilterRole] = useState('all');

  const applyFilter = useCallback(
    (nodes: GraphNode[]): GraphNode[] =>
      nodes.filter((n) => {
        if (filterTier !== 'all' && healthTier(n.healthScore) !== filterTier) return false;
        if (filterRole !== 'all' && (n.frameworkRole ?? 'unclassified') !== filterRole) return false;
        return true;
      }),
    [filterTier, filterRole],
  );

  return { filterTier, filterRole, setFilterTier, setFilterRole, applyFilter };
}
