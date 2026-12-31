# Satir satir verilen metni Windows'un kendi Turkce sesine okutur, her satiri ayri WAV yapar. Internet kullanmaz.
param([string]$Metin, [string]$Klasor)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$ses = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -eq 'tr-TR' } | Select-Object -First 1
if (-not $ses) { exit 3 }
$okuyan = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$okuyan.Voice = $ses
$bekle = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
$no = 0
foreach ($satir in [IO.File]::ReadAllLines($Metin, [Text.Encoding]::UTF8)) {
  $gorev = $bekle.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($okuyan.SynthesizeTextToStreamAsync($satir)))
  $gorev.Wait()
  $akis = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($gorev.Result)
  $dosya = [IO.File]::Create((Join-Path $Klasor "$no.wav"))
  $akis.CopyTo($dosya); $dosya.Close(); $no++
}
