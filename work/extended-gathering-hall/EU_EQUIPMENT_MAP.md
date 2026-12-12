# Cartographie EU des fonctions d'équipement — 12 décembre 2026

Étape 1 des prochaines étapes du README : correspondance entre les fonctions de la référence japonaise
(mhp2g-decomp `05bb6de`, ULJM05500) et l'exécutable européen ULES01213 v1.01. Ce document ne contient
que des adresses et des noms, aucun code ni donnée du jeu.

## Exécutable de référence

- Source : `PSP_GAME/SYSDIR/BOOT.BIN` de l'ISO EU v1.01 du joueur (en clair, ELF MIPS, `.text` à `0x08804000`).
- Il est identique octet pour octet à l'exécutable de référence de MHForever (`EBOOT.BIN` déchiffré,
  SHA-1 `04b60ee797bd628faa0525ebd52186fa05967963`), hormis les 340 octets de signature en fin de fichier.
  Les symboles EU déjà vérifiés par MHForever (`games/mhfu/regions/ULES01213/symbols.toml`) s'appliquent donc.

## Méthode

1. `tools/map_eu_functions.py` découpe le `.text` EU en fonctions (cibles de `jal`, fins `jr ra`, prologues).
2. Les débuts de fonction JP viennent de `config/eboot.symbol_addrs.txt` et des `INCLUDE_ASM` de mhp2g-decomp.
3. Une fonction est associée quand une suite d'au moins 3 tailles consécutives JP n'apparaît qu'une fois dans
   un rayon de 32 Kio en EU (`size-run`). Les trous entre deux associations sont comblés par ordre quand le
   nombre de fonctions concorde (`order`, `order+size`).
4. Pour les zones où le code EU diffère, les appels (`jal`) des fonctions déjà associées sont comparés à
   l'ordre des appels du code source JP (`call-graph`).

Résultat global : 1 066 des 1 302 fonctions JP connues associées (`eu_function_map.tsv`). La méthode ne
contredit aucun symbole MHForever, mais elle n'en retrouve qu'un seul par elle-même (les autres sont hors des
suites nommées) : la confiance repose surtout sur les vérifications ci-dessous.

## Résultats pour le chantier équipement

| Groupe | JP → EU | Confiance | Vérification |
| --- | --- | --- | --- |
| EquipManager (54 méthodes, `rarity` … `dualWeaponAttribute`) | décalage constant **+0x8** (`rarity` `0885C834` → `0885C83C`) | Élevée | 54 tailles identiques à la suite ; `rarity` EU compare l'id à 1501 et lit la rareté aux décalages attendus dans les tables d'armes et d'armures EU déjà vérifiées (`0x08959FCC+2`, `0x08960B9C+2`, `0x08963254+5`). |
| PlayerManager (41 méthodes) | **−0x2948** (`makePlayer` `088DDF50` → `088DB608`, `loadPlayerModel` `088DE504` → `088DBBBC`, `getPlayerPtr` `088DF804` → `088DCEBC`) | Élevée | Tailles identiques ; les appels de `makePlayer` et `loadPlayerModel` tombent sur des fonctions ObjManager et PlayerManager associées indépendamment. |
| ObjManager (modèles du joueur) | **+0x8** (`bindPlayerModels` `08867EC8`, `bindPlayerWeapon` `08868234`, `acquirePlayerWeapon` `08866F6C`, `acquirePlayerSkin` `08866FB0`, `clearModel` `08868498`, `clearWeapon` `08868680`) | Élevée | Appelées par `makePlayer` / `loadPlayerModel` EU dans l'ordre du source. |
| GameSys, modèle du joueur | `playerBodyModelId` `0885187C`, `playerHasArmorModel` `08851C3C`, `GetWeaponModelID` `08851F20`, `playerSkinId` `08851FEC`, `playerClothingId` `088520A8` (décalage +0xD4) | Élevée | Ordre des appels de `loadPlayerModel` = ordre des arguments du source ; les cinq tailles JP s'enchaînent exactement en EU. |
| GameSys, début (`__ct`, `Game_clear_ck`, `Event_flag_set/clear`) | +0xBC | Élevée | `size-run`. |
| Player | décalage constant **−0x2948** : `__ct` `088CE05C`, `applyHairColor` `088CEAB8`, `pl_scope_chk` `088D27CC`, `player_modify` `088D2894`, `yure_move_hair` `088D2E04`, `refreshEquipmentColorSeries` `088D3A84`, `sw_set_sub` `088D61CC`, `activeSkill` `088D6A1C`, `Pl_PlateSkill_ck` `088D6A54`, `Pl_Skill_type_ck` `088D6AC8`, `bagAdd` `088D72A4`, `Pl_ClimbChk` `088DA324`, `Pl_bari_ck` `088DACA4` | Élevée | Appels de `makePlayer` (`applyHairColor`, `refreshEquipmentColorSeries`) et `player_mk` (`player_modify`) ; la fin de `Pl_bari_ck` tombe sur le début de PlayerManager EU ; chaque adresse suit un `jr ra` ; `activeSkill` a 121 appelants. |
| GameSys, noms d'équipement (`weaponBlademasterName` … `armorLegName`), `Event_flag_ck`, `em_moto_type_ck`, `itemBoxSize`, `bagQuantity` | non associées | — | Le code EU diffère ici (textes multilingues : la zone EU contient des fonctions de 12 et 32 octets au lieu de 44). À retrouver par les appelants. |

## Ce que cela permet pour le changement d'équipement au coffre

Le chemin natif à étudier s'appuie maintenant sur des adresses EU : éligibilité (`isEquippable` `0885DD9C`,
`armorEligibilityFlags` `0885DC30`), statistiques et talents (`equipmentValue` `0885D300`, `skillValue`
`0885CF9C`, `activeSkill`), couleurs (`refreshEquipmentColorSeries`), puis rechargement du modèle et de l'arme
(`loadPlayerModel`, `acquirePlayerWeapon`, `bindPlayerModels`, `bindPlayerWeapon`, `requestLoadWeaponMotion`
`088DBD98`).

## Limites

- Analyse statique uniquement : rien n'a encore été observé en jeu.
- Les associations `order` du TSV sont moins sûres que `size-run`.
- Le code des menus du hall et du coffre se trouve dans les overlays (`lobby_task.ovl` …), non couverts ici.
- Les décalages des champs des structures (GameSys, Player, NetPlayerData) ne sont pas encore vérifiés en EU.
