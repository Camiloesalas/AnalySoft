import * as path from 'path';
import * as fs from 'fs';
import { detectRailsProject, classifyRailsNodes } from '@analysoft/detector-rails';
import { detectSwiftProject, classifySwiftNodes } from '@analysoft/detector-swift';
import { detectRustProject, classifyRustNodes } from '@analysoft/detector-rust';
import type { FrameworkStrategy } from '../framework-types';

export const railsStrategy: FrameworkStrategy = {
  name: 'rails',
  check: (pkgPath, nodes, detected) => {
    const scopeDir = path.dirname(pkgPath);
    const rbManifests = ['Gemfile', 'Rakefile'].map((f) => path.join(scopeDir, f).replace(/\\/g, '/'));
    for (const rbFile of rbManifests) {
      if (fs.existsSync(rbFile)) {
        const rbResult = detectRailsProject(rbFile);
        if (rbResult.isRails) {
          detected.push('rails');
          classifyRailsNodes(nodes, rbFile);
          break;
        }
      }
    }
  },
};

export const swiftStrategy: FrameworkStrategy = {
  name: 'swift',
  check: (pkgPath, nodes, detected) => {
    const scopeDir = path.dirname(pkgPath);
    const swiftManifests = ['Package.swift', 'Podfile'].map((f) => path.join(scopeDir, f).replace(/\\/g, '/'));
    for (const swiftFile of swiftManifests) {
      if (fs.existsSync(swiftFile)) {
        const swiftResult = detectSwiftProject(swiftFile);
        if (swiftResult.isSwiftUI || swiftResult.isUIKit) {
          detected.push(swiftResult.isSwiftUI ? 'swiftui' : 'uikit');
          classifySwiftNodes(nodes, swiftFile);
          break;
        }
      }
    }
  },
};

export const rustStrategy: FrameworkStrategy = {
  name: 'rust',
  check: (pkgPath, nodes, detected) => {
    const scopeDir = path.dirname(pkgPath);
    const cargoTomlFile = path.join(scopeDir, 'Cargo.toml').replace(/\\/g, '/');
    if (fs.existsSync(cargoTomlFile)) {
      const rsResult = detectRustProject(cargoTomlFile);
      if (rsResult.isActix) detected.push('actix-web');
      if (rsResult.isAxum) detected.push('axum');
      if (rsResult.isRocket) detected.push('rocket');
      if (rsResult.isWarp) detected.push('warp');
      if (!rsResult.isActix && !rsResult.isAxum && !rsResult.isRocket && !rsResult.isWarp) {
        detected.push('rust-std');
      }
      classifyRustNodes(nodes, cargoTomlFile);
    }
  },
};
