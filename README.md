<div align="center">

<p align="center">
  <img src="./assets/analysoft-banner.svg" alt="AnalySoft — Local-first software architecture intelligence" width="100%" />
</p>

[![CI](https://github.com/Camiloesalas/AnalySoft/actions/workflows/ci.yml/badge.svg)](https://github.com/Camiloesalas/AnalySoft/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366f1.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-10b981.svg)](https://nodejs.org/)
[![pnpm](https://img.shields.io/badge/pnpm-%3E%3D9.0.0-f59e0b.svg)](https://pnpm.io/)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Local%20%2F%20Offline-06b6d4.svg)](#security--privacy-by-design)

**🇺🇸 English** · **[🇪🇸 Leer en Español](README.es.md)**

[Features](#-five-modules-one-local-workbench) · [Quick Start](#-quick-start) · [How It Works](#-how-analysoft-works) · [Health Formula](#-transparent-health-scoring) · [Binary Auditor](#-safe-binary--executable-auditor) · [Roadmap](#-roadmap)

</div>

---

## ✨ Why AnalySoft?

Most developer analysis tools force an uncomfortable trade-off: either upload private repositories to a paid cloud SaaS, or stitch together 4–5 separate utilities just to see your dependencies, generate UML diagrams, understand why a module is risky, or inspect a compiled desktop binary.

**AnalySoft brings all five into a single local-first workbench** that stays entirely on your machine (`127.0.0.1`). Point it at any local repository **or** any Windows/Electron executable (`.exe`, `.dll`, `.asar`) and get instant visual architecture maps, concrete refactoring guidance, PlantUML/Mermaid exports, and security diagnostics.

---

## 🧩 Five Modules, One Local Workbench

### 1. 🏗️ Architecture Map, Process Slicing & Blueprint Dependency Graph
- Automatically discovers **business processes** (e.g., Auth/Login, Registration, Payments, Orders) in the top **Processes** navbar and slices the Architecture Map, Node Diagram, Neural Map, UML, and Health Advisor to show only that flow.
- Detects architectural patterns (**Layered**, **Hexagonal**, **Microservices**, **Hybrid**, plus CLI/Library/Rust non-web layers) with confidence scores, framework roles, and **circular dependencies** (Tarjan SCC).
- Clean **Blueprint Node Diagram**: horizontal file cards, orthogonal (`taxi`) edge routing, layered swimlanes, auto **Clean Edges** mode (no hairballs), upstream/downstream highlighting, and **Connected Only** isolation.

### 2. 🧠 Neural Network Map (Guided Synaptic Journey)
- Models every source file as a **neuron** sized by PageRank centrality and connected by **weighted synapses** (import type, coupling strength, circularity).
- **Guided Journey mode** arranges neurons in flow columns with barycenter ordering, directional arrows, smooth camera fly-to, and a step-by-step breadcrumb bar so you can travel across dependencies without getting lost.
- Click any file to fire a live **impact propagation wave** (upstream & downstream blast radius) or switch between **Journey**, **Organic**, and **Layered** layouts.

### 3. 🩺 Developer Health Advisor (*Concrete Refactoring Advice*)
- Explains **why** your project and every individual file is **Healthy (`>= 80`)**, **Risky (`50–79`)**, or **Critical (`< 50`)** with exact point-by-point deductions.
- Prioritizes a **clickable refactoring roadmap** with estimated health-score gains (`+X pts est.`).
- For any selected file, explains **how it affects each connected file** (bidirectional cycles, critical-module propagation, high fan-in hubs, and **layer inversions** such as `domain → infrastructure`).

### 4. 📐 Offline UML & PlantUML Generator
- Generates **Component**, **Class**, and **Sequence** UML diagrams directly from your analyzed graph — **100% offline** (no external PlantUML servers).
- Smart semantic scoping so large repositories stay readable:
  - **🌐 Macro:** package/layer architecture overview
  - **📁 Package:** drill down into any module or folder
  - **🎯 Focus:** selected file + its direct neighborhood
- Interactive SVG viewer (click any UML class to open its health diagnosis) + side-by-side **PlantUML (`.puml`)** & **Mermaid (`.mmd`)** code pane with one-click copy and `.puml` / `.mmd` / `.svg` downloads.

### 5. 🛡️ Safe Binary & Executable Auditor (`.exe`, `.dll`, `.asar`)
- Statically inspects **Windows PE (32/64-bit)** headers, section Shannon entropy, packers (`UPX`, `VMProtect`, `Themida`, etc.), Authenticode signature presence, **Win32 Import Address Table (IAT)** APIs, and exposed `.pdb` paths / hardcoded secrets.
- Maps **native executables** (C / C++ / Delphi / Go / Rust) into a navigable architecture graph (`bin/`, `sections/`, `capabilities/`, `imports/`) so they unlock the **Architecture Map, Node Graph, Neural Map, Advisor, and UML** views too.
- Optional source-level inspection for **Electron (`.asar`)** and **.NET** (via local `ilspycmd`), with an explicit **on-demand `.zip` export** that **automatically quarantines dangerous executable/script payloads**.

---

## ⚙️ How AnalySoft Works

```mermaid
flowchart LR
  Input["📁 Local Project Path<br/>or 🛡️ .exe / .dll / .asar"] --> API["⚡ Local NestJS API<br/>(127.0.0.1:3001)"]
  API --> Parser["🌳 Multi-Language AST Parsers<br/>& Static Binary Inspector"]
  Parser --> Core["🧠 @analysoft/core<br/>Health · Processes · Tarjan · Neural · Advisor · UML"]
  Core --> Web["🖥️ Next.js Visual Workbench<br/>(localhost:3000)"]
  Web --> Views["⚡ Processes · 🏗️ Map · 🕸️ Blueprint Graph<br/>🧠 Neural Journey · 🩺 Advisor · 📐 UML · 🛡️ Binary"]
```

---

## 🌍 Supported Languages, Frameworks & Binaries

| Category | Supported |
|---|---|
| **Languages** | TypeScript, JavaScript, JSX/TSX, C#, Python, Go, Java, Kotlin, PHP, Rust, Ruby, Swift |
| **Frameworks** | Next.js, NestJS, React Native, ASP.NET Core / .NET Desktop, Laravel, Django, Spring Boot, Ruby on Rails, Go (`gin`, `fiber`, `echo`, `net/http`), Rust, Swift |
| **Binaries** | Windows PE 32/64-bit (C, C++, Delphi, Go, Rust), `.NET` (CLR / AppHost via optional local `ilspycmd`), Electron (`.asar`) |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** `>= 20.0.0`
- **pnpm** `>= 9.0.0`
- *(Optional, for `.NET` IL decompilation in Binary Audit)*:
  ```bash
  dotnet tool install -g ilspycmd
  ```

### Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/Camiloesalas/AnalySoft.git
cd AnalySoft

# 2. Install workspace dependencies
pnpm install

# 3. Launch API (127.0.0.1:3001) + Web UI (localhost:3000) in one command
pnpm start
```

> On the first run, `pnpm start` automatically generates the Prisma client and builds the local packages before starting both servers.

Open **[http://localhost:3000](http://localhost:3000)** in your browser, paste any local folder path or executable path (`.exe`, `.dll`, `.asar`), and explore.

> **Tip:** Press `Ctrl+C` in the terminal to cleanly stop both the API and the Web UI at once.

---

## 📊 Transparent Health Scoring

Every file starts at **`100`** and loses points strictly for measurable architectural risks — no black-box magic:

| Factor | Rule | Penalty |
|---|---|---|
| **Max Function CC** | Healthy `<= 15` (`0 pts`), Risky `16–25`, Critical `> 25` *(UI & parser roles get `<= 20`; regex-only languages use proportional branch density)* | Up to `-40 pts` |
| **Circular Dependency** | File participates in a dependency cycle (`cycleLength >= 2`) | `-15` to `-35 pts` |
| **High Production Coupling** | `productionDependents > 10` unique production importers (`testDependents` tracked separately) | Up to `-20 pts` |
| **God Object** | Production `LOC > 300` **and** `productionDependents > 10` *(inline Rust `#[cfg(test)]` excluded)* | `-15 pts` |
| **Domain Instability** | `layer === 'domain'` **and** `productionDependents > 15` | `-20 pts` |

- 🟢 **80 – 100 (`Healthy`):** Maintainable, cohesive, low blast radius.
- 🟡 **50 – 79 (`Risky`):** Approaching refactor threshold; watch complexity or coupling.
- 🔴 **0 – 49 (`Critical`):** High regression risk; prioritize refactoring before adding features.

---

## 🛡️ Safe Binary & Executable Auditor

AnalySoft takes binary safety seriously:

1. **Zero automatic disk writes:** Scanning an `.exe`, `.dll`, or `.asar` runs strictly inside an ephemeral temporary directory that is wiped immediately in `finally`. Nothing is saved to your disk without your explicit action.
2. **Explicit ownership confirmation:** Requires confirming authorization before inspecting any binary. No license bypass or anti-copy evasion features exist.
3. **Quarantined `.zip` export:** When you click **📥 Download Project Root (`.zip`)**, AnalySoft asks for confirmation and automatically strips runnable/dangerous extensions (`.exe`, `.dll`, `.sys`, `.scr`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.hta`, `.msi`, `.node`, `.so`, `.jar`, `.sh`, `.reg`, `.lnk`, symlinks) from the archive, logging excluded items in `findings/quarantined-files.md`.

---

## 🔧 Configuration

### Per-project `.analyzerrc.json`

Create an optional `.analyzerrc.json` in any repository you analyze:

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

### Optional Local Environment Variables

AnalySoft works with **zero configuration**. If you want to customize ports, file limits, or workspace path guards:

- Copy [`apps/api/.env.example`](apps/api/.env.example) → `apps/api/.env`
- Copy [`apps/web/.env.example`](apps/web/.env.example) → `apps/web/.env.local`

---

## 📁 Monorepo Structure

```text
AnalySoft/
├── apps/
│   ├── api/                  # NestJS local analysis engine & REST API (127.0.0.1:3001)
│   └── web/                  # Next.js 16 visual workbench (localhost:3000)
├── packages/
│   ├── types/                # Shared TypeScript contracts (ProjectGraph, BinaryAuditReport)
│   ├── core/                 # Health scorer, pattern detector, Neural, Advisor & UML engines
│   ├── binary-inspector/     # Static PE/IAT reader, risk scorer, ASAR/.NET adapters & ZIP exporter
│   ├── parser-*/             # Multi-language AST parsers (JS/TS, C#, Go, Python, Java/KT, PHP, Ruby, Rust, Swift)
│   ├── detector-*/           # Framework & architectural layer detectors
│   └── cli/                  # Standalone CLI package
└── scripts/
    └── start-local.mjs       # One-command local launcher
```

---

## 🔒 Security & Privacy by Design

- **100% Local Execution:** The API binds to `127.0.0.1` by default and never transmits code, file paths, or binary bytes to any external server.
- **No Remote Diagram Servers:** UML and PlantUML diagrams render offline directly in your browser using deterministic Dagre SVG layout.
- **Path Traversal & Symlink Guards:** Both directory analysis and archive extraction/export enforce strict containment checks and reject UNC paths, system directories, and Zip Slip entries.

---

## 🗺️ Roadmap

- [ ] **Git Hotspots Analysis** — Combine code health with `git log` churn frequency to highlight high-risk files.
- [ ] **CI Architecture Gate (`analysoft check`)** — CLI exit codes + Markdown PR comments (`--min-health`, `--no-cycles`).
- [ ] **Deep AST Class UML** — Extract class fields, method signatures, `extends`, and `implements` for TypeScript & C#.
- [ ] **Standalone Desktop App (Tauri)** — One-click native installer without manually running Node/pnpm.

---

## 🤝 Contributing

Contributions, bug reports, and feature ideas are very welcome!  
Read [CONTRIBUTING.md](CONTRIBUTING.md) to set up tests and follow the repository's health standards (`0` circular dependencies, `healthScore >= 80` across all files).

---

<div align="center">

Created with ❤️ by **[Camilo E. Salas (@Camiloesalas)](https://github.com/Camiloesalas)**  
Released under the [MIT License](LICENSE)

</div>
