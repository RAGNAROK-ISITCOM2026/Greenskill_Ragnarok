# GreenSkill — préparer le sujet national en une commande (0 token, sans IA).
#
# Utilisation (depuis le dossier greenskill-lab) :
#   powershell -ExecutionPolicy Bypass -File national.ps1 -Source "C:\chemin\vers\app-nationale"
#   powershell -ExecutionPolicy Bypass -File national.ps1                 (code déjà dans sujet_national\)
#   ... ajouter -Ouvrir pour lancer l'interface dans le navigateur
#
# Ce que fait le script :
#   1. copie le code dans sujet_national\ (original, jamais modifié) et sujet_national-corrige\ (pour les corrections),
#      sans node_modules, .git, dist, build ;
#   2. lance sentinelle.py -> livraison\rapport-national-avant.json et interface\public\rapport.json ;
#   3. affiche le résumé (par fiche, fichiers les plus touchés) et la phrase à donner à Claude ;
#   4. reconstruit l'interface (si ses dépendances sont installées) et, avec -Ouvrir, l'ouvre.
# Licence MIT.
param(
    [string]$Source = "",
    [switch]$Ouvrir,
    [switch]$SansInterface
)
$ErrorActionPreference = "Stop"
$racine = $PSScriptRoot
Set-Location $racine
$original = Join-Path $racine "sujet_national"
$corrige = Join-Path $racine "sujet_national-corrige"
$sentinelle = Join-Path $racine ".claude\skills\greenskill-analyser\sentinelle.py"

function Titre($texte) { Write-Host ""; Write-Host "== $texte" -ForegroundColor Green }

# Python qui fonctionne vraiment (sous Windows, « python3 » peut être un raccourci vers le Microsoft Store)
$python = $null
foreach ($p in @("python", "py", "python3")) {
    if (Get-Command $p -ErrorAction SilentlyContinue) {
        & $p -c "import sys" 2>$null
        if ($LASTEXITCODE -eq 0) { $python = $p; break }
    }
}
if (-not $python) { Write-Host "Python introuvable : installez Python 3.10 ou plus." -ForegroundColor Red; exit 1 }

# 1. Copie du code
if ($Source) {
    if (-not (Test-Path $Source)) { Write-Host "Dossier source introuvable : $Source" -ForegroundColor Red; exit 1 }
    Titre "1. Copie du code national"
    foreach ($cible in @($original, $corrige)) {
        if (Test-Path $cible) {
            Write-Host "$cible existe déjà : non écrasé (supprimez-le pour recopier)." -ForegroundColor Yellow
            continue
        }
        robocopy $Source $cible /E /XD node_modules .git dist build .next out coverage .angular /NFL /NDL /NJH /NJS /NP | Out-Null
        if ($LASTEXITCODE -ge 8) { Write-Host "Échec de la copie vers $cible" -ForegroundColor Red; exit 1 }
        Write-Host "Copié : $cible"
    }
} elseif (-not (Test-Path $original)) {
    Write-Host "Aucun code : donnez -Source <dossier de l'app nationale>, ou copiez-le dans $original" -ForegroundColor Red
    exit 1
}

# 2. Repérage sans IA
Titre "2. Repérage sans IA (sentinelle.py, 0 token)"
$rapportAvant = Join-Path $racine "livraison\rapport-national-avant.json"
& $python $sentinelle $original --json $rapportAvant
if ($LASTEXITCODE -ne 0) { Write-Host "sentinelle.py a échoué" -ForegroundColor Red; exit 1 }
Copy-Item $rapportAvant (Join-Path $racine "interface\public\rapport.json") -Force

# 3. Résumé
Titre "3. Résumé"
$rapport = [System.IO.File]::ReadAllText($rapportAvant, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
$constats = @($rapport.constats)
Write-Host ("{0} fichier(s) lu(s), {1} constat(s) en {2} s" -f $rapport.fichiers_lus, $constats.Count, $rapport.duree_s)
if ($constats.Count -eq 0) {
    Write-Host "Aucun gaspillage repéré par le détecteur. Demandez quand même à Claude d'analyser les composants principaux :"
    Write-Host "  « Réduis la consommation de sujet_national-corrige\src »"
} else {
    Write-Host ""
    Write-Host "Par fiche :"
    $constats | Group-Object fiche | Sort-Object Count -Descending | ForEach-Object {
        $certains = @($_.Group | Where-Object { $_.confiance -eq "certain" }).Count
        Write-Host ("  {0,-32} {1,3}   (dont {2} certain)" -f $_.Name, $_.Count, $certains)
    }
    Write-Host ""
    Write-Host "Fichiers les plus touchés (à traiter en premier, un par un) :"
    $top = $constats | Group-Object fichier | Sort-Object Count -Descending | Select-Object -First 3
    foreach ($f in $top) { Write-Host ("  {0,3}  {1}" -f $f.Count, $f.Name) }
    Write-Host ""
    Write-Host "À taper dans Claude Code (ouvert sur greenskill-lab) :" -ForegroundColor Cyan
    foreach ($f in $top) {
        $chemin = "sujet_national-corrige/" + $f.Name
        Write-Host "  Réduis la consommation de $chemin"
    }
}

# 4. Interface
if (-not $SansInterface) {
    Titre "4. Interface"
    $interface = Join-Path $racine "interface"
    if (-not (Test-Path (Join-Path $interface "node_modules"))) {
        Write-Host "Dépendances de l'interface absentes : lancez une fois  cd interface ; npm ci" -ForegroundColor Yellow
    } else {
        Push-Location $interface
        npx ng build 2>&1 | Select-String -Pattern "Building|ERROR" | ForEach-Object { Write-Host "  $_" }
        Pop-Location
        Write-Host "Rapport national copié dans l'interface (public\rapport.json) et site reconstruit."
        if ($Ouvrir) {
            Start-Process -FilePath $python -ArgumentList @("-m", "http.server", "4200", "--bind", "127.0.0.1", "--directory", "interface\dist\greenskill\browser") -WindowStyle Minimized
            Start-Sleep -Seconds 1
            Start-Process "http://localhost:4200/"
            Write-Host "Interface ouverte : http://localhost:4200/ (fermer la fenêtre Python pour l'arrêter)"
        } else {
            Write-Host "Pour l'ouvrir : relancer avec -Ouvrir, ou  python -m http.server 4200 --directory interface\dist\greenskill\browser"
        }
    }
}

Titre "Ensuite"
Write-Host "1. Dans Claude Code : « Réduis la consommation de sujet_national-corrige/<fichier> » (le skill diagnostique, demande l'accord, corrige, mesure, fait le ticket)."
Write-Host "2. Après les corrections :  $python .claude\skills\greenskill-analyser\sentinelle.py sujet_national-corrige --json livraison\rapport-national-apres.json"
Write-Host "   (un constat « probable » peut rester après une bonne correction : la preuve, c'est la mesure, pas le JSON)."
Write-Host "3. Reporter tickets et mesures dans constat.md et BILAN.md, puis  python livraison\mkzip.py"
