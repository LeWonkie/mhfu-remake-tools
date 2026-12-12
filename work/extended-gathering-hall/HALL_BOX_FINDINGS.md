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
- Ouvrir le coffre et parcourir son menu n'appelle aucune des fonctions EquipManager, PlayerManager ou
  ObjManager tracées.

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

## Prochaine étape proposée

1. Tracer le chemin natif complet au coffre de la maison (`isHall = 0`) : appels de `09ADF650` vers
   `isEquippable`, `equipmentValue`, `refreshEquipmentColorSeries`, `loadPlayerModel`, `bindPlayerModels`,
   `bindPlayerWeapon`, `requestLoadWeaponMotion`.
2. Ensuite seulement, dans l'émulateur et à partir d'un état sauvegardé jetable, essayer d'ouvrir ce sous-menu
   dans le hall hors ligne, puis observer ce qui casse (modèle, animations, autres joueurs).

## Reproduire

- `tools/trace_calls.py <secondes> <journal> nom=0xADRESSE …` : points d'arrêt en journalisation seule.
- La copie de `lobby_task` faite depuis la RAM pour l'analyse reste dans `game-mhfu/` (ignoré par Git) ;
  elle ne doit pas être publiée.
