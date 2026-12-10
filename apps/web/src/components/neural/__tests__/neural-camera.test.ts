import type { NeuronNode, NeuronPosition } from '@analysoft/core';
import { describe, expect, it } from 'vitest';
import {
  fitBoundsCamera,
  hitTestNeuron,
  screenToWorld,
  worldToScreen,
  zoomAtPoint,
} from '../neural-camera';

function makeNeuron(id: string, radius = 16): NeuronNode {
  return {
    node: {
      id,
      language: 'ts',
      frameworkRole: 'service',
      loc: 100,
      exports: [],
      healthScore: 85,
      layer: 'application',
      packageScope: 'apps/api',
      metrics: { fanIn: 1, fanOut: 1, cyclomaticComplexity: 2, cycleLength: 1 },
    },
    activation: 0.5,
    rawCentrality: 0.1,
    synapticInWeight: 1,
    synapticOutWeight: 1,
    radius,
    layerKey: 'application',
    tier: 'green',
  };
}

describe('neural-camera', () => {
  it('converts screenToWorld and worldToScreen as inverses', () => {
    const cam = { x: 240, y: 180, zoom: 1.5 };
    const world = screenToWorld(390, 330, cam);
    expect(world.x).toBeCloseTo(100, 6);
    expect(world.y).toBeCloseTo(100, 6);

    const screen = worldToScreen(world.x, world.y, cam);
    expect(screen.x).toBeCloseTo(390, 6);
    expect(screen.y).toBeCloseTo(330, 6);
  });

  it('zoomAtPoint keeps the world anchor fixed under the cursor and clamps zoom', () => {
    const cam = { x: 100, y: 100, zoom: 1 };
    const anchorBefore = screenToWorld(250, 200, cam);
    const zoomed = zoomAtPoint(cam, 2, 250, 200);
    const anchorAfter = screenToWorld(250, 200, zoomed);

    expect(zoomed.zoom).toBe(2);
    expect(anchorAfter.x).toBeCloseTo(anchorBefore.x, 6);
    expect(anchorAfter.y).toBeCloseTo(anchorBefore.y, 6);

    const clampedMax = zoomAtPoint(zoomed, 100, 0, 0, 0.2, 3.0);
    expect(clampedMax.zoom).toBe(3.0);

    const unchanged = zoomAtPoint(clampedMax, 2, 0, 0, 0.2, 3.0);
    expect(unchanged).toBe(clampedMax);
  });

  it('fitBoundsCamera centers bounds inside viewport', () => {
    const cam = fitBoundsCamera({ minX: -200, maxX: 200, minY: -100, maxY: 100 }, 1000, 600, 100);
    const center = worldToScreen(0, 0, cam);
    expect(center.x).toBeCloseTo(500, 6);
    expect(center.y).toBeCloseTo(300, 6);
    expect(cam.zoom).toBeLessThanOrEqual(1.35);

    expect(fitBoundsCamera({ minX: 0, maxX: 0, minY: 0, maxY: 0 }, 0, 0)).toEqual({
      x: 0,
      y: 0,
      zoom: 1,
    });
  });

  it('hitTestNeuron returns topmost matching neuron within radius + tolerance', () => {
    const n1 = makeNeuron('a.ts', 15);
    const n2 = makeNeuron('b.ts', 15);
    const positions = new Map<string, NeuronPosition>([
      ['a.ts', { nodeId: 'a.ts', x: 0, y: 0, layerKey: 'application', columnIndex: 0 }],
      ['b.ts', { nodeId: 'b.ts', x: 10, y: 0, layerKey: 'application', columnIndex: 0 }],
    ]);

    expect(hitTestNeuron(5, 0, [n1, n2], positions)?.node.id).toBe('b.ts');
    expect(hitTestNeuron(100, 100, [n1, n2], positions)).toBeNull();
  });
});

