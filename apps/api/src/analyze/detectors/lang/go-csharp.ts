import * as path from 'path';
import * as fs from 'fs';
import { detectGoProject, classifyGoNodes } from '@analysoft/detector-go';
import { detectCSharpProject, classifyCSharpNodes } from '@analysoft/detector-csharp';
import type { FrameworkStrategy } from '../framework-types';

export const goStrategy: FrameworkStrategy = {
  name: 'go',
  check: (pkgPath, nodes, detected) => {
    const scopeDir = path.dirname(pkgPath);
    const goModFile = path.join(scopeDir, 'go.mod').replace(/\\/g, '/');
    if (fs.existsSync(goModFile)) {
      const goResult = detectGoProject(goModFile);
      if (goResult.isGin) detected.push('gin');
      if (goResult.isFiber) detected.push('fiber');
      if (goResult.isEcho) detected.push('echo');
      if (goResult.isStdHttp) detected.push('go-http');
      classifyGoNodes(nodes, goModFile);
    }
  },
};

export const csharpStrategy: FrameworkStrategy = {
  name: 'csharp',
  check: (pkgPath, nodes, detected) => {
    const normalizedPkg = pkgPath.replace(/\\/g, '/');
    const lowerPkg = normalizedPkg.toLowerCase();
    if (lowerPkg.endsWith('.csproj') || lowerPkg.endsWith('.sln')) {
      detected.push('dotnet');
      classifyCSharpNodes(nodes, normalizedPkg);
      return;
    }

    const scopeDir = path.dirname(pkgPath);
    const csManifests = ['Program.cs', 'Startup.cs'].map((f) => path.join(scopeDir, f).replace(/\\/g, '/'));
    for (const csFile of csManifests) {
      if (fs.existsSync(csFile)) {
        const csResult = detectCSharpProject(csFile);
        if (csResult.isAspNetCore) {
          detected.push('aspnetcore');
          classifyCSharpNodes(nodes, normalizedPkg);
          break;
        }
      }
    }
  },
};
