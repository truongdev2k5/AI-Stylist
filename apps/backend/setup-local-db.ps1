$ErrorActionPreference = 'Stop'
$psql = Join-Path $env:ProgramFiles 'PostgreSQL\18\bin\psql.exe'
$secure = Read-Host 'PostgreSQL password for postgres (local setup)' -AsSecureString
$credential = [pscredential]::new('postgres', $secure)
$previous = $env:PGPASSWORD
$previousEncoding = $env:PGCLIENTENCODING
try {
    $env:PGCLIENTENCODING = 'UTF8'
    $env:PGPASSWORD = $credential.GetNetworkCredential().Password
    $arguments = @('-X','-w','-h','127.0.0.1','-p','5432','-U','postgres','-d','ai_stylist','-v','ON_ERROR_STOP=1')
    $state = & $psql @arguments -Atc "SELECT CASE WHEN to_regnamespace('ai_stylist') IS NOT NULL THEN 'existing' WHEN EXISTS (SELECT FROM information_schema.tables WHERE table_schema NOT IN ('information_schema','pg_catalog')) THEN 'occupied' ELSE 'empty' END"
    if ($LASTEXITCODE -ne 0) { throw 'Connection failed.' }
    if ($state -eq 'empty') {
        Push-Location -LiteralPath (Join-Path $PSScriptRoot '../../database/migrations')
        try {
            & $psql @arguments -f 'AI-Stylist-PostgreSQL.sql'
        } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw 'Schema initialization failed.' }
    } elseif ($state -ne 'existing') { throw 'Database contains other tables. Check before proceeding.' }
    Push-Location -LiteralPath (Join-Path $PSScriptRoot '../../database/migrations')
    try {
        & $psql @arguments -f '002-wardrobe-order.sql'
        if ($LASTEXITCODE -ne 0) { throw 'Wardrobe order migration failed.' }
    } finally { Pop-Location }
    $url = 'postgresql://postgres:' + [uri]::EscapeDataString($env:PGPASSWORD) + '@127.0.0.1:5432/ai_stylist'
    Push-Location $PSScriptRoot
    try {
        $oldUrl = $env:DATABASE_URL
        try {
            $env:DATABASE_URL = $url
            @'
import {connect} from './src/infrastructure/database/postgres.ts';const {db,close}=connect(process.env.DATABASE_URL);try{const [r]=await db.tx(q=>q("SELECT count(distinct c.table_name)::int tables,count(*)::int cols,(select count(*)::int from pg_constraint where contype='f' and connamespace='ai_stylist'::regnamespace) fks FROM information_schema.columns c JOIN information_schema.tables t USING(table_schema,table_name) WHERE c.table_schema='ai_stylist' AND t.table_type='BASE TABLE'"));if(r.tables!==20||r.cols!==131||r.fks!==23)throw Error('Unexpected schema');console.log('PASS ai_stylist: 20 tables, 131 columns, 23 foreign keys')}finally{await close()}
'@ | node --input-type=module
            if ($LASTEXITCODE -ne 0) { throw 'Backend connection check failed.' }
        } finally { $env:DATABASE_URL = $oldUrl }
        $file = Join-Path $PSScriptRoot '.env'
        $content = [IO.File]::ReadAllText($file)
        if ($content -notmatch '(?m)^DATABASE_URL=') { throw 'Missing DATABASE_URL entry in .env' }
        [IO.File]::WriteAllText($file, [regex]::Replace($content,'(?m)^DATABASE_URL=[^\r\n]*','DATABASE_URL='+$url))
        Write-Host 'Saved apps/backend/.env'
    } finally { Pop-Location }
} finally { $env:PGPASSWORD = $previous; $env:PGCLIENTENCODING = $previousEncoding }
