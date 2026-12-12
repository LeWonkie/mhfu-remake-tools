# Coffre du hall : observation en jeu — 12 décembre 2026

Étape 2 du README : instrumentation en lecture seule sous PPSSPP (débogueur WebSocket, points d'arrêt en
journalisation seule, aucune écriture dans la mémoire du jeu). Exécutable EU ULES01213 v1.01, hall hors ligne.
Ce document ne contient que des adresses et des observations, aucun code ni donnée du jeu.

## Constats en jeu

- Le coffre du hall s'ouvre avec **Carré** (« □ : Open Small Item Box »). Son menu propose six entrées :
  Put In Item, Take Out Item, Combine Items, **Change Equipment (grisée)**, Arrange Items, Sell Item.
- Le curseur peut se placer sur Change Equipment, mais la validation joue le son d'erreur et ne fait rien.
- `Player::player_modify` (EU `088D2894`) est appelée à chaque image depuis `088DB378`, dans
  `PlayerManager::player_mk` : première confirmation en jeu de la cartographie statique
  (`EU_EQUIPMENT_MAP.md`). Le `Player*` local vaut `0x090B3440` dans cet état.
- ~~Ouvrir le coffre et parcourir son menu n'appelle aucune des fonctions EquipManager, PlayerManager ou
  ObjManager tracées.~~ Constat **non fiable**, retiré : le traceur de l'époque ne posait réellement que le
  dernier point d'arrêt de sa liste (voir « Limites des outils » plus bas). À refaire.

## Le verrou

Toutes les adresses ci-dessous sont dans `lobby_task.ovl`, chargé dans la région des tâches (`0x09A5F200`).

| Adresse | Rôle |
| --- | --- |
| `09ADC998` | Ouverture du coffre `(BoxMenu*, u8 isHall)` : joue le son d'ouverture et enregistre `isHall` dans `BoxMenu+0x34`. |
| `09AADE2C` / `09AADE50` | Les deux appels, dans l'automate du village/hall : `isHall = 0` (coffre de la maison) et `isHall = 1` (petit coffre du hall). |
| `09ADCBD0` | Saisie du menu principal, à chaque image. Si `isHall` est vrai, Start est masqué (`buttons & 0xFFF7`). |
| `09ADCD20`–`09ADCD68` | **Le verrou** : à la validation (bouton `0x4000`), si `isHall` est vrai et que le curseur (`+0x36`) vaut 3, son d'erreur (`08883988`, id `0x15`) et retour. Sinon l'état `+0x38` passe à 1 et le sous-menu s'ouvre. |
| `09ADCE74` | Saisie des sous-menus : table de 6 pointeurs à `09B0FAF8` : `09ADD070` Put In, `09ADD8B8` Take Out, `09ADEB30` Combine, **`09ADF650` Change Equipment**, `09AE2C00` Arrange, `09AE2FF0` Sell. |
| `09AE37F8` | Dessin du coffre : si `+0x38 == 1`, dessine le sous-menu du curseur (table à `09B0FBD0`), sinon le menu principal (`09AE65F0`). |
| `09AE65F0` | Dessin du menu principal : si `isHall`, il utilise la liste de textes du hall à `09B05068` (identifiants `0x12C`–`0x131`) au lieu de `09B05058` (`0x126`–`0x12B`). Le grisé de Change Equipment vient de cette liste, pas d'un indicateur par entrée. |
| `0882F580` | `Cockpit::method_0882F7C4` (EBOOT) : dessine la boîte de menu. |

Champs de l'objet du coffre observés (`BoxMenu`, `0x09B1A848` dans cet état) : `+0x34` isHall, `+0x36`
curseur du menu principal, `+0x37` curseur de sous-menu, `+0x38` état (0 menu principal, 1 sous-menu),
`+0x60` mode alterné (Start).

## Ce que cela implique

- Côté menu, l'option est désactivée par **un seul test** (`isHall && curseur == 3`). Le sous-menu natif de
  changement d'équipement (`09ADF650`) existe déjà dans le même overlay et sert au coffre de la maison.
- La vraie question n'est donc pas le menu mais **ce que le hall ne prend pas en charge** : rechargement du
  modèle et des animations d'arme pendant une session, diffusion de l'apparence aux autres joueurs, état des
  autres sous-menus quand `isHall` vaut 1. Le verrou existe peut-être justement pour ces raisons.
- Les autres sous-menus lisent aussi `isHall` (`09AE2C6C`, `09AE307C`, `09AE6A78`) : leur comportement en hall
  diffère et doit être compris avant toute modification.

## Chemin natif au coffre de la maison (`isHall = 0`)

Tracé le 12 décembre 2026, depuis un état sauvegardé pris dans la maison (slot 9, ceux de l'utilisateur
intacts) : Change Equipment → Iron Devil remplacée par Golem Blade → sortie des menus. Points d'arrêt en
journalisation seule sur 129 fonctions (EquipManager, PlayerManager, ObjManager, Player, coffre), puis une
surveillance d'écriture sur la file de requêtes. Rien n'a été écrit dans la mémoire du jeu ; la partie n'a pas
été sauvegardée.

Chaîne d'appels (toutes les adresses `09Axxxxx` sont dans `lobby_task.ovl`, chargé aussi à la maison) :

| Étape | Adresse | Rôle observé |
| --- | --- | --- |
| 1 | `09ADF650` | Sous-menu Change Equipment du coffre. Appelle `09ADFB30` (changer une pièce, observé) ainsi que `09AE0250` et `09AE10C8`, probablement Equipment Set et Edit Equipment Set (non tracés). |
| 2 | `09ADFB30` | Écran de sélection. Pendant qu'il est ouvert, `skillValue`, `torsoSkillValue`, `applyDecorationAdjustment`, `decorationInfo`, `rarity`, `info`, `weaponType` sont rappelées en continu (centaines de milliers d'appels) : calcul de l'aperçu, sans effet. |
| 3 | `09AA1438` | **Validation** : recopie l'équipement choisi depuis une zone de préparation (`+0x4FD…+0x506`) vers les champs d'équipement du joueur (`+0x9D…+0xA6`), puis met en file une demande de rechargement. Appelée aussi depuis `09AE0250`, `09AE10C8` et d'autres écrans non identifiés (`09A6EB98`, `09A9FC10`, `09AA1B70`, `09AA63B8`, `09AA6B40`). |
| 4 | `09A7D290` | **Mise en file** : prend une entrée libre dans une file de 8 entrées de `0x84` octets (à `0x09B23268` dans cet état) et y écrit l'état `3`. |
| 5 | `09A7C8C8` | Appelée à chaque image : selon l'état de l'entrée, appelle `09A7D598` (1), `09A7D858` (2), **`09A7D900` (3)**, `09A7E1F8` (4) ou `09A7E498` (5). |
| 6 | `09A7D900` | **Échange du modèle**, automate de 24 sous-états (`+0x420`, table `09B0E830`). Détail ci-dessous. L'entrée est remise à 0 à la fin (`09A7D42C`). |

Ordre des appels natifs dans `09A7D900`, chaque étape sur une image différente :

1. `PlayerManager::getPlayerPtr(0)` : la cible est toujours le joueur local `0` (`0x090B3440`).
2. Pour les six pièces : `PlayerManager::unloadPlayerParts(1, i)` → `ObjManager::releasePlayerModel(1, i)`.
3. `PlayerManager::releasePlayerWeapon(1)`, puis `ObjManager::acquirePlayerWeapon(1, id)` appelée jusqu'à la
   fin du chargement (trois appels observés).
4. Sur le joueur 0 : `ObjManager::clearModel`, `ObjManager::clearWeapon`, `ObjManager::bindPlayerModels`
   (six `getPlayerFixVram`), `ObjManager::bindPlayerWeapon`.
5. `PlayerManager::releasePlayer(1)` (six `releasePlayerModel` + `releasePlayerSkin`).
6. `weaponTypeGroup`, `weaponTypeFlags`, `weaponSubType` (depuis `Player::sw_set_sub`), puis
   `Player::applyHairColor` et `Player::refreshEquipmentColorSeries`.

`isEquippable`, `loadPlayerModel`, `makePlayer` et `requestLoadWeaponMotion` ne sont **pas** appelées sur ce
chemin : le jeu ne recrée pas le joueur, il recharge les pièces dans un emplacement de préparation puis les
rattache au joueur existant. Ces premières observations confirment en jeu les adresses EU de
`EU_EQUIPMENT_MAP.md` pour ObjManager (+0x8), PlayerManager et Player (−0x2948).

## Ce que cela change pour le hall

- L'emplacement de préparation est **codé en dur à 1** (`addiu a1, zero, 1` avant `unloadPlayerParts`,
  `releasePlayerWeapon`, `acquirePlayerWeapon` et `releasePlayer`). À la maison il est libre. Dans un hall en
  ligne, l'emplacement 1 sert probablement au modèle d'un autre chasseur : lancer cet échange l'effacerait.
  C'est l'hypothèse la plus sérieuse pour expliquer le verrou. **À vérifier** dans le hall en ligne avant toute
  conclusion.
- Le chemin ne contient aucun envoi réseau visible : la diffusion de la nouvelle apparence aux autres joueurs
  reste à identifier.
- Dans le hall hors ligne, l'emplacement 1 est peut-être libre : c'est le seul cadre où un essai en émulateur
  aurait un sens, toujours depuis un état sauvegardé jetable.

## Limites des outils

- PPSSPP ne recompile que la **dernière** adresse de point d'arrêt ajoutée avant l'image suivante
  (`BreakpointManager::Update` ne retient qu'une adresse). Plusieurs ajouts dans la même image n'en activent
  qu'un. `tools/trace_calls.py` attend désormais 50 ms entre deux ajouts.
- Le flux de journal du WebSocket perd des messages quand le volume est élevé (écran de sélection) ; le
  journal de PPSSPP lui-même (sortie standard) est complet et a servi à la trace ci-dessus. Il grossit très vite
  (plusieurs Go en quelques minutes) : ne tracer les fonctions de calcul de talents qu'avec parcimonie.

## Prochaine étape proposée

1. Vérifier l'usage de l'emplacement de modèle 1 dans le hall en ligne (lecture seule) et trouver comment
   l'apparence d'un joueur est transmise aux autres.
2. Refaire la trace du coffre du hall avec le traceur corrigé.
3. Ensuite seulement, dans le hall hors ligne et depuis un état sauvegardé jetable, essayer d'ouvrir
   `09ADF650` et observer ce qui casse.

## Reproduire

- `tools/trace_calls.py <secondes> <journal> nom=0xADRESSE …` : points d'arrêt en journalisation seule.
- La copie de `lobby_task` faite depuis la RAM pour l'analyse reste dans `game-mhfu/` (ignoré par Git) ;
  elle ne doit pas être publiée.
