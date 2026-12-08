$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$webRoot = $root
$dataDir = Join-Path $root 'App_Data'
$dataFile = Join-Path $dataDir 'spots.json'
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add('http://127.0.0.1:5080/')

if (-not (Test-Path (Join-Path $webRoot 'index.html'))) { throw "No encuentro index.html en: $webRoot" }
if (-not (Test-Path $dataDir)) { New-Item -ItemType Directory -Path $dataDir | Out-Null }

function Read-Spots {
    if (-not (Test-Path $dataFile)) { return @() }
    $raw = [System.IO.File]::ReadAllText($dataFile, [System.Text.Encoding]::UTF8)
    if ([string]::IsNullOrWhiteSpace($raw)) { return @() }
    $parsed = ConvertFrom-Json -InputObject $raw
    return @($parsed)
}

function Save-Spots([object[]]$spots) {
    $temp = "$dataFile.tmp"
    if ($spots.Count -eq 0) { $json = '[]' }
    else { $json = ConvertTo-Json -InputObject @($spots) -Depth 8 }
    $utf8NoBom = New-Object -TypeName System.Text.UTF8Encoding -ArgumentList $false
    [System.IO.File]::WriteAllText($temp, $json, $utf8NoBom)
    Move-Item -LiteralPath $temp -Destination $dataFile -Force
}

function Send-Response($context, [int]$status, [string]$contentType, [string]$body) {
    $context.Response.StatusCode = $status
    $context.Response.ContentType = $contentType
    $context.Response.Headers['Cache-Control'] = 'no-store'
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
    $context.Response.ContentLength64 = $bytes.Length
    $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $context.Response.Close()
}

function Send-Json($context, [int]$status, $value) {
    $body = ConvertTo-Json -InputObject $value -Depth 8
    Send-Response $context $status 'application/json; charset=utf-8' $body
}

function Get-ContentType([string]$path) {
    switch ([System.IO.Path]::GetExtension($path).ToLowerInvariant()) {
        '.html' { return 'text/html; charset=utf-8' }
        '.css' { return 'text/css; charset=utf-8' }
        '.js' { return 'application/javascript; charset=utf-8' }
        '.svg' { return 'image/svg+xml' }
        '.png' { return 'image/png' }
        '.ico' { return 'image/x-icon' }
        default { return 'application/octet-stream' }
    }
}

try {
    $listener.Start()
    Write-Host 'GraffSpots está listo en http://127.0.0.1:5080' -ForegroundColor Green
    Write-Host 'Pulsa Ctrl+C para detenerlo.' -ForegroundColor DarkGray
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        try {
            $request = $context.Request
            $path = [Uri]::UnescapeDataString($request.Url.AbsolutePath)

            if ($path -eq '/api/spots' -and $request.HttpMethod -eq 'GET') {
                $spots = @(Read-Spots)
                if ($spots.Count -eq 0) { Send-Response $context 200 'application/json; charset=utf-8' '[]' }
                else { Send-Json $context 200 $spots }
                continue
            }

            if ($path -eq '/api/spots' -and $request.HttpMethod -eq 'POST') {
                $reader = New-Object -TypeName System.IO.StreamReader -ArgumentList $request.InputStream, $request.ContentEncoding
                $body = $reader.ReadToEnd()
                $reader.Dispose()
                $inputSpot = ConvertFrom-Json -InputObject $body
                $name = ([string]$inputSpot.name).Trim()
                $address = ([string]$inputSpot.address).Trim()
                $status = ([string]$inputSpot.status).Trim()
                $type = ([string]$inputSpot.type).Trim()
                $latitude = 0.0
                $longitude = 0.0
                $validLatitude = [double]::TryParse([string]$inputSpot.latitude, [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$latitude)
                $validLongitude = [double]::TryParse([string]$inputSpot.longitude, [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$longitude)
                if (-not $name -or $name.Length -gt 60) { Send-Json $context 400 @{ error = 'El nombre debe tener entre 1 y 60 caracteres.' }; continue }
                if (-not $address -or $address.Length -gt 100) { Send-Json $context 400 @{ error = 'Indica una ubicación de hasta 100 caracteres.' }; continue }
                if ($status -notin @('Libre', 'Activo', 'Oculto')) { Send-Json $context 400 @{ error = 'El estado no es válido.' }; continue }
                if (-not $validLatitude -or -not $validLongitude -or [double]::IsNaN($latitude) -or [double]::IsInfinity($latitude) -or [double]::IsNaN($longitude) -or [double]::IsInfinity($longitude) -or $latitude -lt -90 -or $latitude -gt 90 -or $longitude -lt -180 -or $longitude -gt 180) { Send-Json $context 400 @{ error = 'Las coordenadas no son válidas.' }; continue }
                if (-not $type) { $type = 'Muro' }
                if ($type.Length -gt 30) { $type = $type.Substring(0, 30) }
                $spot = [ordered]@{
                    id = [guid]::NewGuid().ToString()
                    name = $name
                    address = $address
                    status = $status
                    type = $type
                    latitude = $latitude
                    longitude = $longitude
                    createdAt = [DateTimeOffset]::UtcNow.ToString('o')
                }
                $spots = @(Read-Spots)
                $spots = @($spot) + $spots
                Save-Spots $spots
                Send-Json $context 201 $spot
                continue
            }

            if ($path -match '^/api/spots/([0-9a-fA-F-]{36})$' -and $request.HttpMethod -eq 'DELETE') {
                $id = $Matches[1]
                $spots = @(Read-Spots)
                $remaining = @($spots | Where-Object { $_.id -ne $id })
                if ($remaining.Count -eq $spots.Count) { Send-Response $context 404 'text/plain; charset=utf-8' ''; continue }
                Save-Spots $remaining
                Send-Response $context 204 'text/plain; charset=utf-8' ''
                continue
            }

            if ($request.HttpMethod -eq 'GET' -and ($path -eq '/' -or $path -eq '/index.html')) {
                $html = [System.IO.File]::ReadAllText((Join-Path $webRoot 'index.html'), [System.Text.Encoding]::UTF8)
                Send-Response $context 200 'text/html; charset=utf-8' $html
                continue
            }

            Send-Response $context 404 'text/plain; charset=utf-8' 'Not found'
        }
        catch {
            try { Send-Json $context 500 @{ error = $_.Exception.Message } } catch { }
            Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
        }
    }
}
finally {
    if ($listener.IsListening) { $listener.Stop() }
    $listener.Close()
}
