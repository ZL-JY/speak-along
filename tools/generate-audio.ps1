param([string] $VoiceName = 'Microsoft Zira Desktop')

$ErrorActionPreference = 'Stop'
$assets = Join-Path $PSScriptRoot '../android/assets'
$source = Get-Content -LiteralPath (Join-Path $assets 'lessons.js') -Raw -Encoding UTF8
if ($source -notmatch '(?s)^window\.speakLessons\s*=\s*(\[.*\]);\s*$') {
    throw 'Expected window.speakLessons to contain a JSON array.'
}
$lessons = $Matches[1] | ConvertFrom-Json
$output = Join-Path $assets 'audio'
New-Item -ItemType Directory -Path $output -Force | Out-Null

Add-Type -AssemblyName System.Speech
$format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(
    16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
    [System.Speech.AudioFormat.AudioChannel]::Mono)
$voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()

function Write-Clip([string] $name, [string] $text) {
    $path = Join-Path $output "$name.wav"
    $voice.SetOutputToWaveFile($path, $format)
    try {
        $voice.Speak($text)
    } finally {
        $voice.SetOutputToNull()
    }

    # Retain 180 ms of digital silence when SAPI pads the end of a clip.
    $bytes = [IO.File]::ReadAllBytes($path)
    $dataChunk = 12
    while ($dataChunk + 8 -le $bytes.Length -and [Text.Encoding]::ASCII.GetString($bytes, $dataChunk, 4) -ne 'data') {
        $chunkSize = [BitConverter]::ToUInt32($bytes, $dataChunk + 4)
        $dataChunk += 8 + $chunkSize + ($chunkSize % 2)
    }

    $dataStart = $dataChunk + 8
    $length = $bytes.Length
    if ($dataStart -le $length -and $dataStart + [BitConverter]::ToUInt32($bytes, $dataChunk + 4) -eq $length) {
        $endOfSpeech = $length
        while ($endOfSpeech -gt $dataStart -and $bytes[$endOfSpeech - 1] -eq 0 -and $bytes[$endOfSpeech - 2] -eq 0) {
            $endOfSpeech -= 2
        }
        $padding = [int]($format.SamplesPerSecond * 0.18) * 2
        $length = [Math]::Min($length, $endOfSpeech + $padding)
        [BitConverter]::GetBytes([int]($length - 8)).CopyTo($bytes, 4)
        [BitConverter]::GetBytes([int]($length - $dataStart)).CopyTo($bytes, $dataChunk + 4)
    }

    $file = [IO.File]::Create($path)
    try {
        $file.Write($bytes, 0, $length)
    } finally {
        $file.Dispose()
    }
}

try {
    $selected = $voice.GetInstalledVoices() | Where-Object {
        $_.Enabled -and $_.VoiceInfo.Name -eq $VoiceName -and $_.VoiceInfo.Culture.Name -eq 'en-US'
    }
    if (!$selected) { throw "The enabled en-US voice '$VoiceName' is required." }
    $voice.SelectVoice($VoiceName)
    foreach ($lesson in $lessons) {
        Write-Clip "$($lesson.id)-full" ($lesson.parts -join ' ')
        for ($index = 0; $index -lt $lesson.parts.Count; $index++) {
            Write-Clip "$($lesson.id)-part-$($index + 1)" $lesson.parts[$index]
        }
    }
    Write-Output "Generated $($lessons.Count) lessons with $VoiceName (en-US)."
} finally {
    $voice.Dispose()
}
