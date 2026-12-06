# Backup MySQL — 20261206

Bancos: `temdetudo_db`, `sakila`, `world`, `cv_word`.

Sem Git LFS. Arquivos grandes foram zipados e, se preciso, divididos em `.zip.partNNN`.

## Juntar partes (PowerShell)

```powershell
$dir = 'backups/mysql/20261206'
$base = 'temdetudo_db.zip'
$out = Join-Path $dir $base
if (Test-Path $out) { Remove-Item $out -Force }
$parts = Get-ChildItem $dir -Filter ($base + '.part*') | Sort-Object Name
$dest = [IO.File]::Create($out)
foreach ($p in $parts) {
  $bytes = [IO.File]::ReadAllBytes($p.FullName)
  $dest.Write($bytes, 0, $bytes.Length)
}
$dest.Close()
```

## Restaurar

```powershell
Expand-Archive backups/mysql/20261206/temdetudo_db.zip -DestinationPath backups/mysql/20261206/_restore -Force
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -uroot -p --default-character-set=utf8mb4 < backups/mysql/20261206/_restore/temdetudo_db.sql
```

Mesmo processo para `sakila`, `world`, `cv_word` (zip unico, sem partes).
