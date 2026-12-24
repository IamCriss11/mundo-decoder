$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-Location -LiteralPath $PSScriptRoot
$runtimeDir = Join-Path $PSScriptRoot '.runtime'
$nodePath = Join-Path $runtimeDir 'node.exe'
try {
    if (-not [Environment]::Is64BitOperatingSystem) {
        throw 'Esta versión necesita Windows de 64 bits.'
    }
    if (-not (Test-Path -LiteralPath $nodePath)) {
        Write-Host 'Preparando Node.js. La primera ejecución necesita conexión a Internet...'
        New-Item -ItemType Directory -Path $runtimeDir -Force | Out-Null
        $index = Invoke-RestMethod 'https://nodejs.org/dist/index.json'
        $release = $index | Where-Object { $_.lts -and $_.version -match '^v24\.' -and $_.files -contains 'win-x64-exe' } | Select-Object -First 1
        if (-not $release) { throw 'No se encontró una versión compatible de Node.js.' }
        $base = 'https://nodejs.org/dist/' + $release.version
        $sums = (Invoke-WebRequest -UseBasicParsing ($base + '/SHASUMS256.txt')).Content
        $match = [regex]::Match($sums, '(?m)^([0-9a-f]{64})\s+win-x64/node.exe\s*$')
        if (-not $match.Success) { throw 'No se pudo verificar la descarga de Node.js.' }
        $download = Join-Path $runtimeDir 'node.download'
        try {
            Invoke-WebRequest -UseBasicParsing ($base + '/win-x64/node.exe') -OutFile $download
            $stream = [System.IO.File]::OpenRead($download)
            $sha256 = [System.Security.Cryptography.SHA256]::Create()
            try {
                $actual = ([System.BitConverter]::ToString($sha256.ComputeHash($stream))).Replace('-', '')
            } finally {
                $sha256.Dispose()
                $stream.Dispose()
            }
            if ($actual -ne $match.Groups[1].Value) { throw 'La verificación de Node.js falló.' }
            Move-Item -LiteralPath $download -Destination $nodePath -Force
        } finally {
            if (Test-Path -LiteralPath $download) { Remove-Item -LiteralPath $download -Force }
        }
    }
    foreach ($name in @('adb.exe', 'AdbWinApi.dll', 'AdbWinUsbApi.dll', 'server.js', 'index.html')) {
        if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $name))) { throw "Falta el archivo $name. Extrae el ZIP completo y vuelve a intentarlo." }
    }
    $env:ADB_PATH = Join-Path $PSScriptRoot 'adb.exe'
    Write-Host 'Iniciando Mundo Decoder. Cierra esta ventana para detenerlo.'
    & $nodePath (Join-Path $PSScriptRoot 'server.js') --administrar
    if ($LASTEXITCODE -ne 0) { throw "El servidor terminó con código $LASTEXITCODE." }
} catch {
    Write-Host ('Error: ' + $_.Exception.Message) -ForegroundColor Red
    Read-Host 'Presiona Enter para cerrar'
    exit 1
}
