<#
.SYNOPSIS
  Push local Apps Script code to Google and redeploy the existing web app.

.DESCRIPTION
  Run this after editing files in apps-script/. It does two things:
    1. clasp push   - uploads the files to the Apps Script project
    2. clasp deploy - publishes a new version to the SAME deployment ID,
                      so your site's /exec URL keeps working

  The deployment ID is read from .deployment-id (create it with
  Set-DeploymentId below), so you never have to remember it.

.EXAMPLE
  .\clasp-sync.ps1
  .\clasp-sync.ps1 -Message "add search endpoint"
#>
param(
  [string]$Message = "update from GitHub repo",
  [string]$SetDeploymentId
)

$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
if (-not $here) { $here = Split-Path -Parent $MyInvocation.MyCommand.Path }
# This script lives in the project root (l\d), next to package.json and .clasp.json.
$root = $here
$idFile = Join-Path $here ".deployment-id"

if (-not (Get-Command clasp -ErrorAction SilentlyContinue)) {
  throw "clasp is not installed. Run: npm install -g @google/clasp"
}

# One-time: remember the deployment ID so later runs need no arguments.
if ($SetDeploymentId) {
  if ($SetDeploymentId -notmatch '^[A-Za-z0-9_-]{20,}$') {
    throw "That does not look like a deployment ID: $SetDeploymentId"
  }
  Set-Content -Path $idFile -Value $SetDeploymentId.Trim() -NoNewline -Encoding ascii
  Write-Host "Saved deployment ID to $idFile" -ForegroundColor Green
  Write-Host "Tip: get it from the /exec URL in api.js or 'clasp list-deployments'."
  return
}

$projectFile = Join-Path $root ".clasp.json"
if (-not (Test-Path $projectFile)) {
  throw "No .clasp.json found in $root. Run: clasp clone <SCRIPT_ID> --rootDir apps-script"
}

if (-not (Test-Path $idFile)) {
  throw "No .deployment-id file. Create it once with: .\clasp-sync.ps1 -SetDeploymentId <ID>"
}

$deploymentId = (Get-Content $idFile -Raw).Trim()
if (-not $deploymentId) { throw ".deployment-id is empty." }

Write-Host "1/2  Pushing files to Apps Script..." -ForegroundColor Cyan
Push-Location $root
try {
  clasp push --force
  if ($LASTEXITCODE -ne 0) { throw "clasp push failed (exit $LASTEXITCODE)" }

  Write-Host "2/2  Redeploying $deploymentId ..." -ForegroundColor Cyan
  clasp deploy --deploymentId $deploymentId --description $Message
  if ($LASTEXITCODE -ne 0) { throw "clasp deploy failed (exit $LASTEXITCODE)" }
}
finally {
  Pop-Location
}

Write-Host "Done. The existing /exec URL now serves the new code." -ForegroundColor Green
