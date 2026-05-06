# Copies project/frontend to frontend at repo root (Windows PowerShell)
$src = Join-Path $PSScriptRoot '..\project\frontend' -Resolve
$dst = Join-Path $PSScriptRoot '..\frontend' -Resolve
Write-Output "Source: $src"
Write-Output "Destination: $dst"
if (-not (Test-Path $src)) {
    Write-Error "Source folder does not exist: $src"
    exit 1
}
if (Test-Path $dst) {
    Write-Output "Destination exists. Removing: $dst"
    Remove-Item -LiteralPath $dst -Recurse -Force
}
Write-Output "Copying..."
Copy-Item -Path $src -Destination $dst -Recurse -Force
Write-Output "Copy complete."
