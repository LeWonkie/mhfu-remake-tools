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
  ObjManager tracées.~~ Ancien constat non fiable (traceur défectueux), refait plus bas : voir « Trace du coffre
  du hall en ligne ».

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

## Trace du coffre du hall en ligne (traceur corrigé)

Refaite le 12 décembre 2026 sur A, dans « Gathering Hall 01 » avec 4 chasseurs, devant le petit coffre (à droite
du bureau, près de la sortie). 25 points d'arrêt en journalisation seule, tous vérifiés comme posés, relevés dans
le journal complet de PPSSPP. Chaque entrée du menu a été ouverte puis refermée, sans rien déposer, retirer ni
vendre.

| Entrée | Résultat en jeu | Appels relevés |
| --- | --- | --- |
| Put In / Take Out / Combine | Le sous-menu s'ouvre normalement. | Leur fonction de saisie seulement (`09ADD070`, `09ADD8B8`, `09ADEB30`). |
| Change Equipment | Refusé (son d'erreur). | Verrou `09ADCD20` ; `09ADF650` n'est jamais appelé. |
| Arrange Items | Sous-choix « Item » / « Equipment » ; **Equipment grisé**, et sa validation est refusée. | `09AE2C00` ; à la validation, lecture de `isHall` en `09AE2C6C` puis son d'erreur (appel en `09AE2CCC`). |
| Sell Item | Même chose : **Equipment grisé** et refusé. | `09AE2FF0` ; lecture de `isHall` en `09AE307C` puis son d'erreur (appel en `09AE30C8`, id `0x15`). |

Aucune des fonctions de modèle, de joueur ou d'équipement n'a été appelée pendant toute la session :
`isEquippable`, `releasePlayerModel`, `bindPlayerModels`, `bindPlayerWeapon`, `clearModel`, `clearWeapon`,
`releasePlayer`, `makePlayer`, `deletePlayer`, `loadPlayerModel`, `requestLoadWeaponMotion`, ni la file `09A7D290`,
ni l'échange `09A7D900`.

Conséquences :

- Le coffre du hall a **trois verrous**, tous sur le même test `isHall` : Change Equipment, Arrange → Equipment,
  Sell → Equipment. Autrement dit, **le coffre d'équipement entier est inaccessible dans le hall**, pas seulement le
  changement d'équipement.
- Les sous-menus autorisés ne touchent ni aux modèles ni à l'emplacement 1 : seul le changement d'équipement
  (`09A7D900`) entre en conflit avec un autre chasseur.
- Le test de « Change Equipment » dans le menu principal (`09ADCD20`) est le seul qui garde le sous-menu
  `09ADF650` ; les deux autres verrous concernent le rangement et la vente d'équipement.

### Pourquoi le rangement et la vente d'équipement sont bloqués

Analyse statique de ce que font « Arrange → Equipment » et « Sell → Equipment » quand le test laisse passer
(à la maison), complétée par le décompilé japonais (mhp2g-decomp `05bb6de`).

- **Les données sont toujours là.** Le coffre d'équipement fait partie de la sauvegarde (`UserData.equipmentBox`,
  1000 entrées de 12 octets, dans `GameSys` à `+0x4A0`), présente en mémoire au village comme au hall.
- **Le code n'utilise rien de propre au village.** En suivant les appels sur trois niveaux, on ne trouve que :
  - l'interface du coffre dans `lobby_task` (`09AEC4B0`, `09AE8438`, `09AE7E30`, `09AE7F08`, `09AE8718`,
    `09AEA800`, `09AEA948`) ;
  - le tri (`sort`, `0885C5DC`), la place libre (`ItemManager::boxTotalSpace`, `0885C3DC`) et le nombre de pages
    du coffre (`08850E58`, lu dans les drapeaux d'événement) ;
  - pour la vente : `EquipManager::sellPrice` (`0885DD38`), `EquipManager::usedSlots` (`0885E718`), le retrait
    de l'entrée du coffre (`088507F4`) et l'ajout d'argent plafonné à 9 999 999 z (`0884FBA4`).

  Aucun chargement de fichier, aucun modèle, aucun envoi réseau.
- **La liste partagée tourne déjà dans le hall.** Arrange et Sell construisent la liste avec la même fonction
  (`09AEC4B0`), qui reçoit `+0x37` (0 = objets, 1 = équipement) en paramètre. La version « objets » fonctionne
  dans le hall (trace ci-dessus).

Conclusion : **aucune raison technique** n'a été trouvée pour ces deux verrous. Ce sont des choix de conception,
appliqués avec le même test `isHall` que Change Equipment : le petit coffre du hall (« Small Item Box ») ne donne
accès qu'aux objets. Seul Change Equipment a une vraie contrainte technique (l'emplacement 1 et l'absence de mise à
jour de l'apparence). L'intention exacte de Capcom n'est pas vérifiable.

Limite : c'est une analyse statique ; le chemin équipement n'a pas été exécuté dans le hall, puisque cela
demanderait de modifier la mémoire du jeu.

## Essai : Change Equipment déverrouillé dans le hall (instance D)

Seul essai de cette recherche qui **modifie la mémoire du jeu**, avec l'accord de l'utilisateur, sur l'instance D
uniquement, sans aucune sauvegarde de jeu. Patch d'une instruction : `09ADCD30` `addiu v0, zero, 3` →
`addiu v0, zero, -1` (`0x24020003` → `0x2402FFFF`). Le curseur ne vaut jamais −1, donc le test du verrou ne bloque
plus. L'écriture passe par `memory.write_u32` du débogueur, qui invalide le code recompilé à cette adresse. Le
patch reste en place quand on sort du hall et qu'on y revient.

### Seul dans le hall hors ligne : le changement fonctionne

- Le sous-menu natif s'ouvre (Change Equipment, Equipment Set, EditEquipmentSet, Reg Curr Equip, Chg S-Series Clr)
  et l'écran de choix est normal.
- Iron Devil (marteau) → Golem Blade (grande épée) : la fiche du joueur 0 passe de `0x37` à `0x22`, D porte la
  grande épée sur le dos et marche normalement.
- Appels relevés : validation `09AA1438` → file `09A7D290` → échange `09A7D900` (plusieurs images) →
  `releasePlayerModel(1)`, `clearModel`, `clearWeapon`, `bindPlayerModels`, `bindPlayerWeapon` sur le joueur 0.
  C'est le même chemin qu'à la maison.
- Le changement de type d'arme n'a demandé aucun chargement d'animations (`requestLoadWeaponMotion` jamais
  appelé), et les animations de marche sont correctes.

### Dans le hall en ligne (4 chasseurs) : plantage

- Sur D, l'emplacement 1 contient C. D est au coffre, A et C à côté.
- Golem Blade → Ivory Horn (corne de chasse) : validation, mise en file, puis 9 images de l'échange `09A7D900`
  (chargement dans l'emplacement 1). Environ 0,3 s plus tard, **PPSSPP arrête l'émulation de D** sur un accès
  mémoire invalide, dans le code de mise à jour d'un joueur à chaque image (`088D592C`, fonction `088D3F68`),
  avant même que l'ancien modèle de D soit détaché.
- Explication la plus probable : l'échange écrase les données de modèle de C, toujours affiché, et la mise à
  jour de C suit alors des pointeurs invalides. Le joueur exact qui était en cours de mise à jour n'a pas été
  relevé.
- A, B et C continuent sans problème ; D reste affiché chez eux jusqu'à ce que sa connexion expire.

### Conclusion

Le verrou n'est pas arbitraire : dans le jeu d'origine, déverrouiller Change Equipment fonctionne seul, mais
**fait planter le jeu dès qu'un autre chasseur occupe l'emplacement 1**. Le remake doit utiliser un emplacement
de préparation propre à chaque joueur (voir `REMAKE_HALL_EQUIP_DESIGN.md`).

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

## Vérification dans le hall en ligne (emplacement de modèle 1)

Test du 12 décembre 2026 avec deux instances PPSSPP 1.20.4 sur la même machine, en ad hoc local (serveur ad hoc
intégré de l'instance A, `proAdhocServer = 127.0.0.1`). A crée « Gathering Hall 01 », B le rejoint ; les deux
listes de joueurs affichent deux chasseurs. Trace en lecture seule sur A pendant l'arrivée de B.

Sur A, l'arrivée de B passe par l'état `1` de la file (`09A7D598`) :

1. `PlayerManager::loadPlayerModel(1)` depuis `09A7D7A8`, rappelée à chaque image jusqu'à la fin du chargement :
   `acquirePlayerModel(1, …)` pour les six pièces, puis `acquirePlayerWeapon(1, …)` et `acquirePlayerSkin(1)`.
2. `PlayerManager::makePlayer(1)` depuis `09A7D7F8` : le joueur distant est le `Player*` `0x090D9830`.
3. `ObjManager::bindPlayerModels` et `bindPlayerWeapon` sur ce joueur, depuis l'emplacement de modèle 1.

Dans cet état, l'indice vient de l'entrée de la file (`lw a1, 4(s0)`) : chaque joueur distant a son propre
emplacement. L'état `3` (échange d'équipement local) utilise au contraire **l'emplacement 1 en dur**.

**Conclusion :** dans un hall en ligne, l'emplacement de modèle 1 contient le chasseur du premier autre joueur.
Le changement d'équipement natif commence par vider cet emplacement (`unloadPlayerParts(1, i)`,
`releasePlayerWeapon(1)`) puis le libère (`releasePlayer(1)`) : il détruirait le modèle de ce joueur sur
l'écran local. C'est très probablement la raison du verrou `isHall && curseur == 3`. Lever ce verrou seul ne
suffit donc pas : il faut un emplacement de préparation libre, ce qui pose directement la question du nombre
d'emplacements de modèles disponibles (4 chasseurs aujourd'hui, davantage visé par le projet).

Restent ouverts :
- le nombre d'emplacements de modèles gérés par `ObjManager` et la mémoire qu'ils occupent ;
- la façon dont la nouvelle apparence d'un joueur serait transmise aux autres (aucun envoi réseau vu sur le
  chemin de la maison).

### Mise en place à deux instances

- A : configuration habituelle, `EnableWlan = True`, `EnableAdhocServer = True`,
  `proAdhocServer = 127.0.0.1`. B : copie de la configuration dans un autre `XDG_CONFIG_HOME`, serveur ad hoc
  désactivé, débogueur sur un autre port (`RemoteISOPort = 45124`).
- PPSSPP donne à chaque instance une adresse `127.0.0.<ID>` à partir d'un compteur partagé (`/dev/shm/PPSSPP_ID`).
  Arrêter proprement une instance supprime ce compteur, même si d'autres tournent encore : l'instance suivante
  reprend l'ID 1, soit l'adresse du serveur, et ne s'y connecte jamais (« A communications error has
  occurred »). Dans ce cas, remettre le compteur à jour avant de relancer.
- Ne pas copier un état sauvegardé d'une instance vers l'autre pour aller en ligne : démarrer la partie
  normalement sur B.

## Comptage des emplacements de modèles (4 instances)

Test du 12 décembre 2026 : quatre instances PPSSPP (A, B, C, D) dans « Gathering Hall 01 », les quatre listes de
joueurs affichent quatre chasseurs. Trace en lecture seule sur A pendant l'arrivée de C puis de D.

| Chasseur | Emplacement de modèle sur A | `Player*` sur A |
| --- | --- | --- |
| A (local) | 0 | `0x090B3440` |
| B | 1 | `0x090D9830` |
| C | 2 | `0x090E3D90` |
| D | 3 | `0x090EE2F0` |

Les `Player` sont espacés de `0xA560` octets et alloués dans la zone mémoire d'`ObjManager` (`0x090B3400`,
pointeur global `0x08A62C5C`).

Ce que le code prévoit :

- `PlayerSlotId::COUNT = 6` dans le décompilé (constantes `PL_ID_CAT = 1`, `PL_TRAINER_ID = 5`). `ObjManager`
  range les modèles à l'indice `joueur × 8 + pièce` (`08866E30`–`08866E40`) dans une table de 48 entrées,
  soit 6 emplacements × 8.
- La mémoire vidéo d'un emplacement fait `0x1A800` octets (`getPlayerFixVram`). Le hall n'en réserve que
  `0x6A000` (`lobby_task` `09A6C7B4`–`09A6C7C4` : `reserveFixMemory(0xA6000, 0x6A000)`), soit **exactement 4
  emplacements**. Valeurs relues en mémoire sur A : `fixResourceSize = 0xA6000`, `fixVramSize = 0x6A000`.

**Conclusion :** avec 4 chasseurs, les 4 emplacements réservés par le hall sont occupés ; les emplacements 4 et 5
existent dans les tables mais n'ont pas de mémoire vidéo réservée dans le hall. Il n'existe donc aucun
emplacement de préparation libre pour un changement d'équipement à 4, et accueillir plus de 4 chasseurs
demanderait d'agrandir cette réservation (la mémoire vidéo de la PSP fait 2 Mo) ou de changer la façon dont
les modèles sont chargés. Les deux objectifs du projet butent sur la même limite.

## Mémoire vidéo libre dans le hall (4 chasseurs)

Mesure du 12 décembre 2026 sur l'instance A, hall en ligne avec 4 chasseurs, en lecture seule : capture GPU
d'une image complète (`gpu.record.dump` de PPSSPP), deux lectures de la VRAM (`0x04000000`, 2 Mo) à
quelques secondes d'intervalle, et les champs d'`ObjManager`.

Carte de la VRAM (décalages depuis `0x04000000`) :

| Plage | Taille | Contenu | Source |
| --- | --- | --- | --- |
| `000000`–`044000` | 272 Ko | Tampon d'écran 1 (512 × 272, 16 bits) | `FBP`/`FBW` de la capture, espacement des tampons |
| `044000`–`088000` | 272 Ko | Tampon d'écran 2 | idem |
| `088000`–`0CC000` | 272 Ko | Tampon de profondeur | `ZBP`/`ZBW` |
| `0CC000`–`0D4000` | 32 Ko | Une texture 256 × 256 en 4 bits (lue à chaque image) | capture |
| `0D4000`–`0E4000` | **64 Ko** | **Vide** (à zéro dès `0D0C00`, mais la fin de la texture précédente est comptée comme occupée) | lecture VRAM |
| `0E4000`–`14E000` | 424 Ko | 4 emplacements de modèles de `0x1A800` : listes d'affichage, sommets et indices des chasseurs, appelés depuis la VRAM | `ObjManager` (`fixVramPtr = 0x040E4000`, `fixVramSize = 0x6A000`) |
| `14E000`–`1EA000` | 624 Ko | Autres modèles en VRAM (PNJ et décor du hall), lus en partie selon la caméra | capture, lecture VRAM |
| `1E9B00`–`1F8000` | **57 Ko** | **Vide** | lecture VRAM |
| `1F8000`–`1F9000` | 4 Ko | Palette (CLUT) | capture |
| `1F9000`–`200000` | **28 Ko** | **Vide** | lecture VRAM |

Toutes les autres textures du hall sont lues en mémoire principale, pas en VRAM.

**Résultat :** environ **149 Ko** de VRAM restent libres, mais en trois morceaux (64, 57 et 28 Ko). Un
emplacement de modèle réservé par le jeu fait `0x1A800` octets (106 Ko) d'un seul tenant : **un 5ᵉ
emplacement ne tient pas** dans la VRAM actuelle du hall. Avec l'équipement testé, un emplacement n'utilise
qu'environ `0x14F00` octets (84 Ko) ; la marge dépend de l'équipement porté.

Limites :
- Les quatre chasseurs portent le même équipement (même sauvegarde) ; la place occupée par emplacement
  change avec l'armure et l'arme.
- La plage `18F000`–`1C7000` contient des données que la caméra n'a pas fait lire pendant l'image capturée ;
  elle est comptée comme occupée.
- Les plages vides le sont dans cet état ; une autre zone du hall ou un autre moment pourrait les utiliser.

**Portée pour le projet :** le remake est natif (Windows, Linux, Android) et n'est pas tenu par les 2 Mo de
VRAM de la PSP. Cette mesure décrit seulement la limite du jeu d'origine, ce qui explique les choix de
Capcom. Pour le remake, les contraintes qui restent sont logiques et non matérielles :
- l'emplacement de préparation codé en dur à 1 dans l'échange d'équipement (`09A7D900`) ;
- les tables de modèles à 6 emplacements (`PlayerSlotId::COUNT`, 48 entrées dans `ObjManager`) et la
  réservation de 4 emplacements par le hall ;
- la transmission de l'apparence aux autres joueurs.

## Transmission de l'apparence entre joueurs

Observé le 12 décembre 2026 avec les quatre instances dans « Gathering Hall 01 », en lecture seule : B sort du
hall, change d'arme à la maison (Iron Devil → Golem Blade), puis revient. Journalisation des envois de B et
surveillance des écritures en mémoire sur A.

### Transport

- Tout passe par `sceNetAdhocPdpSend` / `PdpRecv` (datagrammes), via un seul point d'envoi (`088AAFFC`) et
  un seul point de réception (`088AAF54`) dans l'EBOOT. Diffusion (`ff:ff:ff:ff:ff:ff`) sur le port `0x2710`.
- Hors arrivées, trois messages de 0x18, 0x4A et 0xBA octets circulent en continu (positions et état, non
  étudiés).
- Les gestionnaires de messages sont enregistrés par `088B0C3C(type, fonction)` (appels à `08899A0C`–`08899B4C`,
  types 1 à 20). Le type 5 est `0889AF48`, l'ajout d'un pair décrit plus bas.

### Format des messages d'arrivée

Paquets complets relevés dans la mémoire de B au moment de l'envoi (B mis en pause sur `sceNetAdhocPdpSend`
le temps de lire le tampon `0x09A1DC64`, puis relancé). Le journal coupait les lignes à 580 octets ; cette
méthode ne coupe rien.

En-tête commun (24 octets, entiers en gros-boutiste) :

| Offset | Contenu |
| --- | --- |
| `+0x00` | `u32`, 0 ou 1 (non identifié) |
| `+0x04` | `u8` version (`01` ou `02`), `u8 0x10` |
| `+0x06` | `u8` famille (`0x62`, `0x64`), `u8` sous-type |
| `+0x08` | `u16` taille utile |
| `+0x0A` | `u16` numéro de séquence |
| `+0x0E` | Adresse MAC du destinataire (`ff…` pour tous) |
| `+0x14` | 4 octets non identifiés |

Messages émis par B à son arrivée :

| Taille | Famille / sous-type | Envoi | Contenu |
| --- | --- | --- | --- |
| `0xCE` | `62 / 01` | 2 fois, à tous | **Bloc d'apparence.** Charge utile `+0x02` = nom (`0x12` octets) → bloc de pair `+0x08` ; charge utile `+0x16` (`0x9F` octets : couleurs, équipement…) → bloc de pair `+0x20`. Vérifié octet par octet contre le tampon de réception de A (`0x09A28AD0`) et la fiche de B dans sa table des pairs. L'adresse MAC du bloc vient de l'expéditeur. |
| `0x46` | `64 / 04` | 1 par autre joueur, répété | Nom de l'expéditeur, MAC du destinataire, somme de contrôle sur 16 bits. Prise de contact, sans apparence. |
| `0x32A` | `64 / 02` | 1 par autre joueur, répété | Nom, un identifiant de 8 octets (aussi présent dans le bloc d'apparence), le nom une 2ᵉ fois, une liste de `u16` {type d'arme, arme, 5 armures, puis 2 valeurs}, un texte libre (« We hope you enjoy your  stay! »), puis des compteurs. Probablement la carte de guilde ; elle contient l'équipement mais n'est pas lue par le chemin qui charge le modèle. |
| `0x3B` | non relevé | 3 fois | Non décodé. |

Le bloc d'apparence ne part qu'au moment de l'arrivée : aucun `0xCE` n'est émis tant que le joueur reste dans le
hall.

### Réception sur A

1. Une table de gestionnaires construite au démarrage (`0x09A44B98` dans cet état) appelle `0889AF48`
   selon le type du message.
2. `0889AF48` → `0889C914` **ajoute un pair** : il recopie un bloc de `0xC8` octets dans la table des pairs
   (pointeur `0x09A0B544`, table à `0x09997048` dans cet état, fiches à `+0x57C + i × 0xC8`, nombre à
   `+0xEE3`). Le bloc est ajouté **seulement si son adresse MAC n'est pas déjà dans la table** et **s'il y a
   moins de 4 pairs** (`0889C9A4` : `slti at, t1, 4`).
3. Dans `lobby_task`, `09A6DDD0` retrouve le pair par son adresse MAC et met son arrivée en file
   (`09A7C9B8`, état 1) avec ce bloc.
4. `09A7D598` recopie le bloc dans la fiche joueur de `GameSys` (fiches de `0x8C` octets à `0x09999C60`), puis
   `loadPlayerModel` et `makePlayer` (voir plus haut).

Format du bloc d'un pair (`0xC8` octets), relu sur A :

| Offset | Contenu |
| --- | --- |
| `+0x00` | Adresse MAC (6 octets) |
| `+0x08` | Nom du chasseur, UTF-16 |
| `+0x20` | Apparence : couleurs (5 × `ff ff ff 00` observés), puis divers |
| `+0x40` | Équipement : 6 entrées de 12 octets `{u8 classe, u8 pièce, u16 identifiant, …}`. La pièce 5 est l'arme ; les pièces 0 à 4 sont les armures. |

Exemple relu sur A, fiche de B : arme `0x22` (Golem Blade), armures `0x8C`, `0x93`, `0x91`, `0x8F`, `0x8D`.

### Conséquences

- L'apparence d'un joueur est envoyée **une seule fois, à son arrivée**, dans son bloc de pair. Il n'existe
  aucun message de mise à jour : un bloc reçu pour une adresse MAC déjà connue est ignoré. Pour qu'un
  changement d'équipement dans le hall soit vu des autres, le jeu d'origine devrait faire sortir puis revenir
  le joueur ; le remake a besoin d'un message « apparence mise à jour ».
- La table des pairs est limitée à **4** (`0889C9A4`), en plus des 4 emplacements de modèles : c'est une
  deuxième limite logique pour accueillir plus de 4 chasseurs.

## Banc d'essai avec le jeu natif MHForever 0.16.0 (5 instances)

Mis en place le 12 décembre 2026, à la place de PPSSPP, sur la même machine (16 cœurs, sans écran).

- **Serveur.** `aemu_postoffice` de Kethen (commit `51e8409`, celui dont MHForever intègre le client), compilé avec
  `g++` et lancé en local : `adhocctl` sur TCP 27312, relais sur 27313. Attention : avec `"ip_addr": "127.0.0.1"`, le
  serveur écoute sur **toutes** les interfaces (l'adresse n'est pas reconnue comme IPv6 et le code ne le détecte pas) ;
  `"::ffff:127.0.0.1"` le limite bien à la machine.
- **Instances.** Le programme `mhfu` de la version 0.16.0 est lancé directement (sans le launcher, donc sans le
  service d'amis), chacune sur son propre écran virtuel Xvfb, avec `--adhoc-server 127.0.0.1`, une adresse MAC
  propre (`--adhoc-mac 02:00:00:00:00:0N`), l'échelle ×1 et une copie de la même sauvegarde européenne (celle de
  PPSSPP se charge telle quelle).
- **Consommation dans le hall** (rendu logiciel Mesa sur Xvfb) : chaque instance tient 30 images/s avec environ
  1,7 cœur et 340 Mo. Le dessin prend environ 68 % de chaque image : il reste peu de marge à 30 images/s.
  Cinq instances : environ 8 cœurs et 1,7 Go.

Constats :

- Quatre instances natives se retrouvent dans « Gathering Hall 01 ». La 5ᵉ reçoit « Unable to enter because the room
  is full. » : la limite à 4 du jeu d'origine s'applique aussi au jeu natif.
- Trois instances qui demandent le même hall **au même moment**, alors qu'il ne contient que 2 chasseurs, sont toutes
  refusées avec le même message. Une par une, elles entrent normalement. Le remake devra gérer des arrivées
  simultanées ; la cause (jeu ou serveur) n'est pas identifiée.

## Emplacement de préparation : Change Equipment dans le hall en ligne (12 décembre 2026)

Le changement d'équipement de la maison charge les nouvelles pièces dans l'emplacement de modèle 1, puis échange ces
blocs avec ceux de l'emplacement 0 (`08867058`, qui ne copie que la mémoire principale, les numéros de fichier et les
états ; la mémoire vidéo n'est pas touchée). On le fait passer par l'emplacement 4, inutilisé dans le village comme
dans le hall.

| Adresse (`lobby_task.ovl`) | Instruction d'origine | Rôle | Modifiée en |
| --- | --- | --- | --- |
| `09ADCD30` | `addiu v0, zero, 3` | Verrou du hall sur Change Equipment | 0x63 (aucune entrée) |
| `09A7DC68`, `09A7DDEC` | `addiu a1, zero, 1` | `PlayerManager::unloadPlayerParts(slot)` | 4 |
| `09A7DE64` | `addiu a1, zero, 1` | `PlayerManager::acquirePlayerModel(slot)` | 4 |
| `09A7DF44`, `09A7DFB4` | `addiu a1, zero, 1` | `PlayerManager::releasePlayerWeapon(slot)` | 4 |
| `09A7DFE8` | `addiu a1, zero, 1` | `ObjManager::acquirePlayerWeapon(slot)` | 4 |
| `09A7E05C` | `addiu a2, zero, 1` | Copie de slot vers 0 (source) | 4 |
| `09A7E0A0` | `addiu a1, zero, 1` | `PlayerManager::releasePlayer(slot)` | 4 |

- La copie reçoit son mode (`a3`) dans le créneau de délai, depuis `a2` (`09A7E068`, `move a3, a2`) : il faut le
  remettre à 1 (le mode qui n'échange que les pièces chargées des deux côtés).
- L'emplacement 4 n'a pas de mémoire dans le village ni le hall : ses 8 entrées de la table d'`ObjManager` (`base` =
  `*0x08A62C5C`, puis `+0x800A8` carte `{u8 load; u32 taille}`, `+0x80258` adresses, `+0x80318` tailles, `+0x803D8`
  états, `+0x80408` numéros de fichier) reçoivent les tailles de l'emplacement 0 (0x29000 octets en tout) et un bloc à
  part, à chaque fois que `lobby_task` prépare la mémoire des modèles (appel `09A6C7D4`, commun au village et au hall).
- **Piège** : le chargeur de fichiers du jeu n'écrit pas sous `0x08800000`. Un bloc dans la mémoire « volatile »
  (0x08400000–0x087FFFFF) reste vide, l'arme marquée chargée n'est pas reconnue par `bindPlayerWeapon` et le joueur
  reste sans objet arme (`Player+0x1090` nul, plantage en `088D43F0`, avec PPSSPP comme avec le jeu natif). Le bloc
  doit être en mémoire utilisateur.

**Résultats**
- PPSSPP, hall hors ligne (bloc emprunté à l'emplacement 3, libre seul) : Iron Devil → Golem Blade, sans plantage.
- MHForever 0.16.0 natif, hall 24 en ligne avec 2 instances (`--hall-change-equipment`, bloc réservé au démarrage en
  mémoire utilisateur) : même changement, sans plantage ; sur l'écran de l'instance qui change, l'autre chasseur
  (emplacement 1) reste intact. Sur l'écran de l'autre, l'ancienne arme reste affichée (pas de message de mise à jour).
- ~~L'entrée reste affichée en gris~~ : corrigé, voir « Texte de Change Equipment en blanc » plus bas.

### Pièces d'armure et apparence vue par les autres (12 décembre 2026)

- **Armure** : Kut-Ku Helm S → Malumofu Hood au petit coffre du hall 24 en ligne (2 instances natives). Le casque
  (pièce 2, fichier `0x08FE`) passe par l'emplacement 4, sans plantage ; l'autre chasseur reste intact.
- **Apparence chez les autres** : nouveau message entre programmes MHForever (signature `MHFX`, type `E`, version 1),
  envoyé après l'échange sur le socket de datagrammes du jeu, avec les 6 entrées d'équipement de `GameSys` (`+0x4C0`,
  12 octets chacune, arme en premier). Le jeu ne le voit jamais : le programme qui le reçoit
  1. recopie les entrées dans la fiche du pair (table `*0x09A0B544`, fiches à `+0x57C`, équipement à `+0x40`,
     associées par numéro de pièce) ;
  2. à l'image suivante, depuis la fonction du lobby `09A6DDD0` (objet du lobby en `a0`, MAC de chaque emplacement à
     `+0x50 + emplacement × 8`), fait mettre en file par le jeu un départ (`09A7CB38(file, emplacement)`) puis une
     arrivée (`09A7C9B8(file, emplacement, fiche + 0x20)`, file `*0x09B23690`). Le départ voit l'arrivée en attente
     et garde l'emplacement actif ; l'arrivée recharge le modèle depuis la fiche mise à jour.
- Résultat : l'autre instance voit la Golem Blade puis le Malumofu Hood sur le chasseur qui a changé, sans plantage ;
  il continue de se déplacer normalement.
- Non vérifié : messages « départ / arrivée » éventuels à l'écran, perte d'un message (pas de renvoi), plus de 2
  joueurs, autres versions que l'européenne.

### Texte de Change Equipment en blanc, et tests Windows (12 décembre 2026)

- **Le gris venait du texte lui-même.** Dans le hall, le menu du coffre lit sa propre liste d'identifiants de textes
  (u16 × 6 à `09B05068`, posée par `09AE65F0` quand `isHall`) au lieu de celle du village (`09B05058`). Son entrée 3,
  Change Equipment, vaut `0x12F`, un texte gris ; celle du village vaut `0x129`, en blanc.
- **Correction dans MHForever** : à la mise en place du lobby, avec `--hall-change-equipment`, l'identifiant de l'entrée
  3 du village est recopié dans la liste du hall (lu en mémoire, aucune valeur figée). Testé dans le hall 24 en ligne :
  l'entrée est blanche et ouvre toujours le sous-menu. Les entrées « Equipment » d'Arrange Items et Sell Item restent
  grises et refusées.
- **Tests sous Windows** (faits par l'utilisateur, MHForever 0.16.0 compilé sous Windows avec les modifications) :
  changement d'arme et d'armure au petit coffre d'un hall en ligne sur un serveur privé socom.cc, avec d'autres joueurs
  sur la même version. Le changement fonctionne et il est vu par les autres joueurs.

## Plus de 4 chasseurs : où le jeu bloque (12 décembre 2026)

Banc d'essai : 5 instances MHForever 0.16.0 natives, serveur ad hoc local, hall 24 (4 instances dedans, la 5ᵉ avec
`MHF_TRACE_ADHOC=1`).

### Qui refuse le 5ᵉ chasseur

- **Pas le serveur** : la 5ᵉ instance rejoint le groupe ad hoc (`MHP2Q023`, « connected »).
- **Le jeu** : juste après, il lit la liste des joueurs présents (`sceNetAdhocctlGetPeerList`, stub `0x0890E4C0`, via
  `088B0604`, qui remplit un tableau de MAC de 18 × 8 octets et un compteur à `0x09A1FE04`). En `088AE324`
  (`sltiu v1, v1, 4`), s'il y a déjà 4 autres joueurs ou plus, il met l'erreur `0x8052` (« Unable to enter because the
  room is full »), se déconnecte et quitte.
- Ce test seul se lèverait avec un patch d'une instruction, mais tout ce qui suit est dimensionné pour 4.

### Limites à 4 relevées

| Structure | Limite | Pourquoi ça ne s'agrandit pas simplement |
| --- | --- | --- |
| Table des pairs (`*0x09A0B544`) | ajout refusé au-delà de 4 (`0889C9A4`) | 4 fiches de `0xC8` à `+0x57C`, suivies d'une autre table de 4 fiches à `+0x89C` (utilisée par `08898980`, `0889AC14` lit `+0xBBD`), puis le compteur à `+0xEE3`. Une 5ᵉ fiche écraserait la table suivante. Environ 35 fonctions lisent ce compteur ou ces tables. |
| Emplacements de joueurs du lobby | 4 MAC à `lobby + 0x50 + 8 × k` | taille fixe dans l'objet du lobby |
| Fiches `NetPlayerData` de `GameSys` | 4 | tableau fixe |
| Emplacements de modèles | 6 dans les tables d'ObjManager | 5 chasseurs au plus avec l'emplacement de préparation ; au-delà, agrandir les tables de 48 entrées |
| Mémoire vidéo des modèles dans le hall | 4 emplacements | contournable comme l'emplacement de préparation (mémoire utilisateur) |
| Objets joueurs | probablement 4 | non vérifié |

### Conséquence

Dépasser 4 en modifiant le jeu d'origine demande de déplacer plusieurs structures et de corriger les décalages dans
des dizaines de fonctions : plusieurs semaines, et 5 ou 6 chasseurs au plus sans agrandir les tables de modèles.

Piste proposée pour MHForever : un **hall filtré**. La couche réseau de MHForever accepte N joueurs dans le même
groupe, mais ne présente à chaque jeu que 3 autres chasseurs (liste des pairs et datagrammes filtrés). Le jeu ne voit
jamais plus de 4 joueurs, donc ni le test « plein » ni les tables ne sont touchés ; les messages destinés à tous (chat,
par exemple) passeraient par le canal `MHFX`. Limite : deux joueurs ne voient pas forcément les mêmes chasseurs.
Non implémenté à ce stade.

## Repas de la cuisine Felyne à une table du hall (12 décembre 2026)

But : assis à une table du hall, un bouton en plus ouvre les mêmes choix que la vraie cuisine Felyne, sans
animation, son ni musique de repas. Trouvé avec PPSSPP (cuisine de la maison, puis hall hors ligne), implémenté et
testé dans MHForever (instances natives, hall 24 en ligne, serveur local).

### Ce que fait la cuisine

| Adresse | Rôle |
| --- | --- |
| `09A71A10` (lobby_task) | Automate « Order Food » de la cuisine (`+0x1C` l'état) : mise en place, fondu, menu, scène du repas, retour. Le son, la musique, la caméra et les animations des chefs viennent d'ici. |
| `*0x09CFB898` | L'objet cuisine (`game_sub.ovl`). Il existe aussi dans le hall. |
| `09C1C0F0` (kitchen, 1), `09C1C030` | Ce que l'automate règle avant le menu. |
| `09C1CAF0` | Ouverture du menu : Meal A, Meal B, « Today's Meals » selon le nombre de chefs (`09C1BFA0`). |
| `09C1CB38` | Menu, à chaque image : lit la manette, dessine, débite le prix (`0884FBA4(GameSys, -prix)`). Renvoie 1 commandé, -1 quitté, 0 ouvert. |
| `09C1E2F0`, `09C1C020`, `09C1DBA0` | Après paiement : tirage, repas marqué commandé, tirage des talents des 5 chefs (données des chefs dans `GameSys+0x696FC`, pas de l'objet cuisine). |
| `09C1B8A0` / `09C1B888` | Écrit / lit le drapeau « a mangé » (`GameSys+0x69936`), remis à zéro par une quête. |
| `09C1E758` | Effets du repas (`GameSys+0x69938` et suivants : vie, endurance, résistances…) et talents (`+0x69942`), avec leurs messages dans le journal à l'écran. |

`game_sub.ovl` est chargé à l'identique dans la cuisine et dans le hall (186 416 mots comparés).

### La place assise du hall

- Le chasseur assis : action `Player+0x288 = 8`, étape `Player+0x1D5 = 2` au repos.
- `09AABFA8` gère l'étape ; au repos (`09AAC0DC`), il lit les boutons pressés (`Player+0x484`) : □ se lever,
  ×, ○ et les directions des gestes assis. **△ n'est pas utilisé.**
- L'indication « □ : Stand Up » est dessinée par le guide d'action du HUD (`08835F7C`, cas `08836C08`) : texte
  `":"` + texte d'action (identifiants à `09B04DE0` et `09B0523A`), cadre `08838B08`, bouton `08838E0C`
  (sprite `0x35` □, `0x34` △, `0x32` ○). Les guides à deux lignes (porte du hall) mettent la seconde à `y = 0x20`.
  « Order Food » est l'identifiant à `09B05248`.

### Implémentation dans MHForever (option `--hall-felyne-meal`)

- Assis au repos, △ ouvre le menu de la cuisine (`09C1C0F0`, `09C1C030`, `09C1CAF0`) ; tant qu'il est ouvert, la
  place assise ne voit aucun bouton, et `09C1CB38` tourne à chaque image.
- Commandé : `09C1E2F0`, `09C1C020`, `09C1DBA0`, `09C1B8A0`, puis `09C1E758`. Pas de scène, de musique ni de
  caméra ; seuls les bips du menu lui-même restent.
- Refusé si le chasseur a déjà mangé depuis la dernière quête ou n'a aucun chef.
- Le guide affiche une seconde ligne « △ : Order Food » tant que le repas est possible, dessinée avec les
  fonctions du jeu.

### Tests (instances natives, hall 24 en ligne et hall hors ligne)

- Menu identique à celui de la cuisine : liste du jour (elle change selon le jour), « Order Food / Quit »,
  « 400z required. OK? ».
- Trois repas commandés : −400 z, « Health Increased! », Status à Health 130 (100 + 30). Aucun talent de chef
  n'est sorti sur ces trois repas : le tirage ne dépend que des chefs, des plats et du hasard, comme à la cuisine.
- ○ ferme le menu, le chasseur reste assis. Un second △ est refusé jusqu'à la prochaine quête.
- La ligne « △ : Order Food » clignote avec « □ : Stand Up », disparaît pendant le menu et après le repas.

Limites : version européenne seulement ; tests avec 2 chasseurs dans le hall ; aucun talent de chef observé.

## Limites des outils

- PPSSPP ne recompile que la **dernière** adresse de point d'arrêt ajoutée avant l'image suivante
  (`BreakpointManager::Update` ne retient qu'une adresse). Plusieurs ajouts dans la même image n'en activent
  qu'un. `tools/trace_calls.py` attend désormais 50 ms entre deux ajouts.
- Le flux de journal du WebSocket perd des messages quand le volume est élevé (écran de sélection) ; le
  journal de PPSSPP lui-même (sortie standard) est complet et a servi à la trace ci-dessus. Il grossit très vite
  (plusieurs Go en quelques minutes) : ne tracer les fonctions de calcul de talents qu'avec parcimonie.

## Prochaine étape proposée

1. Identifier les champs restants du bloc d'apparence (`+0x26`–`+0x3F` : couleurs et divers ; `+0xA0`–`+0xC7`)
   en faisant varier la couleur des cheveux et de la peau.
2. La conception côté remake est dans `REMAKE_HALL_EQUIP_DESIGN.md`.

## Reproduire

- `tools/trace_calls.py <secondes> <journal> nom=0xADRESSE …` : points d'arrêt en journalisation seule.
- La copie de `lobby_task` faite depuis la RAM pour l'analyse reste dans `game-mhfu/` (ignoré par Git) ;
  elle ne doit pas être publiée.
