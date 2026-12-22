$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
Add-Type -AssemblyName System.Speech
$voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$wave = [IO.MemoryStream]::new()
try {
    $installed = $voice.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'en-US' } | Select-Object -First 1
    if (!$installed) { exit 3 }
    # Use the installed default voice. Explicit SelectVoice is rejected in
    # some restricted desktop profiles even though the same voice is visible.
    $voice.Rate = if ($request.rate -eq 0.8) { -2 } else { 0 }
    $voice.SetOutputToWaveStream($wave)
    $voice.Speak([string]$request.text)
    $voice.SetOutputToNull()
    $bytes = $wave.ToArray()
    $output = [Console]::OpenStandardOutput()
    $output.Write($bytes, 0, $bytes.Length)
    $output.Flush()
} finally {
    $voice.Dispose()
    $wave.Dispose()
}
