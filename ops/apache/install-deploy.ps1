#Requires -Version 5.1
# Instala/configura Apache, gera TLS local, faz deploy do Vite e abre o HTML de teste.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Project = 'C:\Projetos\ERP-TemDeTudo'
$Apache  = 'C:\Apache24'
$Ops     = Join-Path $Project 'ops\apache'
$Dist    = Join-Path $Project 'frontend\dist'
$SpringStatic = Join-Path $Project 'backend\target\classes\static'
$Log = Join-Path $Ops 'install-deploy.log'

function Log([string]$m) {
  $line = '{0} {1}' -f (Get-Date -Format 's'), $m
  Add-Content -Path $Log -Value $line -Encoding UTF8
  Write-Host $line
}

function PortFree([int]$port) {
  $c = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  return -not [bool]$c
}

New-Item -ItemType Directory -Force -Path $Ops | Out-Null
Log 'START'

# Portas ERP: 8088/8443 por padrao (httpd.conf ja tem Listen 80; evita conflito/admin).
# Se ocupadas, sobe para 9080/9443.
$httpPort = 8088
$httpsPort = 8443
if (-not (PortFree $httpPort)) {
  $httpPort = 9080
  Log "8088 ocupada - HTTP fallback -> $httpPort"
}
if (-not (PortFree $httpsPort)) {
  $httpsPort = 9443
  Log "8443 ocupada - HTTPS fallback -> $httpsPort"
}
Log "Usando HTTP $httpPort e HTTPS $httpsPort"

# Certificado autoassinado via openssl (sem store LocalMachine)
$sslDir = Join-Path $Apache 'conf\ssl'
New-Item -ItemType Directory -Force -Path $sslDir | Out-Null
$crt = Join-Path $sslDir 'erp-local.crt'
$key = Join-Path $sslDir 'erp-local.key'
$openssl = Join-Path $Apache 'bin\openssl.exe'
if (-not (Test-Path $openssl)) {
  $openssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
}
if (-not (Test-Path $openssl)) {
  throw 'openssl.exe nao encontrado (Apache bin ou Git)'
}
if (-not ((Test-Path $crt) -and (Test-Path $key))) {
  Log 'Gerando certificado TLS local (openssl)'
  $cnf = Join-Path $sslDir 'erp-openssl.cnf'
  @(
    '[req]',
    'default_bits = 2048',
    'prompt = no',
    'default_md = sha256',
    'distinguished_name = dn',
    'x509_extensions = v3_req',
    '[dn]',
    'CN = localhost',
    'O = ERP Tem de Tudo',
    'C = BR',
    '[v3_req]',
    'subjectAltName = @alt',
    'keyUsage = digitalSignature, keyEncipherment',
    'extendedKeyUsage = serverAuth',
    '[alt]',
    'DNS.1 = localhost',
    'IP.1 = 127.0.0.1'
  ) | Set-Content -Path $cnf -Encoding ASCII
  & $openssl req -x509 -nodes -days 825 -newkey rsa:2048 -keyout $key -out $crt -config $cnf
  if ($LASTEXITCODE -ne 0) { throw 'openssl req falhou' }
}

# erp-ports.conf (ASCII)
$portsLines = @(
  'Define ERP_ROOT "C:/Projetos/ERP-TemDeTudo/frontend/dist"',
  "Define ERP_HTTP_PORT $httpPort",
  "Define ERP_HTTPS_PORT $httpsPort",
  "Listen $httpPort",
  "Listen $httpsPort"
)
$portsPath = Join-Path $Ops 'erp-ports.conf'
$portsLines | Set-Content -Path $portsPath -Encoding ASCII
Copy-Item $portsPath (Join-Path $Apache 'conf\erp-ports.conf') -Force
Copy-Item (Join-Path $Ops 'erp-vhost.conf') (Join-Path $Apache 'conf\erp-vhost.conf') -Force
Log "Portas gravadas HTTP=$httpPort HTTPS=$httpsPort"

# Ajustar httpd.conf
$httpdConf = Join-Path $Apache 'conf\httpd.conf'
$conf = Get-Content $httpdConf -Raw
$modules = @(
  'socache_shmcb_module modules/mod_socache_shmcb.so',
  'ssl_module modules/mod_ssl.so',
  'headers_module modules/mod_headers.so',
  'rewrite_module modules/mod_rewrite.so',
  'proxy_module modules/mod_proxy.so',
  'proxy_http_module modules/mod_proxy_http.so',
  'proxy_wstunnel_module modules/mod_proxy_wstunnel.so'
)
foreach ($m in $modules) {
  $name = ($m -split ' ')[0]
  if ($conf -match "(?m)^#\s*LoadModule\s+$name\s+") {
    $conf = [regex]::Replace($conf, "(?m)^#\s*LoadModule\s+$name\s+.+", "LoadModule $m")
  } elseif ($conf -notmatch "(?m)^LoadModule\s+$name\s+") {
    $conf += "`r`nLoadModule $m`r`n"
  }
}
if ($conf -notmatch 'Include conf/erp-ports.conf') {
  $conf += "`r`nInclude conf/erp-ports.conf`r`nInclude conf/erp-vhost.conf`r`n"
}
# Nao mexe no Listen 80 padrao; ERP escuta so nas portas do erp-ports.conf
if ($conf -match '(?m)^Include\s+conf/extra/httpd-ssl\.conf') {
  $conf = [regex]::Replace($conf, '(?m)^Include\s+conf/extra/httpd-ssl\.conf', '# Include conf/extra/httpd-ssl.conf  # ERP usa erp-vhost')
}
if ($conf -match '(?m)^Include\s+conf/extra/proxy-html\.conf' -and $conf -notmatch '(?m)^LoadModule\s+proxy_html_module') {
  $conf = [regex]::Replace($conf, '(?m)^Include\s+conf/extra/proxy-html\.conf', '# Include conf/extra/proxy-html.conf')
}
Set-Content -Path $httpdConf -Value $conf -Encoding ASCII
Log 'httpd.conf atualizado'

# Deploy frontend -> Spring static + htdocs/erp
if (-not (Test-Path (Join-Path $Dist 'index.html'))) {
  throw "Build ausente: $Dist\index.html"
}
New-Item -ItemType Directory -Force -Path $SpringStatic | Out-Null
robocopy $Dist $SpringStatic /MIR /NFL /NDL /NJH /NJS /nc /ns /np | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy Spring falhou: $LASTEXITCODE" }
$htdocs = Join-Path $Apache 'htdocs\erp'
New-Item -ItemType Directory -Force -Path $htdocs | Out-Null
robocopy $Dist $htdocs /MIR /NFL /NDL /NJH /NJS /nc /ns /np | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy htdocs falhou: $LASTEXITCODE" }
Log 'Deploy Spring static + htdocs/erp OK'

# Empacota perfil desktop (JAR com SPA)
Push-Location (Join-Path $Project 'backend')
try {
  & .\mvnw.cmd -Pdesktop -DskipTests package
  if ($LASTEXITCODE -ne 0) { throw "Maven -Pdesktop falhou: $LASTEXITCODE" }
  Log 'Maven -Pdesktop package OK'
} finally {
  Pop-Location
}

# Testar config e iniciar Apache
$httpd = Join-Path $Apache 'bin\httpd.exe'
& $httpd -t
if ($LASTEXITCODE -ne 0) { throw 'httpd -t falhou' }

Get-Process httpd -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1

$svc = Get-Service Apache2.4 -ErrorAction SilentlyContinue
if ($svc) {
  & $httpd -k restart
  Log 'Apache service restart'
} else {
  try {
    & $httpd -k install
    Start-Service Apache2.4 -ErrorAction Stop
    Log 'Apache service installed+started'
  } catch {
    Log ('service install falhou - start detached: ' + $_.Exception.Message)
    Start-Process -FilePath $httpd -WorkingDirectory (Join-Path $Apache 'bin') -WindowStyle Hidden
  }
}
Start-Sleep -Seconds 2

$baseHttp = if ($httpPort -eq 80) { 'http://127.0.0.1' } else { "http://127.0.0.1:$httpPort" }
$baseHttps = if ($httpsPort -eq 443) { 'https://127.0.0.1' } else { "https://127.0.0.1:$httpsPort" }

try {
  $r = Invoke-WebRequest -Uri ($baseHttp + '/') -UseBasicParsing -TimeoutSec 10
  Log ('HTTP / => ' + $r.StatusCode)
} catch { Log ('HTTP / fail: ' + $_.Exception.Message) }

try {
  $r = Invoke-WebRequest -Uri ($baseHttp + '/api/') -UseBasicParsing -TimeoutSec 10
  Log ('HTTP /api/ => ' + $r.StatusCode)
} catch { Log ('HTTP /api fail: ' + $_.Exception.Message) }

try {
  add-type @"
using System.Net;
using System.Security.Cryptography.X509Certificates;
public class TrustAll : ICertificatePolicy {
  public bool CheckValidationResult(ServicePoint s, X509Certificate c, WebRequest r, int p) { return true; }
}
"@
  [System.Net.ServicePointManager]::CertificatePolicy = New-Object TrustAll
  $r = Invoke-WebRequest -Uri ($baseHttps + '/') -UseBasicParsing -TimeoutSec 10
  Log ('HTTPS / => ' + $r.StatusCode)
} catch { Log ('HTTPS / fail: ' + $_.Exception.Message) }

$testeUrl = $baseHttp + '/teste.html'
Log ('Abrindo ' + $testeUrl)
Start-Process $testeUrl

@(
  'ERP Apache',
  ('HTTP  ' + $baseHttp + '/'),
  ('HTTPS ' + $baseHttps + '/'),
  ('Teste ' + $testeUrl),
  ('API   ' + $baseHttp + '/api/'),
  ('WS    ws://127.0.0.1:' + $httpPort + '/ws/')
) | Set-Content -Path (Join-Path $Ops 'URLS.txt') -Encoding UTF8

Log 'DONE'
Write-Output ('OK HTTP=' + $baseHttp + ' HTTPS=' + $baseHttps + ' TEST=' + $testeUrl)
