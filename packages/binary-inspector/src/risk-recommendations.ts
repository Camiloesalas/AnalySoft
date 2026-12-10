import type { BinaryRecommendation, BinaryTechnology } from '@analysoft/types';

export interface RecommendationFlags {
  technology: BinaryTechnology;
  hasSevereSecrets: boolean;
  hasPdbPath: boolean;
  isSigned: boolean;
}

export function buildBinaryRecommendations(flags: RecommendationFlags): BinaryRecommendation[] {
  const recs: BinaryRecommendation[] = [];

  if (flags.technology === 'electron') {
    recs.push({
      id: 'electron-protect',
      priority: 'high',
      title: 'Proteger código empaquetado en app.asar',
      detail:
        'Compila el backend crítico a addons nativos (N-API/Rust), elimina source maps en producción y mueve la lógica de negocio sensible a un servidor.',
    });
  }

  if (flags.technology === 'dotnet') {
    recs.push({
      id: 'dotnet-aot-obfuscate',
      priority: 'high',
      title: 'Compilar con Native AOT o aplicar ofuscación de IL',
      detail:
        'Los ensamblados .NET estándar se descompilan casi 1:1. Usa PublishAot=true (.NET 8+) o un ofuscador de símbolos y flujo de control.',
    });
  }

  if (flags.hasSevereSecrets) {
    recs.push({
      id: 'rotate-secrets',
      priority: 'high',
      title: 'Rotar y retirar secretos embebidos en el binario',
      detail:
        'Se detectaron credenciales o claves en texto plano. Rótalas de inmediato y obtén tokens dinámicamente desde un backend autenticado.',
    });
  }

  if (flags.hasPdbPath) {
    recs.push({
      id: 'strip-pdb',
      priority: 'medium',
      title: 'Eliminar rutas .pdb en compilaciones Release',
      detail:
        'Desactiva DebugType completo o habilita Deterministic/PathMap en el build para no filtrar rutas de tu equipo.',
    });
  }

  if (!flags.isSigned) {
    recs.push({
      id: 'sign-binary',
      priority: 'low',
      title: 'Firmar digitalmente el ejecutable (Authenticode)',
      detail:
        'Firmar el binario dificulta la redistribución alterada y mejora la confianza frente a Windows SmartScreen.',
    });
  }

  return recs;
}

