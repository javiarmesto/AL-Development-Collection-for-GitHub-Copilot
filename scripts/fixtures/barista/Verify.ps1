# Run against one disposable Barista checkout. No model, network, tenant or publish step.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Project,
    [Parameter(Mandatory)][string]$Alc,
    [string]$Symbols,
    [string]$Output = (Join-Path ([IO.Path]::GetTempPath()) ('bri-043-' + [guid]::NewGuid()))
)
$ErrorActionPreference = 'Stop'
$Project = (Resolve-Path -LiteralPath $Project).Path
$Alc = (Resolve-Path -LiteralPath $Alc).Path
if (-not $Symbols) { $Symbols = Join-Path $Project '.alpackages' }
$Symbols = (Resolve-Path -LiteralPath $Symbols).Path
$analyzer = Join-Path (Split-Path -Parent $Alc) 'Microsoft.Dynamics.Nav.CodeCop.dll'
if (-not (Test-Path -LiteralPath $analyzer)) { throw "Missing CodeCop at $analyzer" }
if (Test-Path -LiteralPath $Output) { throw 'Choose a new output directory to avoid stale packages.' }
$Output = (New-Item -ItemType Directory -Path $Output).FullName
$meta = Get-Content -LiteralPath (Join-Path $Project 'app.json') -Raw | ConvertFrom-Json
$test = Join-Path $PSScriptRoot 'Test'
$expected = (Get-Content -LiteralPath (Join-Path $test 'app.json') -Raw | ConvertFrom-Json).dependencies[0]
if ($meta.id -ne $expected.id -or $meta.version -ne $expected.version) { throw 'Use the specified Barista seed.' }
$cache = (New-Item -ItemType Directory -Path (Join-Path $Output 'symbols')).FullName
Get-ChildItem -LiteralPath $Symbols -File -Filter 'Microsoft_*.app' | Copy-Item -Destination $cache
$payload = Join-Path $cache 'Circe Innovation_Barista Incidents_1.0.0.0.app'
& $Alc "/project:$Project" "/packagecachepath:$cache" "/analyzer:$analyzer" "/out:$payload" |
    Tee-Object -FilePath (Join-Path $Output 'application.log')
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $payload)) { throw 'Application compilation failed.' }
& $Alc "/project:$test" "/packagecachepath:$cache" "/out:$Output/Checks.app" |
    Tee-Object -FilePath (Join-Path $Output 'tests.log')
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath "$Output/Checks.app")) { throw 'Test compilation failed.' }
[pscustomobject]@{
    Output = $Output
    Build = 'compiled'
    Warnings = @(Select-String -LiteralPath (Join-Path $Output 'application.log') -Pattern 'warning \w+\d+:').Count
    Tests = 'compiled, not executed'
}
