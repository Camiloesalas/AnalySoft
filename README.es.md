
<div align="center">

<p align="center">
  <img src="./assets/analysoft-banner-es.svg" alt="AnalySoft — Inteligencia de arquitectura de software 100% local" width="100%" />
</p>

[![CI](https://github.com/Camiloesalas/AnalySoft/actions/workflows/ci.yml/badge.svg)](https://github.com/Camiloesalas/AnalySoft/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366f1.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-10b981.svg)](https://nodejs.org/)
[![pnpm](https://img.shields.io/badge/pnpm-%3E%3D9.0.0-f59e0b.svg)](https://pnpm.io/)
[![Privacidad](https://img.shields.io/badge/Privacidad-100%25%20Local%20%2F%20Offline-06b6d4.svg)](#seguridad-y-privacidad-por-diseño)

**[🇺🇸 Read in English](README.md)** · **🇪🇸 Español**

[Módulos](#-cinco-módulos-una-sola-suite-local) · [Inicio Rápido](#-inicio-rápido) · [Cómo Funciona](#️-cómo-funciona-analysoft) · [Fórmula de Salud](#-fórmula-transparente-de-salud) · [Auditor Binario](#️-auditor-seguro-de-binarios-y-ejecutables) · [Roadmap](#️-roadmap)

</div>

---

## ✨ ¿Por qué AnalySoft?

La mayoría de herramientas de análisis obligan a elegir entre subir código privado a un SaaS pago en la nube o instalar 4 o 5 utilidades distintas solo para ver dependencias, generar diagramas UML, entender por qué un archivo es riesgoso o auditar un ejecutable compilado.

**AnalySoft reúne los cinco módulos en una sola herramienta local** que vive 100% en tu PC (`127.0.0.1`). Solo pega la ruta de cualquier repositorio local **o** de un ejecutable (`.exe`, `.dll`, `.asar`) y obtén al instante mapas visuales de arquitectura, feedback concreto para refactorizar, exportación a PlantUML/Mermaid y diagnósticos de seguridad.

---

## 🧩 Cinco Módulos, Una Sola Suite Local

### 1. 🏗️ Mapa de Arquitectura, Filtro por Procesos y Diagrama de Nodos Blueprint
- Descubre automáticamente los **procesos de negocio** del proyecto (ej. Registro, Login, Pagos, Postulación) en la barra superior **Procesos** y recorta el Mapa de Arquitectura, Diagrama de Nodos, Mapa Neuronal, UML y Recomendaciones para enfocarse únicamente en ese flujo.
- Detecta el patrón arquitectónico (**Layered**, **Hexagonal**, **Microservices**, **Hybrid**, más capas no-web como CLI/Core/Hooks/Rust) con confianza, roles de framework y **dependencias circulares** (Tarjan SCC).
- **Diagrama de Nodos limpio (sin telarañas):** tarjetas horizontales, trazado ortogonal (`taxi`), carriles por capas, modo automático **Líneas limpias**, resaltado direccional aguas arriba/abajo y aislamiento **Solo conectados**.

### 2. 🧠 Mapa Neuronal (Recorrido Guiado e Impacto Sináptico)
- Modela cada archivo como una **neurona** dimensionada por centralidad PageRank y conectada mediante **sinapsis ponderadas** (tipo de import, fuerza de acoplamiento y ciclos).
- **Modo Recorrido Guiado:** ordena las neuronas por columnas de flujo (barycenter ordering), flechas direccionales, vuelo suave de cámara y barra de ruta paso a paso para navegar de un archivo a otro sin perderse.
- Haz clic en cualquier archivo para disparar una **onda de propagación de impacto** (radio de impacto aguas arriba y aguas abajo) o alterna entre vistas **Recorrido**, **Orgánica** y **Por Capas**.

### 3. 🩺 Diagnóstico y Recomendaciones (*Feedback Real, No Alertas Genéricas*)
- Explica **por qué** el proyecto y cada archivo es **Sano (`>= 80`)**, **Riesgoso (`50–79`)** o **Crítico (`< 50`)** mostrando el desglose exacto de puntos restados.
- Prioriza un **plan de refactorización clicable** con la ganancia estimada de salud (`+X pts est.`).
- Al seleccionar cualquier archivo, explica **en qué afecta a cada archivo conectado** (ciclos bidireccionales, propagación de módulos críticos, hubs de alto acoplamiento e **inversiones de capa** como `domain → infrastructure`).

### 4. 📐 Generador UML y PlantUML 100% Offline
- Genera diagramas UML de **Componentes**, **Clases** y **Secuencia** a partir del proyecto escaneado — **sin servidores externos de PlantUML**.
- Control de alcance semántico para que proyectos grandes sigan siendo legibles:
  - **🌐 Macro:** arquitectura general por paquetes y capas
  - **📁 Paquete:** detalle interno de un módulo específico
  - **🎯 Foco:** archivo seleccionado + sus vecinos directos
- Visor SVG interactivo (hacer clic en una clase abre su diagnóstico de salud) + panel de código **PlantUML (`.puml`)** y **Mermaid (`.mmd`)** listo para copiar o descargar en `.puml`, `.mmd` y `.svg`.

### 5. 🛡️ Auditor Seguro de Binarios y Ejecutables (`.exe`, `.dll`, `.asar`)
- Analiza estáticamente cabeceras **Windows PE (32/64-bit)**, entropía de Shannon por sección, empaquetadores (`UPX`, `VMProtect`, `Themida`, etc.), firma digital Authenticode, tabla de importaciones **Win32 IAT**, rutas `.pdb` expuestas y secretos en texto plano.
- Convierte incluso **ejecutables nativos** (C / C++ / Delphi / Go / Rust) en un grafo navegable (`bin/`, `sections/`, `capabilities/`, `imports/`) para desbloquear el **Mapa de Arquitectura, Grafo, Mapa Neuronal, Diagnóstico y UML**.
- Inspección opcional de código recuperado para **Electron (`.asar`)** y **.NET** (vía `ilspycmd` local), con descarga bajo demanda en `.zip` que **pone en cuarentena automáticamente cualquier ejecutable o script embebido**.

---

## ⚙️ Cómo Funciona AnalySoft

```mermaid
flowchart LR
  Input["📁 Ruta de Proyecto Local<br/>o 🛡️ .exe / .dll / .asar"] --> API["⚡ API Local NestJS<br/>(127.0.0.1:3001)"]
  API --> Parser["🌳 Parsers AST Multi-Lenguaje<br/>e Inspector Estático Binario"]
  Parser --> Core["🧠 @analysoft/core<br/>Salud · Procesos · Tarjan · Neuronal · Advisor · UML"]
  Core --> Web["🖥️ Interfaz Visual Next.js<br/>(localhost:3000)"]
  Web --> Views["⚡ Procesos · 🏗️ Mapa · 🕸️ Diagrama Blueprint<br/>🧠 Neuronal · 🩺 Advisor · 📐 UML · 🛡️ Binario"]
```

---

## 🌍 Lenguajes, Frameworks y Binarios Soportados

| Categoría | Soporte |
|---|---|
| **Lenguajes** | TypeScript, JavaScript, JSX/TSX, C#, Python, Go, Java, Kotlin, PHP, Rust, Ruby, Swift |
| **Frameworks** | Next.js, NestJS, React Native, ASP.NET Core / .NET Desktop, Laravel, Django, Spring Boot, Ruby on Rails, Go (`gin`, `fiber`, `echo`, `net/http`), Rust, Swift |
| **Binarios** | Windows PE 32/64-bit (C, C++, Delphi, Go, Rust), `.NET` (CLR / AppHost vía `ilspycmd` local opcional), Electron (`.asar`) |

---

## 🚀 Inicio Rápido

### Requisitos

- **Node.js** `>= 20.0.0`
- **pnpm** `>= 9.0.0`
- *(Opcional, para decompilar IL de `.NET` en Auditoría Binaria)*:
  ```bash
  dotnet tool install -g ilspycmd
  ```

### Ejecutar Localmente

```bash
# 1. Clonar el repositorio
git clone https://github.com/Camiloesalas/AnalySoft.git
cd AnalySoft

# 2. Instalar dependencias del monorepo
pnpm install

# 3. Iniciar API (127.0.0.1:3001) + Interfaz Web (localhost:3000) en un solo comando
pnpm start
```

> En el primer arranque, `pnpm start` genera automáticamente el cliente de Prisma y compila los paquetes locales antes de levantar ambos servidores.

Abre **[http://localhost:3000](http://localhost:3000)** en tu navegador, pega la ruta de cualquier carpeta de proyecto o ejecutable (`.exe`, `.dll`, `.asar`) y explora.

> **Tip:** Presiona `Ctrl+C` en la terminal para detener limpiamente tanto la API como la interfaz web.

---

## 📊 Fórmula Transparente de Salud

Cada archivo parte en **`100`** y descuenta puntos únicamente por riesgos arquitectónicos medibles:

| Factor | Regla | Penalización |
|---|---|---|
| **Max CC por Función** | Sano `<= 15` (`0 pts`), Riesgo `16–25`, Crítico `> 25` *(UI y parsers `<= 20`; lenguajes sin AST usan densidad proporcional)* | Hasta `-40 pts` |
| **Dependencia Circular** | El archivo participa en un ciclo (`cycleLength >= 2`) | `-15` a `-35 pts` |
| **Alto Acoplamiento en Producción** | `productionDependents > 10` importadores únicos de producción (`testDependents` aparte) | Hasta `-20 pts` |
| **God Object** | `LOC` de producción `> 300` **y** `productionDependents > 10` *(excluye `#[cfg(test)]` inline en Rust)* | `-15 pts` |
| **Inestabilidad en Dominio** | `layer === 'domain'` **y** `productionDependents > 15` | `-20 pts` |

- 🟢 **80 – 100 (`Sano`):** Mantenible, cohesivo y con radio de impacto controlado.
- 🟡 **50 – 79 (`Riesgoso`):** Cerca del umbral de refactorización; vigila complejidad o acoplamiento.
- 🔴 **0 – 49 (`Crítico`):** Alto riesgo de regresiones; refactoriza antes de seguir agregando lógica.

---

## 🛡️ Auditor Seguro de Binarios y Ejecutables

AnalySoft prioriza tu seguridad al analizar ejecutables:

1. **Cero escritura automática en disco:** El análisis de `.exe`, `.dll` y `.asar` corre siempre en una carpeta temporal efímera que se elimina automáticamente en `finally`. No queda nada en tu equipo salvo que tú decidas descargarlo.
2. **Confirmación explícita de titularidad:** Exige confirmar autorización antes de analizar cualquier binario. No incluye funciones para evadir licencias ni mecanismos anticopia.
3. **Exportación `.zip` con cuarentena automática:** Al pulsar **📥 Descargar raíz del proyecto (`.zip`)**, AnalySoft pide confirmación de seguridad y excluye automáticamente extensiones ejecutables o scripts peligrosos (`.exe`, `.dll`, `.sys`, `.scr`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.hta`, `.msi`, `.node`, `.so`, `.jar`, `.sh`, `.reg`, `.lnk`, enlaces simbólicos), listándolos en `findings/quarantined-files.md`.

---

## 🔧 Configuración

### Archivo `.analyzerrc.json` por proyecto

Crea un `.analyzerrc.json` opcional en la raíz del proyecto que quieras analizar:

```json
{
  "extendDefaults": true,
  "ignore": ["generated/**", "legacy/**"],
  "layerOverrides": {
    "src/domain/**": "domain",
    "src/infrastructure/**": "infrastructure"
  }
}
```

### Variables de Entorno Locales (Opcional)

AnalySoft funciona **sin configuración adicional**. Si deseas personalizar puertos, límites de archivos o rutas permitidas:

- Copia [`apps/api/.env.example`](apps/api/.env.example) → `apps/api/.env`
- Copia [`apps/web/.env.example`](apps/web/.env.example) → `apps/web/.env.local`

---

## 📁 Estructura del Monorepo

```text
AnalySoft/
├── apps/
│   ├── api/                  # API REST local NestJS (127.0.0.1:3001)
│   └── web/                  # Interfaz visual Next.js 16 (localhost:3000)
├── packages/
│   ├── types/                # Contratos TypeScript compartidos (ProjectGraph, BinaryAuditReport)
│   ├── core/                 # Motor de salud, patrones, Mapa Neuronal, Advisor y UML
│   ├── binary-inspector/     # Lector PE/IAT, riesgo de clonación, adaptadores ASAR/.NET y ZIP seguro
│   ├── parser-*/             # Parsers AST multi-lenguaje (JS/TS, C#, Go, Python, Java/KT, PHP, Ruby, Rust, Swift)
│   ├── detector-*/           # Clasificadores de frameworks y capas arquitectónicas
│   └── cli/                  # Paquete CLI independiente
└── scripts/
    └── start-local.mjs       # Lanzador local en un solo comando
```

---

## 🔒 Seguridad y Privacidad por Diseño

- **Ejecución 100% Local:** La API enlaza a `127.0.0.1` por defecto y nunca envía código, rutas ni binarios a servidores externos.
- **Sin Servidores Remotos de Diagramas:** Los diagramas UML y PlantUML se renderizan offline en tu navegador con Dagre SVG.
- **Protección contra Path Traversal y Zip Slip:** Tanto el análisis de carpetas como la extracción/exportación de archivos bloquean rutas UNC, carpetas del sistema y escapes `..`.

---

## 🗺️ Roadmap

- [ ] **Análisis de Hotspots con `git log`** — Cruzar salud del código con frecuencia de cambios para detectar bombas de deuda técnica.
- [ ] **CI Architecture Gate (`analysoft check`)** — Códigos de salida para CI y comentarios automáticos en Pull Requests (`--min-health`, `--no-cycles`).
- [ ] **UML de Clases Profundo desde AST** — Extraer propiedades, firmas de métodos, `extends` e `implements` en TypeScript y C#.
- [ ] **App de Escritorio Nativa (Tauri)** — Instalador `.exe` de 1 clic sin ejecutar Node/pnpm manualmente.

---

## 🤝 Contribuir

¡Las contribuciones, reportes de bugs e ideas son bienvenidos!  
Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para ejecutar los tests y mantener el estándar de salud del proyecto (`0` ciclos circulares y `healthScore >= 80` en todos los archivos).

---

<div align="center">

Creado con ❤️ por **[Camilo E. Salas (@Camiloesalas)](https://github.com/Camiloesalas)**  
Publicado bajo la [Licencia MIT](LICENSE)

</div>

