$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$installedExe = Join-Path $env:LOCALAPPDATA "Programs\Edit-PDF\Edit-PDF.exe"
$unpackedExe = Join-Path $repoRoot "frontend\release\win-unpacked\Edit-PDF.exe"
$rootLauncherExe = Join-Path $repoRoot "Edit-PDF.exe"

if (Test-Path $installedExe) {
    $exePath = $installedExe
} elseif (Test-Path $unpackedExe) {
    $exePath = $unpackedExe
} elseif (Test-Path $rootLauncherExe) {
    $exePath = $rootLauncherExe
} else {
    throw "No se encontró Edit-PDF.exe compilado."
}

$iconCandidate = Join-Path $repoRoot "frontend\public\icon.ico"
if (-not (Test-Path $iconCandidate)) {
    $iconCandidate = Join-Path (Split-Path -Parent $exePath) "resources\app\dist\icon.ico"
}
$iconValue = if (Test-Path $iconCandidate) { "$iconCandidate,0" } else { "$exePath,0" }
$openCmd = "`"$exePath`" `"%1`""

function Set-RegDefault([string]$keyPath, [string]$val) {
    if (-not (Test-Path $keyPath)) {
        New-Item -Path $keyPath -Force | Out-Null
    }
    Set-ItemProperty -Path $keyPath -Name "(Default)" -Value $val -Force
}

function Set-RegValue([string]$keyPath, [string]$name, [string]$val) {
    if (-not (Test-Path $keyPath)) {
        New-Item -Path $keyPath -Force | Out-Null
    }
    New-ItemProperty -Path $keyPath -Name $name -Value $val -PropertyType String -Force | Out-Null
}

# 1. ProgID dedicado EditPDF.Document
Set-RegDefault "HKCU:\Software\Classes\EditPDF.Document" "Documento PDF"
Set-RegValue   "HKCU:\Software\Classes\EditPDF.Document" "FriendlyTypeName" "Documento PDF"
Set-RegDefault "HKCU:\Software\Classes\EditPDF.Document\DefaultIcon" $iconValue
Set-RegDefault "HKCU:\Software\Classes\EditPDF.Document\shell\open" "Abrir con Edit-PDF"
Set-RegValue   "HKCU:\Software\Classes\EditPDF.Document\shell\open" "FriendlyAppName" "Edit-PDF"
Set-RegValue   "HKCU:\Software\Classes\EditPDF.Document\shell\open" "Icon" $iconCandidate
Set-RegDefault "HKCU:\Software\Classes\EditPDF.Document\shell\open\command" $openCmd

# 2. Registro de aplicación Edit-PDF.exe (para "Abrir con -> Elegir otra aplicación")
Set-RegValue   "HKCU:\Software\Classes\Applications\Edit-PDF.exe" "FriendlyAppName" "Edit-PDF"
Set-RegDefault "HKCU:\Software\Classes\Applications\Edit-PDF.exe\DefaultIcon" $iconValue
Set-RegValue   "HKCU:\Software\Classes\Applications\Edit-PDF.exe\SupportedTypes" ".pdf" ""
Set-RegValue   "HKCU:\Software\Classes\Applications\Edit-PDF.exe\shell\open" "FriendlyAppName" "Edit-PDF"
Set-RegDefault "HKCU:\Software\Classes\Applications\Edit-PDF.exe\shell\open\command" $openCmd

# 3. Agregar EditPDF.Document a OpenWithProgids de .pdf
Set-RegValue   "HKCU:\Software\Classes\.pdf\OpenWithProgids" "EditPDF.Document" ""

# 4. Registrar capacidades en Aplicaciones predeterminadas de Windows
Set-RegValue   "HKCU:\Software\Clients\Media\Edit-PDF\Capabilities" "ApplicationName" "Edit-PDF"
Set-RegValue   "HKCU:\Software\Clients\Media\Edit-PDF\Capabilities" "ApplicationDescription" "Suite de escritorio para leer, editar, unir, recortar y convertir archivos PDF"
Set-RegValue   "HKCU:\Software\Clients\Media\Edit-PDF\Capabilities\FileAssociations" ".pdf" "EditPDF.Document"
Set-RegValue   "HKCU:\Software\RegisteredApplications" "Edit-PDF" "Software\Clients\Media\Edit-PDF\Capabilities"

# 5. Notificar al Explorador de Windows (SHCNE_ASSOCCHANGED)
$code = @"
using System;
using System.Runtime.InteropServices;
public static class ShellNotify {
    [DllImport("shell32.dll")]
    public static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
}
"@
Add-Type -TypeDefinition $code -ErrorAction SilentlyContinue
[ShellNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)

Write-Output "REGISTERED_OK -> $exePath"
