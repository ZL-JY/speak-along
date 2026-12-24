param(
    [string] $SdkRoot = $env:ANDROID_HOME,
    [string] $JavaHome = $env:JAVA_HOME,
    [string] $AndroidJar,
    [string] $BuildTools,
    [string] $ReleaseKeystore,
    [string] $ReleaseStorePass = $env:SPEAK_RELEASE_STORE_PASS,
    [string] $ReleaseKeyAlias = 'speakalong',
    [string] $ReleaseKeyPass = $env:SPEAK_RELEASE_KEY_PASS,
    [switch] $WithRecording,
    [string] $OutputDirectory = (Join-Path $PSScriptRoot 'dist')
)

$ErrorActionPreference = 'Stop'
if (!$SdkRoot) { $SdkRoot = $env:ANDROID_SDK_ROOT }
if (!$SdkRoot) { $SdkRoot = Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
if (!$AndroidJar) { $AndroidJar = Join-Path $SdkRoot 'platforms/android-35/android.jar' }
if (!$BuildTools) { $BuildTools = Join-Path $SdkRoot 'build-tools/35.0.0' }
$executableSuffix = if ([IO.Path]::DirectorySeparatorChar -eq '\') { '.exe' } else { '' }

function Get-JdkTool([string] $name) {
    $executable = "$name$executableSuffix"
    if ($JavaHome) { return (Join-Path $JavaHome "bin/$executable") }
    return (Get-Command $executable -ErrorAction Stop).Source
}

function Run-Tool([string] $file, [string[]] $arguments) {
    & $file @arguments
    if ($LASTEXITCODE -ne 0) { throw "$(Split-Path $file -Leaf) failed with exit code $LASTEXITCODE." }
}

$java = Get-JdkTool 'java'
$javac = Get-JdkTool 'javac'
$keytool = Get-JdkTool 'keytool'
$aapt2 = Join-Path $BuildTools "aapt2$executableSuffix"
$d8 = Join-Path $BuildTools 'lib/d8.jar'
$apksigner = Join-Path $BuildTools 'lib/apksigner.jar'
$zipalign = Join-Path $BuildTools "zipalign$executableSuffix"
foreach ($file in @($java, $javac, $keytool, $AndroidJar, $aapt2, $d8, $apksigner, $zipalign)) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing required build file: $file" }
}

$build = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'build'))
$dist = [IO.Path]::GetFullPath($OutputDirectory)
$tempRoot = (Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).ProviderPath.TrimEnd('\')
$stage = Join-Path $tempRoot ('speak-apk-' + [guid]::NewGuid().ToString('N').Substring(0, 12))
$project = Join-Path $stage 'android'
$classes = Join-Path $stage 'classes'
$dex = Join-Path $stage 'dex'
New-Item -ItemType Directory -Path $classes, $dex, $build, $dist -Force | Out-Null
$delivery = Join-Path $dist ((Split-Path $stage -Leaf) + '.apk')

try {
    # AAPT2 on Windows fails to open some paths containing non-ASCII letters.
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'android') -Destination $project -Recurse
    $manifestPath = Join-Path $project 'AndroidManifest.xml'
    if ($WithRecording) {
        [xml] $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding utf8
        $androidNamespace = 'http://schemas.android.com/apk/res/android'
        $manifest.DocumentElement.SetAttribute('package', 'com.speakalong.practice.recording')
        $application = $manifest.DocumentElement.SelectSingleNode('application')
        $application.SetAttribute('label', $androidNamespace, '开口练 · 录音版') | Out-Null
        $activity = $application.SelectSingleNode('activity')
        $activity.SetAttribute('name', $androidNamespace, 'com.speakalong.practice.MainActivity') | Out-Null
        # Chromium WebView needs both permissions to open an audio input.
        foreach ($permissionName in @('android.permission.RECORD_AUDIO', 'android.permission.MODIFY_AUDIO_SETTINGS')) {
            $permission = $manifest.CreateElement('uses-permission')
            $permission.SetAttribute('name', $androidNamespace, $permissionName) | Out-Null
            $manifest.DocumentElement.InsertBefore($permission, $application) | Out-Null
        }
        $feature = $manifest.CreateElement('uses-feature')
        $feature.SetAttribute('name', $androidNamespace, 'android.hardware.microphone') | Out-Null
        $feature.SetAttribute('required', $androidNamespace, 'false') | Out-Null
        $manifest.DocumentElement.InsertBefore($feature, $application) | Out-Null
        $manifest.Save($manifestPath)
    }
    $resources = Join-Path $stage 'resources.zip'
    $raw = Join-Path $stage 'raw.apk'
    $aligned = Join-Path $stage 'aligned.apk'
    $signed = Join-Path $stage 'signed.apk'
    $keystore = Join-Path $build 'local-debug.jks'
    $storePass = 'android'
    $keyAlias = 'androiddebugkey'
    $keyPass = 'android'
    if ($ReleaseKeystore) {
        $keystore = [IO.Path]::GetFullPath($ReleaseKeystore)
        if (!(Test-Path -LiteralPath $keystore -PathType Leaf)) { throw "Missing release keystore: $keystore" }
        if (!$ReleaseStorePass) { throw 'ReleaseStorePass (or SPEAK_RELEASE_STORE_PASS) is required.' }
        $storePass = $ReleaseStorePass
        $keyAlias = $ReleaseKeyAlias
        $keyPass = if ($ReleaseKeyPass) { $ReleaseKeyPass } else { $ReleaseStorePass }
    }
    $apkName = if ($WithRecording) { 'speak-along-recording.apk' } else { 'speak-along.apk' }
    $output = Join-Path $dist $apkName

    if (!$ReleaseKeystore -and !(Test-Path -LiteralPath $keystore)) {
        Run-Tool $keytool @('-genkeypair', '-keystore', $keystore, '-storetype', 'PKCS12',
            '-storepass', $storePass, '-alias', $keyAlias, '-keyalg', 'RSA', '-keysize', '2048',
            '-validity', '10000', '-dname', 'CN=Android Debug, O=Android, C=US')
    }

    Run-Tool $aapt2 @('compile', '--dir', (Join-Path $project 'res'), '-o', $resources)
    Run-Tool $aapt2 @('link', '-o', $raw, '-I', $AndroidJar,
        '--manifest', $manifestPath, '-A', (Join-Path $project 'assets'), $resources)

    $sources = Get-ChildItem -LiteralPath (Join-Path $project 'src') -Filter '*.java' -File -Recurse
    Run-Tool $javac (@('-encoding', 'UTF-8', '--release', '8', '-classpath', $AndroidJar, '-d', $classes) + @($sources.FullName))
    $bytecode = Get-ChildItem -LiteralPath $classes -Filter '*.class' -File -Recurse
    Run-Tool $java (@('-cp', $d8, 'com.android.tools.r8.D8', '--lib', $AndroidJar,
        '--min-api', '26', '--output', $dex) + @($bytecode.FullName))

    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::Open($raw, [IO.Compression.ZipArchiveMode]::Update)
    try {
        # Windows AAPT2 can write backslashes into nested asset names. Android opens them using ZIP paths.
        $windowsEntries = @($archive.Entries | Where-Object { $_.FullName.Contains('\') })
        foreach ($entry in $windowsEntries) {
            $zipPath = $entry.FullName.Replace('\', '/')
            if ($archive.GetEntry($zipPath)) { throw "Duplicate APK entry: $zipPath" }
            $normalized = $archive.CreateEntry($zipPath, [IO.Compression.CompressionLevel]::Optimal)
            $inputStream = $entry.Open()
            try {
                $outputStream = $normalized.Open()
                try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose() }
            } finally { $inputStream.Dispose() }
            $entry.Delete()
        }
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, (Join-Path $dex 'classes.dex'), 'classes.dex') | Out-Null
    } finally { $archive.Dispose() }

    Run-Tool $zipalign @('-f', '4', $raw, $aligned)
    Run-Tool $java @('-jar', $apksigner, 'sign', '--ks', $keystore, '--ks-pass', "pass:$storePass",
        '--ks-key-alias', $keyAlias, '--key-pass', "pass:$keyPass", '--out', $signed, $aligned)
    Run-Tool $java @('-jar', $apksigner, 'verify', '--verbose', $signed)
    Run-Tool $zipalign @('-c', '4', $signed)
    # Create the deliverable in the project so it inherits project permissions and encryption settings.
    [IO.File]::WriteAllBytes($delivery, [IO.File]::ReadAllBytes($signed))
    Move-Item -LiteralPath $delivery -Destination $output -Force
    Get-Item -LiteralPath $output | Select-Object FullName, Length
} finally {
    if (Test-Path -LiteralPath $delivery) { Remove-Item -LiteralPath $delivery -Force }
    $resolvedStage = (Resolve-Path -LiteralPath $stage).ProviderPath
    $expectedPrefix = Join-Path $tempRoot 'speak-apk-'
    if ($resolvedStage.StartsWith($expectedPrefix, [StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item -LiteralPath $resolvedStage -Recurse -Force
    }
}
