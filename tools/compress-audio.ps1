param(
    [string] $Ffmpeg = 'ffmpeg'
)

$ErrorActionPreference = 'Stop'
$assets = Join-Path $PSScriptRoot '../android/assets/audio'
$ffmpeg = (Get-Command $Ffmpeg -ErrorAction Stop).Source
$tempRoot = Join-Path ([IO.Path]::GetTempPath()) ('speak-audio-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$input = Join-Path $tempRoot 'input'
$output = Join-Path $tempRoot 'output'
New-Item -ItemType Directory -Path $input, $output -Force | Out-Null

try {
    Copy-Item (Join-Path $assets '*.wav') $input -Force
    $failed = @()
    Get-ChildItem $input -Filter '*.wav' | ForEach-Object {
        $mp3 = Join-Path $output ($_.BaseName + '.mp3')
        & $ffmpeg -y -loglevel error -i $_.FullName -codec:a libmp3lame -b:a 64k -ar 24000 -ac 1 -map_metadata -1 $mp3
        if ($LASTEXITCODE -ne 0 -or !(Test-Path $mp3)) { $failed += $_.Name }
    }
    if ($failed.Count) { throw "MP3 conversion failed: $($failed -join ', ')" }
    Get-ChildItem $output -Filter '*.mp3' | Copy-Item -Destination $assets -Force
    Get-ChildItem $assets -Filter '*.wav' | Remove-Item -Force
    Write-Output "Converted $((Get-ChildItem $assets -Filter '*.mp3').Count) clips to MP3."
} finally {
    if (Test-Path $tempRoot) { Remove-Item $tempRoot -Recurse -Force }
}
