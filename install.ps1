<#
.SYNOPSIS
  Understand-Anything installer for Windows (PowerShell).

.DESCRIPTION
  Clones the repo and creates skill symlinks/junctions for the chosen platform.

.EXAMPLE
  ./install.ps1                       # prompt for platform
  ./install.ps1 codex                 # install for codex
  ./install.ps1 -Update               # pull latest changes
  ./install.ps1 -Uninstall codex      # remove links for codex
#>

param(
    [Parameter(Position = 0)]
    [string]$Platform,
    [switch]$Update,
    [string]$Uninstall,
    [switch]$Help
)

$ErrorActionPreference = 'Stop'

$RepoUrl    = if ($env:UA_REPO_URL) { $env:UA_REPO_URL } else { 'https://github.com/EQ-LABS-TECH/understand-anything.git' }
$RepoDir    = if ($env:UA_DIR)      { $env:UA_DIR }      else { Join-Path $HOME '.understand-anything\repo' }
$PluginLink = Join-Path $HOME '.understand-anything-plugin'
$script:PluginRoot = $null

# Resolve relative overrides once so link targets remain stable across
# installation and uninstallation from different working directories.
$RepoDir = [System.IO.Path]::GetFullPath($RepoDir)
if ($env:UA_SKILLS_DIR) {
    $env:UA_SKILLS_DIR = [System.IO.Path]::GetFullPath($env:UA_SKILLS_DIR)
}

# Platform table - Target = skills directory; Style = "per-skill" | "folder"
$Platforms = [ordered]@{
    gemini      = @{ Target = (Join-Path $HOME '.agents\skills');             Style = 'per-skill' }
    grok        = @{ Target = (Join-Path $HOME '.agents\skills');             Style = 'per-skill' }
    codex       = @{ Target = (Join-Path $HOME '.agents\skills');             Style = 'per-skill' }
    opencode    = @{ Target = (Join-Path $HOME '.agents\skills');             Style = 'per-skill' }
    pi          = @{ Target = (Join-Path $HOME '.agents\skills');             Style = 'per-skill' }
    openclaw    = @{ Target = (Join-Path $HOME '.openclaw\skills');           Style = 'folder' }
    antigravity = @{ Target = (Join-Path $HOME '.gemini\config\skills'); Style = 'folder' }
    vibe        = @{ Target = (Join-Path $HOME '.vibe\skills');               Style = 'per-skill' }
    vscode      = @{ Target = (Join-Path $HOME '.copilot\skills');            Style = 'per-skill' }
    hermes      = @{ Target = (Join-Path $HOME '.hermes\skills');             Style = 'folder' }
    cline       = @{ Target = (Join-Path $HOME '.cline\skills');              Style = 'folder' }
    kimi        = @{ Target = (Join-Path $HOME '.kimi-code\skills');          Style = 'folder' }
    trae        = @{ Target = (Join-Path $HOME '.trae\skills');               Style = 'per-skill' }
    'trae-cn'     = @{ Target = (Join-Path $HOME '.trae-cn\skills');             Style = 'per-skill' }
    nanobot     = @{ Target = (Join-Path $HOME '.nanobot\workspace\skills');  Style = 'per-skill' }
    kiro        = @{ Target = (Join-Path $HOME '.kiro\skills');               Style = 'per-skill' }
    devin       = @{ Target = (Join-Path $HOME '.agents\skills');              Style = 'per-skill' }
}

function Show-Usage {
    @"
Understand-Anything installer (Windows)

Usage:
  install.ps1 [<platform>]                Install for <platform> (or prompt if omitted)
  install.ps1 -Update                     Pull latest changes
  install.ps1 -Uninstall <platform>       Remove links for <platform>
  install.ps1 -Help

Supported platforms:
$($Platforms.Keys -join ', ')

Environment:
  UA_REPO_URL   Override clone URL
  UA_DIR        Override clone destination (default: %USERPROFILE%\.understand-anything\repo)
  UA_FORCE_UNINSTALL_SHARED=1  Also remove shared Agent Skills and plugin-root links
  UA_SKILLS_DIR Override the selected platform skills directory
  KIMI_CODE_HOME Kimi data root; installer uses its skills\ directory
"@
}

function Resolve-Platform([string]$Id) {
    if (-not $Platforms.Contains($Id)) {
        Write-Error "Unknown platform: $Id. Supported: $($Platforms.Keys -join ', ')"
    }
    return $Platforms[$Id]
}

function Resolve-DefaultSkillsTarget([string]$Id, [string]$DefaultTarget) {
    if ($Id -eq 'kimi' -and $env:KIMI_CODE_HOME) {
        return (Join-Path $env:KIMI_CODE_HOME 'skills')
    }
    return $DefaultTarget
}

function Resolve-SkillsTarget([string]$Id, [string]$DefaultTarget) {
    if ($env:UA_SKILLS_DIR) { return $env:UA_SKILLS_DIR }
    return (Resolve-DefaultSkillsTarget $Id $DefaultTarget)
}

function Read-PlatformChoice {
    $ids = @($Platforms.Keys)
    Write-Information -InformationAction Continue 'Which platform are you installing for?'
    for ($i = 0; $i -lt $ids.Count; $i++) {
        Write-Information -InformationAction Continue ("  {0}) {1}" -f ($i + 1), $ids[$i])
    }
    $choice = Read-Host ("Choose [1-{0}]" -f $ids.Count)
    $n = 0
    if (-not [int]::TryParse($choice, [ref]$n) -or $n -lt 1 -or $n -gt $ids.Count) {
        Write-Error "Invalid choice: $choice"
    }
    return $ids[$n - 1]
}

function Resolve-PluginRoot {
    $candidates = @(
        (Join-Path $RepoDir 'marketplace\plugins\understand-anything'),
        (Join-Path $RepoDir 'source\marketplace\plugins\understand-anything')
    )
    foreach ($candidate in $candidates) {
        if ((Test-Path (Join-Path $candidate 'skills')) -and (Test-Path (Join-Path $candidate 'agents'))) {
            $script:PluginRoot = $candidate
            return $true
        }
    }
    return $false
}

function Get-SkillsRoot {
    $root = if ($script:PluginRoot) { $script:PluginRoot } else { Join-Path $RepoDir 'marketplace\plugins\understand-anything' }
    Join-Path $root 'skills'
}

function Sync-Repository {
    if (Test-Path (Join-Path $RepoDir '.git')) {
        Write-Information -InformationAction Continue "-> Updating existing checkout at $RepoDir"
        git -C $RepoDir pull --ff-only
    } else {
        Write-Information -InformationAction Continue "-> Cloning $RepoUrl -> $RepoDir"
        $parent = Split-Path -Parent $RepoDir
        if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Path $parent | Out-Null }
        git clone $RepoUrl $RepoDir
    }
}

function Get-SkillName {
    $root = Get-SkillsRoot
    if (-not (Test-Path $root)) { Write-Error "Skills directory not found: $root" }
    Get-ChildItem -Path $root -Directory | Select-Object -ExpandProperty Name
}

function Get-ReparseItem([string]$Path) {
    # Test-Path follows links and can return false for a dangling symlink.
    # Get-Item -Force can still expose the link object itself.
    try {
        $item = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
        if ($item.LinkType -eq 'Junction' -or $item.LinkType -eq 'SymbolicLink') {
            return $item
        }
    } catch {
        Write-Verbose "Unable to inspect reparse point at '$Path': $($_.Exception.Message)"
    }
    return $null
}

function Test-IsReparse([string]$Path) {
    return ($null -ne (Get-ReparseItem $Path))
}

function Test-ManagedPluginLink([string]$Path) {
    $item = Get-ReparseItem $Path
    if ($null -eq $item) { return $false }
    $linkTarget = @($item.Target) -join ''
    if ([string]::IsNullOrWhiteSpace($linkTarget)) { return $false }

    $linkParent = Split-Path -Parent $Path
    try {
        $targetCandidate = if ([System.IO.Path]::IsPathRooted($linkTarget)) {
            $linkTarget
        } else {
            Join-Path $linkParent $linkTarget
        }
        # Existing targets are physically resolved to reject paths escaping
        # through junctions. Dangling targets use normalized lexical paths.
        $targetFullPath = [System.IO.Path]::GetFullPath($targetCandidate).TrimEnd([char[]]@('\', '/'))
        if (Test-Path -LiteralPath $targetCandidate) {
            $targetFullPath = (Resolve-Path -LiteralPath $targetCandidate -ErrorAction Stop).ProviderPath.TrimEnd([char[]]@('\', '/'))
        }
        $managedRoots = @(
            (Join-Path $RepoDir 'marketplace\plugins\understand-anything'),
            (Join-Path $RepoDir 'source\marketplace\plugins\understand-anything')
        ) | ForEach-Object {
            $rootPath = [System.IO.Path]::GetFullPath($_)
            if (Test-Path -LiteralPath $_) {
                $rootPath = (Resolve-Path -LiteralPath $_ -ErrorAction Stop).ProviderPath
            }
            $rootPath.TrimEnd([char[]]@('\', '/'))
        }
        foreach ($root in $managedRoots) {
            if ($targetFullPath.Equals($root, [System.StringComparison]::OrdinalIgnoreCase) -or
                $targetFullPath.StartsWith($root + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase) -or
                $targetFullPath.StartsWith($root + [System.IO.Path]::AltDirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
                return $true
            }
        }
    } catch {
        return $false
    }
    return $false
}

function Remove-Reparse {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param([string]$Path)
    $item = Get-ReparseItem $Path
    if ($null -ne $item) {
        if (Test-ManagedPluginLink $Path) {
            if ($PSCmdlet.ShouldProcess($Path, 'Remove installer-managed junction/symlink')) {
                $item.Delete()
                return $true
            }
            return $false
        }
        Write-Warning "Leaving unrelated junction/symlink untouched: $Path"
        return $false
    }
    if (-not (Test-Path -LiteralPath $Path)) { return $false }
    Write-Warning "Refusing to delete $Path - it is a real file/directory, not a junction/symlink."
    return $false
}

function New-Junction {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param([string]$LinkPath, [string]$TargetPath)
    $item = Get-ReparseItem $LinkPath
    if ($null -ne $item) {
        $existingTarget = @($item.Target) -join ''
        $expectedTarget = [System.IO.Path]::GetFullPath($TargetPath)
        if ([System.IO.Path]::GetFullPath($existingTarget) -eq $expectedTarget) {
            return
        }
        if (-not (Test-ManagedPluginLink $LinkPath)) {
            Write-Error "Refusing to replace unrelated junction/symlink at $LinkPath -> $existingTarget"
        }
        if (-not $PSCmdlet.ShouldProcess($LinkPath, 'Replace installer-managed junction/symlink')) { return }
        $item.Delete()
    } elseif (Test-Path -LiteralPath $LinkPath) {
        Write-Error "Refusing to overwrite $LinkPath - it is a real file/directory, not a junction. Move or remove it first."
    }
    if ($PSCmdlet.ShouldProcess($LinkPath, "Create junction to $TargetPath")) {
        New-Item -ItemType Junction -Path $LinkPath -Target $TargetPath | Out-Null
    }
}

function New-SkillLink {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param([string]$Target, [string]$Style)
    $root = Get-SkillsRoot
    if (-not $PSCmdlet.ShouldProcess($Target, "Create $Style skill links")) { return }
    if (-not (Test-Path $Target)) { New-Item -ItemType Directory -Path $Target | Out-Null }

    switch ($Style) {
        'per-skill' {
            foreach ($skill in Get-SkillName) {
                $link = Join-Path $Target $skill
                $src  = Join-Path $root $skill
                New-Junction $link $src -Confirm:$false
                Write-Information -InformationAction Continue "  OK $link -> $src"
            }
        }
        'folder' {
            $link = Join-Path $Target 'understand-anything'
            New-Junction $link $root -Confirm:$false
            Write-Information -InformationAction Continue "  OK $link -> $root"
        }
        default { Write-Error "Unknown style: $Style" }
    }
}

function Test-SharedSkillsTarget([string]$Target) {
    try {
        $targetFull = (Resolve-Path -LiteralPath $Target -ErrorAction Stop).ProviderPath
        $matchCount = 0
        foreach ($id in $Platforms.Keys) {
            $candidate = Resolve-SkillsTarget $id $Platforms[$id].Target
            if (Test-Path -LiteralPath $candidate) {
                $candidateFull = (Resolve-Path -LiteralPath $candidate -ErrorAction Stop).ProviderPath
                if ($candidateFull.Equals($targetFull, [System.StringComparison]::OrdinalIgnoreCase)) { $matchCount++ }
            }
        }
        return ($matchCount -gt 1)
    } catch {
        return $true
    }
}

function Remove-SkillLink {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param([string]$Target, [string]$Style)
    if (-not (Test-Path $Target)) { return }
    if (-not $PSCmdlet.ShouldProcess($Target, "Remove $Style skill links")) { return }
    if ((Test-SharedSkillsTarget $Target) -and $env:UA_FORCE_UNINSTALL_SHARED -ne '1') {
        Write-Warning "$Target is shared by multiple platforms; keeping its links. Set UA_FORCE_UNINSTALL_SHARED=1 to remove them."
        return
    }
    if ($Style -notin @('per-skill', 'folder')) { throw "Unknown link style: $Style" }

    # Scan all links, including names no longer present in the checkout.
    # Resolve ownership independently of whether the link destination exists.
    Get-ChildItem -LiteralPath $Target -Force | ForEach-Object {
        if ($_.LinkType -ne 'Junction' -and $_.LinkType -ne 'SymbolicLink') { return }
        $linkTarget = @($_.Target) -join ''
        if ($Style -eq 'folder') {
            $isExpectedTarget = $linkTarget -match 'marketplace[\\/]+plugins[\\/]+understand-anything[\\/]*$'
        } else {
            $isExpectedTarget = $linkTarget -match 'marketplace[\\/]+plugins[\\/]+understand-anything[\\/]+skills[\\/]+'
        }
        if ($isExpectedTarget -and (Test-ManagedPluginLink $_.FullName)) {
            Remove-Reparse $_.FullName -Confirm:$false | Out-Null
        }
    }
}

function New-PluginRootLink {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param()
    if ((Get-ReparseItem $PluginLink) -or (Test-Path -LiteralPath $PluginLink)) {
        Write-Information -InformationAction Continue "  * $PluginLink already exists, leaving as-is"
    } else {
        $src = $script:PluginRoot
        if ($PSCmdlet.ShouldProcess($PluginLink, "Create junction to $src")) {
            New-Item -ItemType Junction -Path $PluginLink -Target $src | Out-Null
        }
        Write-Information -InformationAction Continue "  OK $PluginLink -> $src"
    }
}

function ConvertTo-FileUri([string]$Path) {
    # System.Uri applies correct escaping for spaces, reserved and Unicode
    # characters while preserving Windows drive and UNC file URI semantics.
    $fullPath = [System.IO.Path]::GetFullPath($Path)
    return ([System.Uri]::new($fullPath)).AbsoluteUri
}

function Get-FileSha256([string]$Path) {
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Test-Python310Available {
    $candidates = @(
        [pscustomobject]@{ Name = 'py'; Prefix = @('-3') },
        [pscustomobject]@{ Name = 'python'; Prefix = @() },
        [pscustomobject]@{ Name = 'python3'; Prefix = @() }
    )
    foreach ($candidate in $candidates) {
        if (-not (Get-Command -Name $candidate.Name -ErrorAction SilentlyContinue)) { continue }
        $invokeArgs = @($candidate.Prefix) + @('--version')
        try {
            $versionText = & $candidate.Name @invokeArgs 2>$null
            if ($LASTEXITCODE -ne 0 -or "$versionText" -notmatch 'Python\s+(\d+)\.(\d+)') { continue }
            $major = [int]$Matches[1]
            $minor = [int]$Matches[2]
            if ($major -gt 3 -or ($major -eq 3 -and $minor -ge 10)) { return $true }
        } catch {
            continue
        }
    }
    return $false
}

function Install-Platform {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param([string]$Id)
    $cfg = Resolve-Platform $Id
    if (-not $PSCmdlet.ShouldProcess("Platform $Id", 'Install Understand-Anything')) { return }
    Sync-Repository
    if (-not (Resolve-PluginRoot)) { Write-Error "Plugin directory not found under $RepoDir or $RepoDir\source" }
    $target = Resolve-SkillsTarget $Id $cfg.Target
    Write-Information -InformationAction Continue "-> Linking skills for $Id ($($cfg.Style) -> $target)"
    New-SkillLink $target $cfg.Style -Confirm:$false
    Write-Information -InformationAction Continue '-> Linking universal plugin root'
    New-PluginRootLink -Confirm:$false

    if ($Id -eq 'kiro') {
        Write-Information -InformationAction Continue '-> Creating Kiro agent configuration'
        $agentsDir = Join-Path $HOME '.kiro\agents'
        if (-not (Test-Path $agentsDir)) { New-Item -ItemType Directory -Path $agentsDir | Out-Null }
        $pluginRoot = $script:PluginRoot

        # Build the "resources" list dynamically from the agent definitions in
        # the repo so it never drifts as agents are added or removed.
        $resources = @(
            Get-ChildItem -Path (Join-Path $pluginRoot 'agents') -Filter '*.md' -File |
                Sort-Object Name |
                ForEach-Object { ConvertTo-FileUri $_.FullName }
        )
        $agent = [ordered]@{
            name        = 'understand'
            description = 'Analyze codebase into interactive knowledge graph - Understand Anything'
            prompt      = ConvertTo-FileUri (Join-Path $pluginRoot 'skills\understand\SKILL.md')
            tools       = @('read', 'write', 'shell', 'grep', 'glob', 'code', 'subagent')
            resources   = $resources
        }
        $agentJson = Join-Path $agentsDir 'understand.json'
        $agentMarker = "$agentJson.understand-anything.sha256"
        if ((Get-ReparseItem $agentJson) -or (Get-ReparseItem $agentMarker)) {
            Write-Error "Refusing to replace a Kiro agent configuration or ownership marker symlink."
        }
        if (Test-Path -LiteralPath $agentJson) {
            $agentItem = Get-Item -LiteralPath $agentJson -Force
            if ($agentItem.PSIsContainer -or -not (Test-Path -LiteralPath $agentMarker) -or
                (Get-Item -LiteralPath $agentMarker -Force).PSIsContainer -or
                (Get-Content -LiteralPath $agentMarker -Raw).Trim() -ne (Get-FileSha256 $agentJson)) {
                Write-Error "Refusing to overwrite an existing Kiro agent configuration not owned by this installer: $agentJson"
            }
        } elseif (Test-Path -LiteralPath $agentMarker) {
            Write-Error "Refusing to overwrite an existing Kiro ownership marker without its configuration: $agentMarker"
        }
        $agentTemp = "$agentJson.tmp-$PID"
        # WriteAllText emits UTF-8 without a BOM on every PowerShell version.
        [System.IO.File]::WriteAllText($agentTemp, ($agent | ConvertTo-Json -Depth 5))
        Move-Item -LiteralPath $agentTemp -Destination $agentJson -Force
        [System.IO.File]::WriteAllText($agentMarker, (Get-FileSha256 $agentJson))
        Write-Information -InformationAction Continue "  OK $agentJson"
    }

    Write-Information -InformationAction Continue "`nOK Installed Understand-Anything for $Id"
    Write-Information -InformationAction Continue '  Restart your CLI or IDE to pick up the skills.'
    if (-not (Test-Python310Available)) {
        Write-Warning 'Python 3.10+ was not detected. The understand-domain and understand-knowledge Skills require Python 3.10+; their runner checks py -3, python, and python3 when invoked.'
    }
    if ($Id -eq 'codex') {
        Write-Information -InformationAction Continue "`n  Tip: Codex invokes skills with `$ instead of / - type `$understand, not /understand."
    }
    if ($Id -eq 'vscode') {
        Write-Information -InformationAction Continue "`n  Tip: to install the full plugin in VS Code, run Chat: Install Plugin from Source"
        Write-Information -InformationAction Continue '       and select the repository root in this checkout.'
    }
    if ($Id -eq 'kiro') {
        Write-Information -InformationAction Continue "`n  Usage: kiro-cli chat --agent understand `"Analyze this project`""
    }
    if ($Id -eq 'devin') {
        Write-Information -InformationAction Continue "`n  Tip: for auto-update hooks and the namespaced /understand-anything:* skills,"
        Write-Information -InformationAction Continue '       install as a Devin plugin instead:'
        Write-Information -InformationAction Continue '       devin plugins install EQ-LABS-TECH/understand-anything#marketplace/plugins/understand-anything'
    }
}

function Uninstall-Platform {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param([string]$Id)
    $cfg = Resolve-Platform $Id
    if (-not $PSCmdlet.ShouldProcess("Platform $Id", 'Uninstall Understand-Anything')) { return }
    Resolve-PluginRoot | Out-Null
    Write-Information -InformationAction Continue "-> Removing skill links for $Id"
    $target = Resolve-SkillsTarget $Id $cfg.Target
    Remove-SkillLink $target $cfg.Style -Confirm:$false
    if ($Id -eq 'kiro') {
        $agentJson = Join-Path $HOME '.kiro\agents\understand.json'
        $agentMarker = "$agentJson.understand-anything.sha256"
        if ((Get-ReparseItem $agentJson) -or (Get-ReparseItem $agentMarker)) {
            Write-Warning 'Kiro agent config or ownership marker is a symlink; leaving both untouched.'
        } elseif ((Test-Path -LiteralPath $agentJson) -and (Test-Path -LiteralPath $agentMarker)) {
            $agentItem = Get-Item -LiteralPath $agentJson -Force
            $markerItem = Get-Item -LiteralPath $agentMarker -Force
            if (-not $agentItem.PSIsContainer -and -not $markerItem.PSIsContainer -and
                (Get-Content -LiteralPath $agentMarker -Raw).Trim() -eq (Get-FileSha256 $agentJson)) {
                Remove-Item -LiteralPath $agentJson, $agentMarker -Force
                Write-Information -InformationAction Continue "  OK removed installer-managed $agentJson"
            } else {
                Write-Warning "Kiro agent config or ownership marker is not an intact installer-managed file; leaving it untouched: $agentJson"
            }
        } elseif (Test-Path -LiteralPath $agentJson) {
            Write-Warning "Kiro agent config is not marked as installer-managed; leaving it untouched: $agentJson"
        }
    }
    if ($env:UA_FORCE_UNINSTALL_SHARED -eq '1') {
        if (Remove-Reparse $PluginLink -Confirm:$false) { Write-Information -InformationAction Continue "  OK removed $PluginLink" }
    } else {
        Write-Warning "Keeping the universal plugin-root link. Set UA_FORCE_UNINSTALL_SHARED=1 to remove shared links."
    }
    if (Test-Path $RepoDir) {
        Write-Information -InformationAction Continue "`nThe checkout at $RepoDir was kept (other platforms may still use it)."
        Write-Information -InformationAction Continue "To remove it: Remove-Item -Recurse -Force '$RepoDir'"
    }
}

function Update-Repository {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param()
    if (-not (Test-Path (Join-Path $RepoDir '.git'))) {
        Write-Error "No installation found at $RepoDir. Run install first."
    }
    if ($PSCmdlet.ShouldProcess($RepoDir, 'Update repository from remote')) {
        git -C $RepoDir pull --ff-only
    }
    Write-Information -InformationAction Continue 'OK Updated.'
}

if ($Help) { Show-Usage; return }
if ($Update) { Update-Repository; return }
if ($Uninstall) { Uninstall-Platform $Uninstall; return }

if (-not $Platform) { $Platform = Read-PlatformChoice }
Install-Platform $Platform

        } else {
            $isExpectedTarget = $linkTarget -match 'marketplace[\\/]+plugins[\\/]+understand-anything[\\/]+skills[\\/]+'
        }
        if ($isExpectedTarget -and (Test-ManagedPluginLink $_.FullName)) {
            Remove-Reparse $_.FullName -Confirm:$false | Out-Null
        }
    }
}

function New-PluginRootLink {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param()
    if ((Get-ReparseItem $PluginLink) -or (Test-Path -LiteralPath $PluginLink)) {
        Write-Information -InformationAction Continue "  * $PluginLink already exists, leaving as-is"
    } else {
        $src = $script:PluginRoot
        if ($PSCmdlet.ShouldProcess($PluginLink, "Create junction to $src")) {
            New-Item -ItemType Junction -Path $PluginLink -Target $src | Out-Null
        }
        Write-Information -InformationAction Continue "  OK $PluginLink -> $src"
    }
}

function ConvertTo-FileUri([string]$Path) {
    # System.Uri applies correct escaping for spaces, reserved and Unicode
    # characters while preserving Windows drive and UNC file URI semantics.
    $fullPath = [System.IO.Path]::GetFullPath($Path)
    return ([System.Uri]::new($fullPath)).AbsoluteUri
}

function Get-FileSha256([string]$Path) {
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Test-Python310Available {
    $candidates = @(
        [pscustomobject]@{ Name = 'py'; Prefix = @('-3') },
        [pscustomobject]@{ Name = 'python'; Prefix = @() },
        [pscustomobject]@{ Name = 'python3'; Prefix = @() }
    )
    foreach ($candidate in $candidates) {
        if (-not (Get-Command -Name $candidate.Name -ErrorAction SilentlyContinue)) { continue }
        $invokeArgs = @($candidate.Prefix) + @('--version')
        try {
            $versionText = & $candidate.Name @invokeArgs 2>$null
            if ($LASTEXITCODE -ne 0 -or "$versionText" -notmatch 'Python\s+(\d+)\.(\d+)') { continue }
            $major = [int]$Matches[1]
            $minor = [int]$Matches[2]
            if ($major -gt 3 -or ($major -eq 3 -and $minor -ge 10)) { return $true }
        } catch {
            continue
        }
    }
    return $false
}

function Install-Platform {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param([string]$Id)
    $cfg = Resolve-Platform $Id
    if (-not $PSCmdlet.ShouldProcess("Platform $Id", 'Install Understand-Anything')) { return }
    Sync-Repository
    if (-not (Resolve-PluginRoot)) { Write-Error "Plugin directory not found under $RepoDir or $RepoDir\source" }
    $target = Resolve-SkillsTarget $Id $cfg.Target
    Write-Information -InformationAction Continue "-> Linking skills for $Id ($($cfg.Style) -> $target)"
    New-SkillLink $target $cfg.Style -Confirm:$false
    Write-Information -InformationAction Continue '-> Linking universal plugin root'
    New-PluginRootLink -Confirm:$false

    if ($Id -eq 'kiro') {
        Write-Information -InformationAction Continue '-> Creating Kiro agent configuration'
        $agentsDir = Join-Path $HOME '.kiro\agents'
        if (-not (Test-Path $agentsDir)) { New-Item -ItemType Directory -Path $agentsDir | Out-Null }
        $pluginRoot = $script:PluginRoot

        # Build the "resources" list dynamically from the agent definitions in
        # the repo so it never drifts as agents are added or removed.
        $resources = @(
            Get-ChildItem -Path (Join-Path $pluginRoot 'agents') -Filter '*.md' -File |
                Sort-Object Name |
                ForEach-Object { ConvertTo-FileUri $_.FullName }
        )
        $agent = [ordered]@{
            name        = 'understand'
            description = 'Analyze codebase into interactive knowledge graph - Understand Anything'
            prompt      = ConvertTo-FileUri (Join-Path $pluginRoot 'skills\understand\SKILL.md')
            tools       = @('read', 'write', 'shell', 'grep', 'glob', 'code', 'subagent')
            resources   = $resources
        }
        $agentJson = Join-Path $agentsDir 'understand.json'
        $agentMarker = "$agentJson.understand-anything.sha256"
        if ((Get-ReparseItem $agentJson) -or (Get-ReparseItem $agentMarker)) {
            Write-Error "Refusing to replace a Kiro agent configuration or ownership marker symlink."
        }
        if (Test-Path -LiteralPath $agentJson) {
            $agentItem = Get-Item -LiteralPath $agentJson -Force
            if ($agentItem.PSIsContainer -or -not (Test-Path -LiteralPath $agentMarker) -or
                (Get-Item -LiteralPath $agentMarker -Force).PSIsContainer -or
                (Get-Content -LiteralPath $agentMarker -Raw).Trim() -ne (Get-FileSha256 $agentJson)) {
                Write-Error "Refusing to overwrite an existing Kiro agent configuration not owned by this installer: $agentJson"
            }
        } elseif (Test-Path -LiteralPath $agentMarker) {
            Write-Error "Refusing to overwrite an existing Kiro ownership marker without its configuration: $agentMarker"
        }
        $agentTemp = "$agentJson.tmp-$PID"
        # WriteAllText emits UTF-8 without a BOM on every PowerShell version.
        [System.IO.File]::WriteAllText($agentTemp, ($agent | ConvertTo-Json -Depth 5))
        Move-Item -LiteralPath $agentTemp -Destination $agentJson -Force
        [System.IO.File]::WriteAllText($agentMarker, (Get-FileSha256 $agentJson))
        Write-Information -InformationAction Continue "  OK $agentJson"
    }

    Write-Information -InformationAction Continue "`nOK Installed Understand-Anything for $Id"
    Write-Information -InformationAction Continue '  Restart your CLI or IDE to pick up the skills.'
    if (-not (Test-Python310Available)) {
        Write-Warning 'Python 3.10+ was not detected. The understand-domain and understand-knowledge Skills require Python 3.10+; their runner checks py -3, python, and python3 when invoked.'
    }
    if ($Id -eq 'codex') {
        Write-Information -InformationAction Continue "`n  Tip: Codex invokes skills with `$ instead of / - type `$understand, not /understand."
    }
    if ($Id -eq 'vscode') {
        Write-Information -InformationAction Continue "`n  Tip: to install the full plugin in VS Code, run Chat: Install Plugin from Source"
        Write-Information -InformationAction Continue '       and select the repository root in this checkout.'
    }
    if ($Id -eq 'kiro') {
        Write-Information -InformationAction Continue "`n  Usage: kiro-cli chat --agent understand `"Analyze this project`""
    }
    if ($Id -eq 'devin') {
        Write-Information -InformationAction Continue "`n  Tip: for auto-update hooks and the namespaced /understand-anything:* skills,"
        Write-Information -InformationAction Continue '       install as a Devin plugin instead:'
        Write-Information -InformationAction Continue '       devin plugins install EQ-LABS-TECH/understand-anything#marketplace/plugins/understand-anything'
    }
}

function Uninstall-Platform {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param([string]$Id)
    $cfg = Resolve-Platform $Id
    if (-not $PSCmdlet.ShouldProcess("Platform $Id", 'Uninstall Understand-Anything')) { return }
    Resolve-PluginRoot | Out-Null
    Write-Information -InformationAction Continue "-> Removing skill links for $Id"
    $target = Resolve-SkillsTarget $Id $cfg.Target
    Remove-SkillLink $target $cfg.Style -Confirm:$false
    if ($Id -eq 'kiro') {
        $agentJson = Join-Path $HOME '.kiro\agents\understand.json'
        $agentMarker = "$agentJson.understand-anything.sha256"
        if ((Get-ReparseItem $agentJson) -or (Get-ReparseItem $agentMarker)) {
            Write-Warning 'Kiro agent config or ownership marker is a symlink; leaving both untouched.'
        } elseif ((Test-Path -LiteralPath $agentJson) -and (Test-Path -LiteralPath $agentMarker)) {
            $agentItem = Get-Item -LiteralPath $agentJson -Force
            $markerItem = Get-Item -LiteralPath $agentMarker -Force
            if (-not $agentItem.PSIsContainer -and -not $markerItem.PSIsContainer -and
                (Get-Content -LiteralPath $agentMarker -Raw).Trim() -eq (Get-FileSha256 $agentJson)) {
                Remove-Item -LiteralPath $agentJson, $agentMarker -Force
                Write-Information -InformationAction Continue "  OK removed installer-managed $agentJson"
            } else {
                Write-Warning "Kiro agent config or ownership marker is not an intact installer-managed file; leaving it untouched: $agentJson"
            }
        } elseif (Test-Path -LiteralPath $agentJson) {
            Write-Warning "Kiro agent config is not marked as installer-managed; leaving it untouched: $agentJson"
        }
    }
    if ($env:UA_FORCE_UNINSTALL_SHARED -eq '1') {
        if (Remove-Reparse $PluginLink -Confirm:$false) { Write-Information -InformationAction Continue "  OK removed $PluginLink" }
    } else {
        Write-Warning "Keeping the universal plugin-root link. Set UA_FORCE_UNINSTALL_SHARED=1 to remove shared links."
    }
    if (Test-Path $RepoDir) {
        Write-Information -InformationAction Continue "`nThe checkout at $RepoDir was kept (other platforms may still use it)."
        Write-Information -InformationAction Continue "To remove it: Remove-Item -Recurse -Force '$RepoDir'"
    }
}

function Update-Repository {
    [CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
    param()
    if (-not (Test-Path (Join-Path $RepoDir '.git'))) {
        Write-Error "No installation found at $RepoDir. Run install first."
    }
    if ($PSCmdlet.ShouldProcess($RepoDir, 'Update repository from remote')) {
        git -C $RepoDir pull --ff-only
    }
    Write-Information -InformationAction Continue 'OK Updated.'
}

if ($Help) { Show-Usage; return }
if ($Update) { Update-Repository; return }
if ($Uninstall) { Uninstall-Platform $Uninstall; return }

if (-not $Platform) { $Platform = Read-PlatformChoice }
Install-Platform $Platform
