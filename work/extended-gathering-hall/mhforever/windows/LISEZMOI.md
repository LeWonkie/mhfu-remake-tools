# Hall étendu · 0029 · Player Info

MHForever 0.16.0, branche hub-research, révision eeb64ec, MHFU Europe ULES01213 v1.01.
Le kit compile une copie privée du jeu sous Windows. Il laisse le dépôt et la release d’origine intacts.
Conserver le binaire sur le PC de test.

Dans Developer PowerShell for VS 2022 x64 avec Git, clang-cl, CMake, Ninja et Python, depuis ce dossier,
adapter les chemins puis lancer les commandes suivantes.

```powershell
$iso = 'E:\MHFU\disc.iso'
$elf = "$env:APPDATA\MHForever\games\ULES01213\executable.elf"
$save = 'E:\MHFU\ULES01213'
.\Build-Hall.ps1 -Iso $iso -Exe $elf -ReleaseApp 'C:\mhf\MHForever-0.16.0\app'
$game = "$env:LOCALAPPDATA\MHForever-builds\hall-eeb64ec\app\mhfu.exe"
.\Start-Hall5.ps1 -Game $game -Iso $iso -Exe $elf -Save $save -Count 5
```

Le script de compilation récupère la révision exacte, vérifie la pagination, régénère les hooks et copie
le programme avec les ressources de la release. Pour une seconde compilation, choisir un autre dossier
avec `-Root` et adapter `$game`. Le lanceur utilise socom.cc par défaut, surchargeable avec `-Server`.
Il réutilise les cartes mémoire de test dans `%LOCALAPPDATA%\MHForever-hall5`. Fermer les anciennes
instances avant de lancer les nouvelles. Pour arrêter cette session, lancer `.\Start-Hall5.ps1 -Stop`.

## Test de régression

1. Entrer dans le même hall vide, un client après l’autre. Attendre les quatre autres modèles.
2. Ouvrir Start → Player Info. Vérifier trois noms puis un avec R, et le retour avec L.
3. Choisir le dernier joueur, vérifier le rang, l’arme, les pièces et talents avec gauche/droite.
   Utiliser des personnages distincts pour contrôler les correspondances.
4. Former une équipe de quatre. Le cinquième doit rester consultable, sans mouvement dans le groupe.
5. Faire sortir un joueur pendant la consultation, puis fermer et rouvrir le menu. Vérifier le tableau,
   le départ et le retour en quête. Relever les lignes `[hub] Player Info` et `[hub-net]` des game.log.

La fiche utilise les données d’arrivée des figurants. Un changement d’équipement ultérieur peut rester
invisible. Les dons entre figurants restent à implémenter.

## Test témoin de Guild Card

Deux copies du même personnage ont échoué en local entre membres de la même quête. Le jeu compare un
identifiant de carte. Choisir deux personnages créés indépendamment et un dossier neuf. Deux fichiers
différents peuvent encore contenir le même personnage. Pour tester la fonction native, former une équipe
au tableau et rester dans le hall. Essayer Guild Card → Give, sélectionner avec □ et envoyer avec ×.
Vérifier Card List chez le destinataire. Ce test ne nécessite aucun don de Felyne.

```powershell
$cards = "$env:LOCALAPPDATA\MHForever-cartes-0029"
.\Start-Hall5.ps1 -Game $game -Iso $iso -Exe $elf -Save $save -SecondSave 'E:\Autre\ULES01213' -Count 2 -Root $cards
# Après le test
.\Start-Hall5.ps1 -Root $cards -Stop
```

Omettre `-SecondSave` lors des relances pour réutiliser les deux copies.
