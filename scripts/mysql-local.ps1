$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$server='C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe'
$dir=Join-Path $PWD 'mysql-data'
$init=Join-Path $dir 'bootstrap.sql'
if (!(Test-Path .env)) {
    python -c "import secrets;open('.env','x').writelines(k+'='+secrets.token_urlsafe(24)+'\n' for k in ['SECRET_KEY','DB_PASSWORD','DEMO_PASSWORD'])"
}
if (!(Test-Path $dir)) {
    $pw=((Get-Content .env | Where-Object {$_ -match '^DB_PASSWORD='}) -split '=',2)[1]
    if ($pw -notmatch '^[A-Za-z0-9_-]{20,}$'){throw 'Invalid DB_PASSWORD'}
    $rootpw=python -c "import secrets;print(secrets.token_urlsafe(32))"
    & $server --no-defaults --initialize-insecure "--datadir=$dir"
    if ($LASTEXITCODE){throw 'Initialization failed'}
    Set-Content -Encoding ascii -Path $init -Value @"
ALTER USER 'root'@'localhost' IDENTIFIED BY '$rootpw';
CREATE DATABASE ttnn CHARACTER SET utf8mb4;
CREATE USER 'ttnn'@'localhost' IDENTIFIED BY '$pw';
GRANT ALL ON ttnn.* TO 'ttnn'@'localhost';
GRANT ALL ON test_ttnn.* TO 'ttnn'@'localhost';
"@
    Set-Content -Encoding ascii -Path "$dir\root.local" -Value $rootpw
}
$argsList=@('--no-defaults',"--datadir=`"$dir`"",'--port=3307','--bind-address=127.0.0.1','--mysqlx=OFF','--secure-file-priv=NULL')
if(Test-Path $init){$argsList+="--init-file=`"$init`""}
$proc=Start-Process -FilePath $server -ArgumentList $argsList -WindowStyle Hidden -PassThru
Start-Sleep -Seconds 5
if($proc.HasExited){throw 'Check mysql-data/*.err or port 3307'}
if(Test-Path $init){Remove-Item -LiteralPath $init}
Write-Output "MySQL 8.4 localhost:3307 PID $($proc.Id)"
