<#
  Lance N instances de MHForever (version hub-research) avec --hall-hub, chacune avec sa propre carte mémoire,
  son propre nom et sa propre adresse MAC, pour tester le hall à 5 joueurs sur un seul PC.

  Exemple :
    .\Start-Hall5.ps1 -Game "C:\mhf\MHForever-test\app\mhfu.exe" `
                      -Iso "D:\ISO\MHFU (Europe) (v1.01).iso" `
                      -Exe "$env:APPDATA\MHForever\games\ULES01213\executable.elf" `
                      -Save "C:\chemin\vers\ta\sauvegarde\ULES01213"
  Arrêter : .\Start-Hall5.ps1 -Stop
#>
param(
    [string]$Game,                 # le mhfu.exe compilé depuis hub-research
    [string]$Iso,                  # l'ISO européenne ULES01213 v1.01
    [string]$Exe,                  # executable.elf préparé par le launcher officiel
    [string]$Save,                 # un dossier de sauvegarde ULES01213 (copié dans chaque instance)
    [int]$Count = 5,
    [string]$Server = "socom.cc",  # serveur ad hoc (hall vide conseillé : le 24)
    [string]$Language = "en",
    [int]$Scale = 1,
    [string]$Root = "$env:LOCALAPPDATA\MHForever-hall5",
    [string]$SecondSave,          # sauvegarde distincte pour le client 2, dans un nouveau Root
    [switch]$Stop
)
$ErrorActionPreference = "Stop"
$pidFile = Join-Path $Root "pids.txt"

if ($Stop) {
    if (Test-Path $pidFile) {
        Get-Content $pidFile | ForEach-Object { Stop-Process -Id ([int]$_) -ErrorAction SilentlyContinue }
        Remove-Item $pidFile
    }
    "Instances arrêtées."
    return
}
foreach ($p in @{Game=$Game; Iso=$Iso; Exe=$Exe; Save=$Save}.GetEnumerator()) {
    if (-not $p.Value -or -not (Test-Path $p.Value)) { throw "Paramètre -$($p.Key) manquant ou introuvable : '$($p.Value)'" }
}
if ($Count -lt 1 -or $Count -gt 9) { throw "-Count doit être entre 1 et 9" }
if ($SecondSave) {
    if ($Count -lt 2) { throw "-SecondSave demande au moins deux instances" }
    foreach ($folder in @($Save, $SecondSave)) {
        if (!(Test-Path -LiteralPath (Join-Path $folder "MHP2NDG.BIN") -PathType Leaf)) { throw "Sauvegarde introuvable dans $folder" }
    }
    foreach ($index in 1,2) {
        if (Test-Path -LiteralPath (Join-Path $Root "inst$index\stick\PSP\SAVEDATA\ULES01213")) {
            throw "Une copie existe déjà. Choisir un nouveau -Root ou relancer sans -SecondSave pour la réutiliser."
        }
    }
    if ((Get-FileHash -LiteralPath (Join-Path $Save "MHP2NDG.BIN")).Hash -eq (Get-FileHash -LiteralPath (Join-Path $SecondSave "MHP2NDG.BIN")).Hash) {
        throw "Sauvegardes identiques. Utiliser deux personnages créés indépendamment."
    }
}
New-Item -ItemType Directory -Force -Path $Root | Out-Null

# Un préfixe d'adresse MAC tiré une fois pour ce PC (deux PC de test ne se marchent pas dessus sur un serveur public).
$macFile = Join-Path $Root "mac-prefix.txt"
if (-not (Test-Path $macFile)) {
    $r = New-Object byte[] 3; (New-Object Random).NextBytes($r)
    "02:{0:X2}:{1:X2}:{2:X2}:00" -f $r[0], $r[1], $r[2] | Set-Content $macFile
}
$macPrefix = (Get-Content $macFile).Trim()

$gameDir = Split-Path -Parent (Resolve-Path $Game)
$pids = @()
for ($n = 1; $n -le $Count; $n++) {
    $inst = Join-Path $Root "inst$n"
    $saves = Join-Path $inst "stick\PSP\SAVEDATA"
    New-Item -ItemType Directory -Force -Path $saves | Out-Null
    $sourceSave = if ($n -eq 2 -and $SecondSave) { $SecondSave } else { $Save }
    if (-not (Test-Path (Join-Path $saves "ULES01213"))) { Copy-Item -Recurse -LiteralPath $sourceSave -Destination (Join-Path $saves "ULES01213") }
    $mac = "{0}:{1:X2}" -f $macPrefix, $n
    $gameArgs = @("--iso", "`"$Iso`"", "--exe", "`"$Exe`"", "--memstick", "`"$inst\stick`"", "--window",
                  "--scale", $Scale, "--name", "Hunter$n", "--language", $Language,
                  "--music-volume", "0", "--sfx-volume", "0",
                  "--adhoc-server", $Server, "--adhoc-mac", $mac, "--hall-hub", "--hall-felyne-meal")
    $p = Start-Process -FilePath $Game -ArgumentList $gameArgs -WorkingDirectory $gameDir -PassThru `
                       -RedirectStandardError (Join-Path $inst "game.log") -RedirectStandardOutput (Join-Path $inst "out.log")
    $pids += $p.Id
    "Instance $n : PID $($p.Id), MAC $mac, journal $inst\game.log"
    Start-Sleep -Seconds 3
}
$pids | Set-Content $pidFile
"Fais entrer les instances une par une dans le même hall (le 24). Arrêt : .\Start-Hall5.ps1 -Stop"
