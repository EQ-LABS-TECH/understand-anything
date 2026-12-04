# Understand Anything

Understand Anything analyzes a codebase and produces an interactive knowledge graph, architecture explanations, guided tours, and a local dashboard.

The application workspace, plugin implementation, packages, and full documentation are maintained under `source/`.

## Quick install

**macOS / Linux**

```bash
curl -fsSL https://raw.githubusercontent.com/EQ-LABS-TECH/understand-anything/main/source/install.sh | bash
```

**Windows PowerShell**

```powershell
iwr -useb https://raw.githubusercontent.com/EQ-LABS-TECH/understand-anything/main/source/install.ps1 | iex
```

## Documentation

- [English documentation](source/README.md)
- [Documentación en español](source/READMEs/README.es-ES.md)
- [Distribution independence implementation plan](source/docs/implementacion/distribution-independence.md)

## Repository layout

- `source/marketplace/plugins/understand-anything/`: plugin, Skills, agents, hooks, and packages.
- `source/docs/`: project documentation.
- `source/.github/`: GitHub Actions workflow definitions, issue and pull-request templates, and platform metadata retained with the source workspace.

