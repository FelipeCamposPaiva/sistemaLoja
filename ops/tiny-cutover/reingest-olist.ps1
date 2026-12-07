#Requires -Version 5.1
<#
.SYNOPSIS
  Reingestão Tiny/Olist → MySQL temdetudo_db (orquestra extract + import + backfill + reconcile).

.EXAMPLE
  .\ops\tiny-cutover\reingest-olist.ps1
  .\ops\tiny-cutover\reingest-olist.ps1 -Backup Olist -Indexes -Views
  .\ops\tiny-cutover\reingest-olist.ps1 -DryRun
  $env:TINY_BACKUP = 'C:\Projetos\ERP-TemDeTudo\Olist\arquivo.zip'
  .\ops\tiny-cutover\reingest-olist.ps1
#>
[CmdletBinding()]
param(
  [string]$Backup = "",
  [string]$ExtractDir = "",
  [switch]$SkipImport,
  [switch]$SkipBackfill,
  [switch]$SkipReconcile,
  [switch]$Indexes,
  [switch]$Views,
  [switch]$IncludeXml,
  [switch]$DryRun,
  [switch]$OnlyContatos
)

$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $Root

$py = Get-Command python -ErrorAction SilentlyContinue
if (-not $py) { $py = Get-Command py -ErrorAction SilentlyContinue }
if (-not $py) { throw "Python não encontrado no PATH." }

$script = Join-Path $Root "ops\tiny-cutover\reingest_olist.py"
$argsList = @($script)

if ($Backup) { $argsList += @("--backup", $Backup) }
elseif ($env:TINY_BACKUP) { $argsList += @("--backup", $env:TINY_BACKUP) }
elseif ($env:OLIST_BACKUP) { $argsList += @("--backup", $env:OLIST_BACKUP) }
else { $argsList += @("--backup", (Join-Path $Root "Olist")) }

if ($ExtractDir) { $argsList += @("--extract-dir", $ExtractDir) }
if ($SkipImport) { $argsList += "--skip-import" }
if ($SkipBackfill) { $argsList += "--skip-backfill" }
if ($SkipReconcile) { $argsList += "--skip-reconcile" }
if ($Indexes) { $argsList += "--indexes" }
if ($Views) { $argsList += "--views" }
if ($IncludeXml) { $argsList += "--include-xml" }
if ($DryRun) { $argsList += "--dry-run" }
if ($OnlyContatos) { $argsList += "--only-contatos" }

Write-Host "reingest-olist → $($py.Source) $($argsList -join ' ')"
& $py.Source @argsList
exit $LASTEXITCODE
