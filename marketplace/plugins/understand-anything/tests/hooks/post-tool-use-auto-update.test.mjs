import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '../..');
const hookScript = join(
  repoRoot,
  'hooks',
  'post-tool-use-auto-update.mjs',
);
const hooksConfig = JSON.parse(
  readFileSync(
    join(repoRoot, 'hooks', 'hooks.json'),
    'utf8',
  ),
);

function runHook({
  command = 'git commit -m "test"',
  autoUpdate = true,
  configContents,
  createConfig = true,
  createGraph = true,
  dataDirName = '.understand-anything',
  input,
  pluginRoot,
  toolName = 'Bash',
  unsetPluginRoot = false,
  symlinkDataDir = false,
} = {}) {
  const projectRoot = mkdtempSync(join(tmpdir(), 'ua-post-tool-use-'));
  const dataDir = join(projectRoot, dataDirName);
  const externalDataDir = symlinkDataDir ? mkdtempSync(join(tmpdir(), 'ua-post-tool-use-external-')) : null;
  if (externalDataDir) symlinkSync(externalDataDir, dataDir, process.platform === 'win32' ? 'junction' : 'dir');
  else mkdirSync(dataDir);
  const writeDir = externalDataDir ?? dataDir;
  if (createConfig) {
    writeFileSync(
      join(writeDir, 'config.json'),
      configContents ?? JSON.stringify({ autoUpdate }),
    );
  }
  if (createGraph) writeFileSync(join(writeDir, 'knowledge-graph.json'), '{}');

  const resolvedPluginRoot = pluginRoot ?? join(projectRoot, 'plugin root');
  const env = { ...process.env, CLAUDE_PLUGIN_ROOT: resolvedPluginRoot };
  if (unsetPluginRoot) delete env.CLAUDE_PLUGIN_ROOT;
  const result = spawnSync(process.execPath, [hookScript], {
    cwd: projectRoot,
    input:
      input ??
      JSON.stringify({
        tool_name: toolName,
        tool_input: { command },
      }),
    env,
    encoding: 'utf8',
  });

  rmSync(projectRoot, { recursive: true, force: true });
  if (externalDataDir) rmSync(externalDataDir, { recursive: true, force: true });
  return { ...result, pluginRoot: resolvedPluginRoot };
}

describe('PostToolUse auto-update hook', () => {
  it('is registered as the PostToolUse handler for Bash (Claude) and exec (Devin)', () => {
    const registration = hooksConfig.hooks.PostToolUse[0];
    const matcher = new RegExp(registration.matcher);

    expect(matcher.test('Bash')).toBe(true);
    expect(matcher.test('exec')).toBe(true);
    expect(matcher.test('get_output')).toBe(false);
    expect(registration.hooks).toEqual([
      {
        type: 'command',
        command:
          'node "${CLAUDE_PLUGIN_ROOT}/hooks/post-tool-use-auto-update.mjs"',
      },
    ]);
  });

  it('injects the auto-update instruction as PostToolUse additional context', () => {
    const result = runHook();
    const output = JSON.parse(result.stdout);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(output).toEqual({
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: expect.stringContaining(
          '[understand-anything] Commit detected',
        ),
      },
    });
    expect(output.hookSpecificOutput.additionalContext).toContain(
      `${result.pluginRoot}/hooks/auto-update-prompt.md`,
    );
  });

  it.each(['commit', 'merge', 'cherry-pick', 'rebase'])(
    'recognizes git %s as a graph-changing operation',
    (operation) => {
      const result = runHook({ command: `git ${operation} example` });

      expect(result.status).toBe(0);
      expect(
        JSON.parse(result.stdout).hookSpecificOutput.hookEventName,
      ).toBe('PostToolUse');
    },
  );

  it('preserves Windows-style plugin paths as valid JSON', () => {
    const pluginRoot = 'C:\\Users\\Example Person\\understand-anything';
    const result = runHook({ pluginRoot });
    const output = JSON.parse(result.stdout);

    expect(output.hookSpecificOutput.additionalContext).toContain(
      `${pluginRoot}/hooks/auto-update-prompt.md`,
    );
  });

  it('handles Devin exec tool payloads', () => {
    const result = runHook({ toolName: 'exec' });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).hookSpecificOutput.hookEventName).toBe(
      'PostToolUse',
    );
  });

  it('falls back to the script-relative prompt path without CLAUDE_PLUGIN_ROOT', () => {
    const result = runHook({ unsetPluginRoot: true });

    expect(JSON.parse(result.stdout).hookSpecificOutput.additionalContext).toContain(
      join(repoRoot, 'hooks', 'auto-update-prompt.md'),
    );
  });

  it('stays silent when the selected data directory is linked outside the project', () => {
    const result = runHook({ symlinkDataDir: true });
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');
  });

  it('supports the legacy .ua data directory', () => {
    const result = runHook({ dataDirName: '.ua' });

    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).hookSpecificOutput.hookEventName).toBe(
      'PostToolUse',
    );
  });

  it('stays silent for unrelated Bash commands', () => {
    const result = runHook({ command: 'git status --short' });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');
  });

  it('stays silent when automatic updates are disabled', () => {
    const result = runHook({ autoUpdate: false });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe('');
  });

  it.each([
    ['malformed stdin', { input: '{not-json' }],
    ['a missing config', { createConfig: false }],
    ['a malformed config', { configContents: '{not-json' }],
    ['a missing graph', { createGraph: false }],
  ])('stays silent for %s', (_scenario, options) => {
    const result = runHook(options);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toBe('');
  });
});
