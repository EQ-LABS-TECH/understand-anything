import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '../../..');

function readRepoText(path) {
  return readFileSync(resolve(repoRoot, path), 'utf-8').replace(/\r\n?/g, '\n');
}

const installSh = readRepoText('install.sh');
const installPs1 = readRepoText('install.ps1');
const readme = readRepoText('README.md');
const portablePlugin = JSON.parse(readRepoText('marketplace/plugins/understand-anything/plugin.json'));
const devinPlugin = JSON.parse(readRepoText('marketplace/plugins/understand-anything/.devin-plugin/plugin.json'));
const devinHooks = JSON.parse(readRepoText('marketplace/plugins/understand-anything/hooks.json'));
const chatgptMarketplace = JSON.parse(readRepoText('.agents/plugins/marketplace.json'));
const claudeMarketplace = JSON.parse(readRepoText('.claude-plugin/marketplace.json'));
const pluginPackage = JSON.parse(readRepoText('marketplace/plugins/understand-anything/package.json'));
const sourcePackage = JSON.parse(readRepoText('package.json'));
const pluginWorkspace = readRepoText('marketplace/plugins/understand-anything/pnpm-workspace.yaml');
const understandSkill = readRepoText('marketplace/plugins/understand-anything/skills/understand/SKILL.md');
const dashboardSkill = readRepoText('marketplace/plugins/understand-anything/skills/understand-dashboard/SKILL.md');
const releaseScript = readRepoText('marketplace/plugins/understand-anything/scripts/release/stage-packages.mjs');
const ciWorkflow = readRepoText('.github/workflows/ci.yml');
const deployWorkflow = readRepoText('.github/workflows/deploy-homepage.yml');
const corePackage = JSON.parse(readRepoText('marketplace/plugins/understand-anything/packages/core/package.json'));
const mcpPackage = JSON.parse(readRepoText('marketplace/plugins/understand-anything/packages/mcp/package.json'));
const viewerPackage = JSON.parse(readRepoText('marketplace/plugins/understand-anything/packages/viewer/package.json'));
const dartWasmPackage = JSON.parse(readRepoText('marketplace/plugins/understand-anything/packages/tree-sitter-dart-wasm/package.json'));
const swiftWasmPackage = JSON.parse(readRepoText('marketplace/plugins/understand-anything/packages/tree-sitter-swift-wasm/package.json'));
const platformPluginVersions = [
  JSON.parse(readRepoText('.claude-plugin/plugin.json')).version,
  JSON.parse(readRepoText('.cursor-plugin/plugin.json')).version,
  JSON.parse(readRepoText('.copilot-plugin/plugin.json')).version,
  JSON.parse(readRepoText('.github/plugin/plugin.json')).version,
  JSON.parse(readRepoText('marketplace/plugins/understand-anything/.claude-plugin/plugin.json')).version,
  devinPlugin.version,
  portablePlugin.version,
];

/**
 * Parse the platforms_table() heredoc in install.sh:
 *   id|$HOME/target/dir|style
 */
function parseShPlatforms(source) {
  const heredoc = source.match(/platforms_table\(\)\s*\{\s*\n\s*cat <<EOF\n([\s\S]*?)\nEOF/);
  if (!heredoc) return [];
  const rows = [];
  for (const line of heredoc[1].split('\n')) {
    const m = line.match(/^([a-z0-9][a-z0-9-]*)\|([^|]+)\|(per-skill|folder)$/);
    if (m) rows.push({ id: m[1], target: m[2], style: m[3] });
  }
  return rows;
}

/**
 * Parse the $Platforms ordered hashtable in install.ps1:
 *   id = @{ Target = (Join-Path $HOME 'target\dir'); Style = 'style' }
 */
function parsePs1Platforms(source) {
  const block = source.match(/\$Platforms\s*=\s*\[ordered\]@\{\r?\n([\s\S]*?)\r?\n\}/);
  if (!block) return [];
  const rows = [];
  for (const line of block[1].split('\n')) {
    const m = line.match(
      /^\s*'?([a-z0-9][a-z0-9-]*)'?\s*=\s*@\{\s*Target\s*=\s*\(Join-Path \$HOME '([^']+)'\);\s*Style\s*=\s*'(per-skill|folder)'\s*\}/,
    );
    if (m) rows.push({ id: m[1], target: m[2], style: m[3] });
  }
  return rows;
}

/**
 * Normalize a skills target dir for cross-script comparison: drop the
 * home-dir prefix (`$HOME/` in bash; PowerShell targets are already relative
 * to $HOME via Join-Path) and unify path separators.
 */
function normalizeTarget(target) {
  return target.replace(/^\$HOME\//, '').replace(/\\/g, '/');
}

/** Backtick-quoted ids on the "Supported `<platform>` values:" README line. */
function parseReadmeSupportedValues(source) {
  const line = source.match(/^- Supported `<platform>` values: (.+)$/m);
  if (!line) return [];
  return [...line[1].matchAll(/`([a-z0-9][a-z0-9-]*)`/g)].map((m) => m[1]);
}

/** Ids referenced as `install.sh <id>` in the Platform Compatibility table. */
function parseReadmeCompatTableIds(source) {
  const section = source.match(/### Platform Compatibility(?: by Provider)?\n([\s\S]*?)\n## /);
  if (!section) return [];
  return [...section[1].matchAll(/`install\.sh ([a-z0-9][a-z0-9-]*)`/g)].map((m) => m[1]);
}

const shRows = parseShPlatforms(installSh);
const ps1Rows = parsePs1Platforms(installPs1);

describe('installer platform table consistency', () => {
  it('keeps the shared uninstall override in the help comments, not as a shell command', () => {
    expect(installSh).toMatch(/^#\s+UA_FORCE_UNINSTALL_SHARED=1\s+Also remove shared Agent Skills and plugin-root links$/m);
    expect(installSh).not.toMatch(/^\s+UA_FORCE_UNINSTALL_SHARED=1\s+Also remove shared Agent Skills and plugin-root links$/m);
  });

  // Guard against the parsers silently matching nothing (e.g. after a
  // formatting change in either script): a regex mismatch must fail loudly
  // here, not let the comparison tests pass vacuously on two empty lists.
  it('parses a plausible number of platforms from both scripts', () => {
    expect(shRows.length).toBeGreaterThanOrEqual(10);
    expect(ps1Rows.length).toBeGreaterThanOrEqual(10);
  });

  it('install.sh and install.ps1 define the same platform ids in the same order', () => {
    // Same order matters, not just the same set: both scripts number their
    // interactive platform menus from the table order, so "3) opencode" must
    // mean the same thing on macOS/Linux and on Windows.
    expect(ps1Rows.map((r) => r.id)).toEqual(shRows.map((r) => r.id));
  });

  it('each platform has the same link style in both scripts', () => {
    const ps1ById = new Map(ps1Rows.map((r) => [r.id, r]));
    for (const row of shRows) {
      expect(ps1ById.get(row.id)?.style, `style for "${row.id}"`).toBe(row.style);
    }
  });

  it('each platform has the same skills target dir in both scripts', () => {
    const ps1ById = new Map(ps1Rows.map((r) => [r.id, r]));
    for (const row of shRows) {
      const ps1Row = ps1ById.get(row.id);
      if (!ps1Row) continue; // id-set mismatch is reported by the test above
      expect(normalizeTarget(ps1Row.target), `target for "${row.id}"`).toBe(
        normalizeTarget(row.target),
      );
    }
  });

  it('README "Supported <platform> values" line matches the installer table', () => {
    const readmeIds = parseReadmeSupportedValues(readme);
    expect(readmeIds.length).toBeGreaterThanOrEqual(10);
    expect([...readmeIds].sort()).toEqual(shRows.map((r) => r.id).sort());
  });

  it('CI workflow uses repository-root paths after the layout migration', () => {
    expect(ciWorkflow).not.toContain('working-directory: source');
    expect(ciWorkflow).toContain('pnpm-lock.yaml');
    expect(ciWorkflow).toContain('run: pnpm run build');
    expect(ciWorkflow).toContain('marketplace/plugins/understand-anything/pnpm-lock.yaml');
    expect(ciWorkflow).toContain('working-directory: marketplace/plugins/understand-anything');
  });

  it('Pages deployment follows successful graph generations from merged pull requests', () => {
    expect(deployWorkflow).toContain('workflow_run:');
    expect(deployWorkflow).toContain('workflows: ["Understand Anything Graph"]');
    expect(deployWorkflow).toContain('types: [completed]');
    expect(deployWorkflow).not.toContain('branches: [main]');
    expect(deployWorkflow).toContain('workflow_dispatch:');
    expect(deployWorkflow).toContain("github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'");
    expect(deployWorkflow).toContain("github.event.workflow_run.conclusion == 'success'");
    expect(deployWorkflow).toContain("github.event.workflow_run.event == 'pull_request'");
    expect(deployWorkflow).not.toContain("github.event.workflow_run.event == 'push'");
    expect(deployWorkflow).not.toContain("github.event.workflow_run.head_branch == 'main'");
    expect(deployWorkflow).toContain('path: homepage/dist');
    expect(deployWorkflow).not.toContain('source/');
  });

  it('Bash installer recognizes ordinary repositories and Git worktrees before updating', () => {
    expect(installSh).toContain("git -C \"$REPO_DIR\" rev-parse --is-inside-work-tree");
    expect(installSh).toContain('git -C "$REPO_DIR" pull --ff-only');
  });

  it('both installers scan all managed skill links, including dangling and renamed entries', () => {
    expect(installSh).toContain('for link in "$target"/* "$target"/.[!.]* "$target"/..?*');
    expect(installSh).toContain('canonical_existing_dir "$target"');
    expect(installPs1).toContain('Get-ChildItem -LiteralPath $Target -Force');
    expect(installPs1).toContain('[System.IO.Path]::GetFullPath($targetCandidate)');
    expect(installPs1).toContain('Resolve-Path -LiteralPath $targetCandidate');
  });

  it('install.sh is committed with its executable bit', () => {
    const entry = execFileSync('git', ['ls-files', '--stage', '--', 'install.sh'], { cwd: repoRoot, encoding: 'utf8' }).trim();
    expect(entry).toMatch(/^100755\s/);
  });

  it('installer resolves canonical targets and preserves shared links unless explicitly forced', () => {
    expect(installSh).toContain('canonical_existing_dir');
    expect(installSh).toContain('is_shared_skills_target');
    expect(installSh).toContain('UA_FORCE_UNINSTALL_SHARED');
    expect(installPs1).toContain('Resolve-Path -LiteralPath $targetCandidate');
    expect(installPs1).toContain('Test-SharedSkillsTarget');
    expect(installPs1).toContain('UA_FORCE_UNINSTALL_SHARED');
  });

  it('normalizes relative installer and skills overrides before creating links', () => {
    expect(installSh).toContain('REPO_DIR="$PWD/$REPO_DIR"');
    expect(installSh).toContain('UA_SKILLS_DIR="$PWD/$UA_SKILLS_DIR"');
    expect(installPs1).toContain('[System.IO.Path]::GetFullPath($RepoDir)');
    expect(installPs1).toContain('[System.IO.Path]::GetFullPath($env:UA_SKILLS_DIR)');
  });

  it('encodes Kiro file URIs instead of concatenating raw filesystem paths', () => {
    expect(installSh).toContain('file_uri()');
    expect(installSh).toContain("tr ' ' '\\n'");
    expect(installSh).toContain("printf 'file://%s\\n'");
    expect(installSh).toContain('LC_ALL=C od -An -v -tx1');
    expect(installSh).toContain('$(file_uri "$agent_md")');
    expect(installSh).toContain('$(file_uri "$plugin_root/skills/understand/SKILL.md")');
    expect(installPs1).toContain('[System.Uri]::new($fullPath)).AbsoluteUri');
    expect(installPs1).not.toContain("return 'file:///' + ($Path -replace");
  });

  it('shared-target detection includes the effective UA_SKILLS_DIR override', () => {
    const shSharedTarget = installSh.match(/is_shared_skills_target\(\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
    const psSharedTarget = installPs1.match(/function Test-SharedSkillsTarget\([\s\S]*?\n\}/)?.[0] ?? '';

    expect(shSharedTarget).toContain('resolve_skills_target');
    expect(shSharedTarget).not.toContain('resolve_default_skills_target');

    expect(psSharedTarget).toContain('Resolve-SkillsTarget');
    expect(psSharedTarget).not.toContain('Resolve-DefaultSkillsTarget');
  });

  it('npm repository.directory metadata matches actual root-relative package locations', () => {
    expect(pluginPackage.repository.directory).toBe('marketplace/plugins/understand-anything');
    expect(corePackage.repository.directory).toBe('marketplace/plugins/understand-anything/packages/core');
    expect(mcpPackage.repository.directory).toBe('marketplace/plugins/understand-anything/packages/mcp');
    expect(viewerPackage.repository.directory).toBe('marketplace/plugins/understand-anything/packages/viewer');
    expect(dartWasmPackage.repository.directory).toBe('marketplace/plugins/understand-anything/packages/tree-sitter-dart-wasm');
    expect(swiftWasmPackage.repository.directory).toBe('marketplace/plugins/understand-anything/packages/tree-sitter-swift-wasm');
  });

  it('README install links resolve from the repository root', () => {
    expect(readme).toContain('https://raw.githubusercontent.com/EQ-LABS-TECH/understand-anything/main/install.sh');
    expect(readme).not.toContain('main/source/');
    expect(readme).toContain('understand-anything#marketplace/plugins/understand-anything');
    expect(readme).not.toContain('#source/marketplace/');
  });

  it('plugin installs the published Core runtime without a pnpm build at first use', () => {
    expect(pluginPackage.dependencies['@understand-anything/core']).toBe('^0.1.0');
    expect(pluginPackage.engines.node).toBe('>=26');
    expect(pluginPackage.packageManager).toBe(sourcePackage.packageManager);
    expect(pluginWorkspace).toContain('linkWorkspacePackages: true');
    expect(understandSkill).toContain('npm install --omit=dev --no-package-lock --no-audit --no-fund');
    expect(understandSkill).toContain('npm ls --omit=dev');
    expect(understandSkill).toContain('node_modules/@understand-anything/core/dist/index.js');
    expect(understandSkill).toContain('@understand-anything/core@^0.1.0 has been published to npm');
    expect(understandSkill).not.toMatch(/^\s*pnpm install --frozen-lockfile\s*$/m);
    expect(understandSkill).not.toMatch(/^\s*pnpm --filter @understand-anything\/core build\s*$/m);
  });

  it('dashboard skill launches the plugin-pinned npm Viewer without building the workspace', () => {
    expect(dashboardSkill).toContain('npx --yes "understand-anything-viewer@${VIEWER_VERSION}"');
    expect(dashboardSkill).toContain('Development fallback only');
  });

  it('package dependency graph matches the distribution compatibility contract', () => {
    expect(corePackage.engines.node).toBe('>=26');
    expect(corePackage.dependencies[dartWasmPackage.name]).toBe('workspace:*');
    expect(corePackage.dependencies[swiftWasmPackage.name]).toBe('workspace:*');
    expect(pluginPackage.dependencies['@understand-anything/core']).toBe('^0.1.0');
    expect(mcpPackage.dependencies['@understand-anything/core']).toBe('workspace:*');
    expect(mcpPackage.dependencies['@understand-anything/skill']).toBe('workspace:*');
    expect(mcpPackage.dependencies[viewerPackage.name]).toBe('workspace:*');
    expect(viewerPackage.dependencies['@understand-anything/core']).toBe('workspace:*');
    expect(viewerPackage.devDependencies['@understand-anything/dashboard']).toBe('workspace:*');
    expect(new Set(platformPluginVersions).size).toBe(1);
    const npmPackages = [pluginPackage, corePackage, mcpPackage, viewerPackage, dartWasmPackage, swiftWasmPackage];
    expect(npmPackages.every((pkg) =>
      pkg.repository?.url === 'git+https://github.com/EQ-LABS-TECH/understand-anything.git' &&
      Boolean(pkg.repository.directory),
    )).toBe(true);
  });

  it('release script validates, packs in dependency order, and stages without auto-approval', () => {
    expect(pluginPackage.scripts['release:stage']).toBe('node scripts/release/stage-packages.mjs');
    expect(releaseScript).toContain('pnpm", ["run", "validate"]');
    expect(releaseScript).toContain('pnpm", ["run", "lint"]');
    expect(releaseScript).toContain('pnpm", ["test"]');
    expect(releaseScript).toContain('pnpm", ["run", "build"]');
    expect(releaseScript).toContain('["stage", "publish", tarball, "--access", "public"]');
    expect(releaseScript).toContain('--dry-run');
    expect(releaseScript).toContain('--confirm-stage');
    expect(releaseScript).toContain('verifyTarball(tarball, manifest.name, version)');
    expect(releaseScript).toContain('package/.swift-grammar-pin');
    expect(releaseScript).not.toMatch(/run\("npm",\s*\["stage",\s*"approve"/);
    const order = [
      '@understand-anything/tree-sitter-dart-wasm',
      '@understand-anything/tree-sitter-swift-wasm',
      '@understand-anything/core',
      '@understand-anything/skill',
      'understand-anything-viewer',
      '@understand-anything/mcp',
    ].map((name) => releaseScript.indexOf(name));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('Devin manifest declares the native plugin identity and matches the shared version', () => {
    expect(devinPlugin.name).toBe('understand-anything');
    expect(devinPlugin.version).toBe(portablePlugin.version);
    expect(devinPlugin.description).toBeTruthy();
    expect(existsSync(resolve(repoRoot, 'marketplace/plugins/understand-anything/.devin-plugin/plugin.json'))).toBe(true);
    expect(devinHooks.PostToolUse).toBeDefined();
    expect(devinHooks.SessionStart).toBeDefined();
    expect(JSON.stringify(devinHooks)).toContain('CLAUDE_PLUGIN_ROOT');
    expect(JSON.stringify(devinHooks)).toContain('hooks/post-tool-use-auto-update.mjs');
    expect(JSON.stringify(devinHooks)).toContain('hooks/session-start-stale-check.mjs');
    expect(JSON.stringify(devinHooks)).not.toContain('"hooks":{');
  });

  it('Devin exposes both global Agent Skills and its native plugin distribution', () => {
    expect(shRows.find((row) => row.id === 'devin')?.target).toBe('$HOME/.agents/skills');
    expect(ps1Rows.find((row) => row.id === 'devin')?.target).toBe('.agents\\skills');
    const section = readme.match(/### Devin\n([\s\S]*?)\n### Platform Compatibility/);
    expect(section?.[1]).toContain('devin plugins install EQ-LABS-TECH/understand-anything#marketplace/plugins/understand-anything');
    expect(section?.[1]).toContain('~/.agents/skills/');
    expect(section?.[1]).toContain('one-line installer above with the `devin` platform');
  });

  it('portable plugin manifest declares the shared Understand-Anything identity', () => {
    expect(portablePlugin.name).toBe('understand-anything');
    expect(portablePlugin.$schema).toBe('https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
  });

  it('Claude marketplace resolves the plugin from the repository root', () => {
    expect(claudeMarketplace.plugins).toHaveLength(1);

    const pluginSource = claudeMarketplace.plugins[0].source;

    expect(pluginSource).toBe('./marketplace/plugins/understand-anything');

    const pluginRoot = resolve(repoRoot, pluginSource);
    expect(existsSync(resolve(pluginRoot, 'plugin.json'))).toBe(true);
    expect(existsSync(resolve(pluginRoot, 'skills'))).toBe(true);
  });

  it('ChatGPT repository marketplace points to the shared plugin directory', () => {
    expect(chatgptMarketplace.plugins).toHaveLength(1);
    expect(chatgptMarketplace.plugins[0].name).toBe('understand-anything');
    expect(chatgptMarketplace.plugins[0].source.path).toBe('./marketplace/plugins/understand-anything');
    const pluginRoot = resolve(repoRoot, chatgptMarketplace.plugins[0].source.path);
    expect(existsSync(resolve(pluginRoot, 'plugin.json'))).toBe(true);
    expect(existsSync(resolve(pluginRoot, 'skills'))).toBe(true);
  });

  it('provider compatibility matrix keeps environments under their provider', () => {
    const section = readme.match(
      /### Platform Compatibility by Provider\n([\s\S]*?)\n## /,
    );
    expect(section, 'provider compatibility section').not.toBeNull();
    const matrix = section?.[1] ?? '';

    for (const provider of ['OpenAI', 'Google', 'xAI', 'Anthropic', 'Microsoft']) {
      expect(matrix).toContain(`#### ${provider}`);
    }

    const google = matrix.match(/#### Google\n([\s\S]*?)(?=\n#### |$)/)?.[1] ?? '';
    expect(google).toContain('| Gemini | Gemini CLI |');
    expect(google).toContain('| Gemini | Antigravity (IDE) |');
    expect(google).not.toMatch(/^\| Antigravity \|/m);

    const xai = matrix.match(/#### xAI\n([\s\S]*?)(?=\n#### |$)/)?.[1] ?? '';
    expect(xai).toContain('Build — Agents Window');
    expect(xai).toContain('Build — Terminal UI');
  });

  it('Trae China installer target is explicit and separate from international Trae', () => {
    const traeCnSh = shRows.find((row) => row.id === 'trae-cn');
    const traeCnPs1 = ps1Rows.find((row) => row.id === 'trae-cn');
    const traeSh = shRows.find((row) => row.id === 'trae');
    const traePs1 = ps1Rows.find((row) => row.id === 'trae');

    expect(traeCnSh?.target).toBe('$HOME/.trae-cn/skills');
    expect(traeCnPs1?.target).toBe('.trae-cn\\skills');
    expect(traeSh?.target).toBe('$HOME/.trae/skills');
    expect(installSh).toContain('UA_SKILLS_DIR');
    expect(installPs1).toContain('UA_SKILLS_DIR');
    expect(installSh).toContain('KIMI_CODE_HOME');
    expect(installPs1).toContain('KIMI_CODE_HOME');
    expect(traePs1?.target).toBe('.trae\\skills');
  });

  it('README Platform Compatibility table only references real installer platforms', () => {
    // The table may legitimately document a platform via another install
    // method (e.g. vscode → auto-discovery), so this is a subset check; full
    // coverage of the id list is enforced by the supported-values test above.
    const tableIds = parseReadmeCompatTableIds(readme);
    expect(tableIds.length).toBeGreaterThanOrEqual(10);
    const shIds = new Set(shRows.map((r) => r.id));
    for (const id of tableIds) {
      expect(shIds.has(id), `"install.sh ${id}" in README compatibility table`).toBe(true);
    }
  });
});
