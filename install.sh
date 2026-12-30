#!/usr/bin/env bash
# Understand-Anything installer (macOS / Linux)
#
# Usage:
#   ./install.sh                       Prompt for platform
#   ./install.sh <platform>            Install for <platform>
#   ./install.sh --update              Pull latest changes
#   ./install.sh --uninstall <plat>    Remove links for <plat>
#   ./install.sh --help
#
# Curl-pipe usage:
#   curl -fsSL https://raw.githubusercontent.com/EQ-LABS-TECH/understand-anything/main/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/EQ-LABS-TECH/understand-anything/main/install.sh | bash -s codex
#
# Environment:
#   UA_REPO_URL  Override clone URL (default: official GitHub repo)
#   UA_DIR       Override clone destination (default: $HOME/.understand-anything/repo)
#   UA_FORCE_UNINSTALL_SHARED=1  Also remove shared Agent Skills and plugin-root links

set -euo pipefail

REPO_URL="${UA_REPO_URL:-https://github.com/EQ-LABS-TECH/understand-anything.git}"
REPO_DIR="${UA_DIR:-$HOME/.understand-anything/repo}"
PLUGIN_LINK="$HOME/.understand-anything-plugin"
PLUGIN_ROOT=""

# Resolve installer overrides to absolute paths once. Symlink targets are
# interpreted relative to the link's parent, not the installer's cwd.
if [[ "$REPO_DIR" != /* ]]; then
  REPO_DIR="$PWD/$REPO_DIR"
fi
if [[ -n "${UA_SKILLS_DIR:-}" && "$UA_SKILLS_DIR" != /* ]]; then
  UA_SKILLS_DIR="$PWD/$UA_SKILLS_DIR"
  export UA_SKILLS_DIR
fi

# Platform table — id|skills-target-dir|style
# style "per-skill": one symlink per skill into the target dir
# style "folder":    one symlink for the whole skills/ dir into the target,
#                    named "understand-anything"
platforms_table() {
  cat <<EOF
gemini|$HOME/.agents/skills|per-skill
grok|$HOME/.agents/skills|per-skill
codex|$HOME/.agents/skills|per-skill
opencode|$HOME/.agents/skills|per-skill
pi|$HOME/.agents/skills|per-skill
openclaw|$HOME/.openclaw/skills|folder
antigravity|$HOME/.gemini/config/skills|folder
vibe|$HOME/.vibe/skills|per-skill
vscode|$HOME/.copilot/skills|per-skill
hermes|$HOME/.hermes/skills|folder
cline|$HOME/.cline/skills|folder
kimi|$HOME/.kimi-code/skills|folder
trae|$HOME/.trae/skills|per-skill
trae-cn|$HOME/.trae-cn/skills|per-skill
nanobot|$HOME/.nanobot/workspace/skills|per-skill
kiro|$HOME/.kiro/skills|per-skill
devin|$HOME/.agents/skills|per-skill
EOF
}

platform_ids() { platforms_table | cut -d'|' -f1; }

resolve_default_skills_target() {
  local id="$1" default_target="$2"
  if [[ "$id" == "kimi" && -n "${KIMI_CODE_HOME:-}" ]]; then
    printf '%s/skills\n' "${KIMI_CODE_HOME%/}"
  else
    printf '%s\n' "$default_target"
  fi
}

resolve_skills_target() {
  local id="$1" default_target="$2"
  if [[ -n "${UA_SKILLS_DIR:-}" ]]; then
    printf '%s\n' "$UA_SKILLS_DIR"
  else
    resolve_default_skills_target "$id" "$default_target"
  fi
}

resolve_platform() {
  local id="$1"
  local row
  row="$(platforms_table | awk -F'|' -v id="$id" '$1==id {print; exit}')"
  if [[ -z "$row" ]]; then
    printf 'Unknown platform: %s\n' "$id" >&2
    printf 'Supported: %s\n' "$(platform_ids | tr '\n' ' ')" >&2
    exit 1
  fi
  printf '%s\n' "$row"
}

prompt_platform() {
  local ids=()
  while IFS= read -r id; do ids+=("$id"); done < <(platform_ids)

  printf 'Which platform are you installing for?\n' >&2
  local i=1
  for id in "${ids[@]}"; do
    printf '  %d) %s\n' "$i" "$id" >&2
    i=$((i+1))
  done
  printf 'Choose [1-%d]: ' "${#ids[@]}" >&2

  local choice=""
  if { exec 3</dev/tty; } 2>/dev/null; then
    read -r choice <&3 || true
    exec 3<&-
  else
    read -r choice || true
  fi
  if [[ -z "$choice" ]]; then
    printf '\nNo input received. Pass the platform as an argument instead, e.g.:\n' >&2
    printf '  install.sh codex\n' >&2
    exit 1
  fi
  if ! [[ "$choice" =~ ^[0-9]+$ ]] || (( choice < 1 || choice > ${#ids[@]} )); then
    printf 'Invalid choice: %s\n' "$choice" >&2
    exit 1
  fi
  printf '%s\n' "${ids[$((choice-1))]}"
}

clone_or_update() {
  if git -C "$REPO_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    printf -- '→ Updating existing checkout at %s\n' "$REPO_DIR"
    git -C "$REPO_DIR" pull --ff-only
  else
    printf -- '→ Cloning %s → %s\n' "$REPO_URL" "$REPO_DIR"
    mkdir -p "$(dirname "$REPO_DIR")"
    git clone "$REPO_URL" "$REPO_DIR"
  fi
}

resolve_plugin_root() {
  local candidate
  for candidate in \
    "$REPO_DIR/marketplace/plugins/understand-anything" \
    "$REPO_DIR/source/marketplace/plugins/understand-anything"; do
    if [[ -d "$candidate/skills" && -d "$candidate/agents" ]]; then
      PLUGIN_ROOT="$candidate"
      return 0
    fi
  done
  return 1
}

skills_root() {
  printf '%s\n' "${PLUGIN_ROOT:-$REPO_DIR/marketplace/plugins/understand-anything}/skills"
}

list_skills() {
  local root
  root="$(skills_root)"
  if [[ ! -d "$root" ]]; then
    printf 'Skills directory not found: %s\n' "$root" >&2
    exit 1
  fi
  local d
  for d in "$root"/*/; do
    [[ -d "$d" ]] || continue
    basename "$d"
  done
}

canonical_existing_dir() {
  local path="$1"
  (cd -P -- "$path" 2>/dev/null && pwd -P)
}

is_managed_plugin_target() {
  local target="$1" link_path="${2:-}" resolved root root_real
  if [[ "$target" != /* && -n "$link_path" ]]; then
    target="$(dirname "$link_path")/$target"
  fi
  if resolved="$(canonical_existing_dir "$target")"; then
    for root in \
      "$REPO_DIR/marketplace/plugins/understand-anything" \
      "$REPO_DIR/source/marketplace/plugins/understand-anything"; do
      [[ -d "$root" ]] || continue
      root_real="$(canonical_existing_dir "$root")" || continue
      case "$resolved" in
        "$root_real"|"$root_real"/*) return 0 ;;
      esac
    done
    return 1
  fi

  # A dangling link cannot be canonicalized. Accept only the installer's
  # exact checkout prefixes and reject traversal before treating it as owned.
  case "/$target/" in */../*|*/./*) return 1 ;; esac
  for root in \
    "$REPO_DIR/marketplace/plugins/understand-anything" \
    "$REPO_DIR/source/marketplace/plugins/understand-anything"; do
    case "$target" in "$root"|"$root"/*) return 0 ;; esac
  done
  return 1
}

is_shared_skills_target() {
  local target="$1" target_real id default_target style candidate candidate_real count=0
  target_real="$(canonical_existing_dir "$target")" || return 0
  while IFS='|' read -r id default_target style; do
    candidate="$(resolve_skills_target "$id" "$default_target")"
    [[ -d "$candidate" ]] || continue
    candidate_real="$(canonical_existing_dir "$candidate")" || return 0
    [[ "$candidate_real" == "$target_real" ]] && count=$((count + 1))
  done < <(platforms_table)
  (( count > 1 ))
}

safe_link() {
  local link="$1" target="$2" current
  if [[ -L "$link" ]]; then
    current="$(readlink "$link" 2>/dev/null || true)"
    [[ "$current" == "$target" ]] && return 0
    if ! is_managed_plugin_target "$current" "$link"; then
      printf 'Refusing to replace existing user link: %s -> %s\n' "$link" "$current" >&2
      return 1
    fi
    rm -- "$link"
  elif [[ -e "$link" ]]; then
    printf 'Refusing to overwrite existing file/directory: %s\n' "$link" >&2
    return 1
  fi
  ln -s "$target" "$link"
}

remove_managed_link() {
  local link="$1" current
  [[ -L "$link" ]] || return 0
  current="$(readlink "$link" 2>/dev/null || true)"
  if is_managed_plugin_target "$current" "$link"; then
    rm -- "$link"
  else
    printf '  • Leaving unrelated link untouched: %s -> %s\n' "$link" "$current" >&2
  fi
}

link_skills() {
  local target="$1" style="$2"
  local root
  root="$(skills_root)"
  mkdir -p "$target"
  case "$style" in
    per-skill)
      local skill
      while IFS= read -r skill; do
        safe_link "$target/$skill" "$root/$skill"
        printf '  ✓ %s → %s\n' "$target/$skill" "$root/$skill"
      done < <(list_skills)
      ;;
    folder)
      safe_link "$target/understand-anything" "$root"
      printf '  ✓ %s → %s\n' "$target/understand-anything" "$root"
      ;;
    *)
      printf 'Unknown style: %s\n' "$style" >&2
      exit 1
      ;;
  esac
}

unlink_skills() {
  local target="$1" style="$2"
  [[ -d "$target" ]] || return 0
  if is_shared_skills_target "$target" && [[ "${UA_FORCE_UNINSTALL_SHARED:-0}" != "1" ]]; then
    printf '  • %s is shared by multiple platforms; keeping its links. Set UA_FORCE_UNINSTALL_SHARED=1 to remove them.\n' "$target" >&2
    return 0
  fi
  case "$style" in
    per-skill|folder)
      # Scan every entry, not only current Skill names: renamed/deleted Skills
      # leave dangling links that must still be recognized as installer-owned.
      local link resolved
      for link in "$target"/* "$target"/.[!.]* "$target"/..?*; do
        [[ -L "$link" ]] || continue
        resolved="$(readlink "$link" 2>/dev/null || true)"
        if [[ "$style" == "folder" ]]; then
          case "$resolved" in
            */marketplace/plugins/understand-anything) remove_managed_link "$link" ;;
            *) ;;
          esac
        else
          case "$resolved" in
            */marketplace/plugins/understand-anything/skills/*) remove_managed_link "$link" ;;
            *) ;;
          esac
        fi
      done
      ;;
  esac
}

link_plugin_root() {
  if [[ -L "$PLUGIN_LINK" || -e "$PLUGIN_LINK" ]]; then
    printf '  • %s already exists, leaving as-is\n' "$PLUGIN_LINK"
  else
    ln -s "$PLUGIN_ROOT" "$PLUGIN_LINK"
    printf '  ✓ %s → %s\n' "$PLUGIN_LINK" "$PLUGIN_ROOT"
  fi
}

# Convert an absolute filesystem path to a file URI, percent-encoding UTF-8
# bytes outside the URI path's unreserved set. A slash remains a separator.
file_uri() {
  local path="$1" byte char encoded=""
  while IFS= read -r byte; do
    [[ -z "$byte" ]] && continue
    printf -v char '%b' "\\x$byte"
    if [[ "$byte" == "2f" || "$char" =~ ^[A-Za-z0-9._~-]$ ]]; then
      encoded+="$char"
    else
      encoded+="%${byte^^}"
    fi
  done < <(printf '%s' "$path" | LC_ALL=C od -An -v -tx1 | tr ' ' '\\n' | sed '/^$/d')
  printf 'file://%s\\n' "$encoded"
}

sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  else
    printf 'A SHA-256 utility (sha256sum or shasum) is required for Kiro config ownership checks.\n' >&2
    return 1
  fi
}

cmd_install() {
  local id="$1"
  local row target style
  row="$(resolve_platform "$id")"
  target="$(resolve_skills_target "$id" "$(printf '%s\n' "$row" | cut -d'|' -f2)")"
  style="$(printf '%s\n' "$row" | cut -d'|' -f3)"

  clone_or_update
  if ! resolve_plugin_root; then
    printf 'Plugin directory not found under %s or %s/source\n' "$REPO_DIR" "$REPO_DIR" >&2
    exit 1
  fi
  printf -- '→ Linking skills for %s (%s → %s)\n' "$id" "$style" "$target"
  link_skills "$target" "$style"
  printf -- '→ Linking universal plugin root\n'
  link_plugin_root

  if [[ "$id" == "kiro" ]]; then
    printf -- '→ Creating Kiro agent configuration\n'
    mkdir -p "$HOME/.kiro/agents"
    local plugin_root="$PLUGIN_ROOT"

    # Build the "resources" list dynamically from the agent definitions in the
    # repo so it never drifts as agents are added or removed. Deterministic
    # order via LC_ALL=C sort; no external deps (no jq) so it runs anywhere.
    local resources="" agent_md
    while IFS= read -r agent_md; do
      [[ -n "$agent_md" ]] || continue
      [[ -n "$resources" ]] && resources+=$',\n'
      resources+="    \"$(file_uri "$agent_md")\""
    done < <(find "$plugin_root/agents" -maxdepth 1 -type f -name '*.md' | LC_ALL=C sort)

    local agent_json="$HOME/.kiro/agents/understand.json"
    local agent_marker="$agent_json.understand-anything.sha256"
    if [[ -L "$agent_json" ]]; then
      printf 'Refusing to replace a Kiro agent configuration symlink: %s\n' "$agent_json" >&2
      exit 1
    elif [[ -e "$agent_json" ]]; then
      if [[ ! -f "$agent_json" ]] || [[ -L "$agent_marker" ]] || [[ ! -f "$agent_marker" ]] || [[ "$(cat "$agent_marker")" != "$(sha256_file "$agent_json")" ]]; then
        printf 'Refusing to overwrite an existing Kiro agent configuration not owned by this installer: %s\n' "$agent_json" >&2
        exit 1
      fi
    elif [[ -e "$agent_marker" || -L "$agent_marker" ]]; then
      printf 'Refusing to overwrite an existing Kiro ownership marker without its configuration: %s\n' "$agent_marker" >&2
      exit 1
    fi
    local agent_tmp="$agent_json.tmp.$$"
    cat > "$agent_tmp" <<KIROEOF
{
  "name": "understand",
  "description": "Analyze codebase into interactive knowledge graph — Understand Anything",
  "prompt": "$(file_uri "$plugin_root/skills/understand/SKILL.md")",
  "tools": ["read", "write", "shell", "grep", "glob", "code", "subagent"],
  "resources": [
$resources
  ]
}
KIROEOF
    mv -f "$agent_tmp" "$agent_json"
    sha256_file "$agent_json" > "$agent_marker"
    printf '  ✓ %s\n' "$agent_json"
  fi

  printf '\n✓ Installed Understand-Anything for %s\n' "$id"
  printf '  Restart your CLI or IDE to pick up the skills.\n'
  if [[ "$id" == "codex" ]]; then
    printf '\n  Tip: Codex invokes skills with $ instead of / — type $understand, not /understand.\n'
  fi
  if [[ "$id" == "vscode" ]]; then
    printf '\n  Tip: to install the full plugin in VS Code, run Chat: Install Plugin from Source\n'
    printf '       and select the repository root in this checkout.\n'
  fi
  if [[ "$id" == "kiro" ]]; then
    printf '\n  Usage: kiro-cli chat --agent understand "Analyze this project"\n'
  fi
  if [[ "$id" == "devin" ]]; then
    printf '\n  Tip: for auto-update hooks and the namespaced /understand-anything:* skills,\n'
    printf '       install as a Devin plugin instead:\n'
    printf '       devin plugins install EQ-LABS-TECH/understand-anything#marketplace/plugins/understand-anything\n'
  fi
}

cmd_uninstall() {
  local id="$1"
  local row target style
  row="$(resolve_platform "$id")"
  target="$(resolve_skills_target "$id" "$(printf '%s\n' "$row" | cut -d'|' -f2)")"
  style="$(printf '%s\n' "$row" | cut -d'|' -f3)"

  resolve_plugin_root || true
  printf -- '→ Removing skill links for %s\n' "$id"
  unlink_skills "$target" "$style"
  if [[ "$id" == "kiro" ]]; then
    local agent_json="$HOME/.kiro/agents/understand.json"
    local agent_marker="$agent_json.understand-anything.sha256"
    if [[ -L "$agent_json" || -L "$agent_marker" ]]; then
      printf '  • Kiro agent config or ownership marker is a symlink; leaving both untouched.\n' >&2
    elif [[ -f "$agent_json" && -f "$agent_marker" ]]; then
      if [[ "$(cat "$agent_marker")" == "$(sha256_file "$agent_json")" ]]; then
        rm -f "$agent_json" "$agent_marker"
        printf '  ✓ removed installer-managed %s\n' "$agent_json"
      else
        printf '  • Kiro agent config was modified; leaving it untouched: %s\n' "$agent_json"
      fi
    elif [[ -e "$agent_json" ]]; then
      printf '  • Kiro agent config is not marked as installer-managed; leaving it untouched: %s\n' "$agent_json"
    fi
  fi
  if [[ "${UA_FORCE_UNINSTALL_SHARED:-0}" == "1" && -L "$PLUGIN_LINK" ]]; then
    remove_managed_link "$PLUGIN_LINK"
  else
    printf '  • Keeping the universal plugin-root link; set UA_FORCE_UNINSTALL_SHARED=1 to remove shared links.\n'
  fi
  if [[ -d "$REPO_DIR" ]]; then
    printf '\nThe checkout at %s was kept (other platforms may still use it).\n' "$REPO_DIR"
    printf 'To remove it: rm -rf "%s"\n' "$REPO_DIR"
  fi
}

cmd_update() {
  if [[ ! -d "$REPO_DIR/.git" ]]; then
    printf 'No installation found at %s. Run install first.\n' "$REPO_DIR" >&2
    exit 1
  fi
  git -C "$REPO_DIR" pull --ff-only
  printf '✓ Updated.\n'
}

usage() {
  cat <<USAGE
Understand-Anything installer

Usage:
  install.sh [<platform>]            Install for <platform> (or prompt if omitted)
  install.sh --update                Pull latest changes (skills update through symlinks)
  install.sh --uninstall <platform>  Remove links for <platform>
  install.sh --help

Supported platforms:
$(platform_ids | sed 's/^/  - /')

Environment:
  UA_REPO_URL  Override clone URL (default: official repo)
  UA_DIR         Override clone destination (default: \$HOME/.understand-anything/repo)
  UA_SKILLS_DIR  Override the selected platform skills directory
  KIMI_CODE_HOME Kimi data root; installer uses its skills/ directory
USAGE
}

main() {
  case "${1:-}" in
    -h|--help)
      usage
      ;;
    --update)
      cmd_update
      ;;
    --uninstall)
      shift
      if [[ -z "${1:-}" ]]; then
        printf '%s\n' '--uninstall requires a platform argument' >&2
        usage >&2
        exit 1
      fi
      cmd_uninstall "$1"
      ;;
    "")
      local id
      id="$(prompt_platform)"
      cmd_install "$id"
      ;;
    -*)
      printf 'Unknown option: %s\n' "$1" >&2
      usage >&2
      exit 1
      ;;
    *)
      cmd_install "$1"
      ;;
  esac
}

main "$@"
