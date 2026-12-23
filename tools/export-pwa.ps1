param(
    [string] $Destination = (Join-Path $PSScriptRoot '..\dist\pwa')
)

$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot '..\android\assets'
$destination = [IO.Path]::GetFullPath($Destination)
$distRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\dist'))

if (!$destination.StartsWith($distRoot, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to write outside dist/: $destination"
}
if (Test-Path -LiteralPath $destination) {
    Remove-Item -LiteralPath $destination -Recurse -Force
}
New-Item -ItemType Directory -Path $destination -Force | Out-Null
Copy-Item (Join-Path $source '*') $destination -Recurse -Force
Set-Content -LiteralPath (Join-Path $destination '.nojekyll') -Value '' -NoNewline

$files = Get-ChildItem -LiteralPath $destination -Recurse -File
$bytes = ($files | Measure-Object Length -Sum).Sum
Write-Output ("PWA exported to {0}: {1} files, {2:N1} MB" -f $destination, $files.Count, ($bytes / 1MB))
