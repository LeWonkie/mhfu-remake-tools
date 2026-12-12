# Changement d'équipement dans le hall : conception pour le remake

Statut : proposition, 12 décembre 2026. Rien n'est implémenté.

Le remake est natif (Windows, Linux, Android). Les limites matérielles de la PSP (2 Mo de VRAM, 4 emplacements
de modèles réservés) n'expliquent que le comportement du jeu d'origine. Les contraintes qui restent sont
logiques ; elles sont tirées des observations de `HALL_BOX_FINDINGS.md`.

## Ce que fait le jeu d'origine

| Point | Comportement observé | Adresse (EU) |
| --- | --- | --- |
| Menu | Trois entrées du coffre sont refusées dans le hall, par le même test `isHall` : Change Equipment, Arrange → Equipment, Sell → Equipment. Le coffre d'équipement entier est donc inaccessible. | `09ADCD20`, `09AE2C6C`, `09AE307C` |
| Échange local | Les nouvelles pièces sont chargées dans l'emplacement de modèle **1**, fixé dans le code, puis rattachées au joueur 0. | `09A7D900` |
| Hall en ligne | L'emplacement 1 contient le premier autre chasseur. Essai avec le verrou retiré : seul, le changement fonctionne (y compris de type d'arme) ; avec un chasseur dans l'emplacement 1, le jeu plante pendant le chargement. | `09ADCD30` (patch d'essai), `088D592C` (plantage) |
| Apparence envoyée | Un bloc de `0xC8` octets (message `0xCE`), **une seule fois, à l'arrivée**. | `0889AF48` → `0889C914` |
| Mise à jour | Inexistante : un bloc reçu pour une adresse MAC déjà connue est ignoré. | `0889C914` |
| Capacité | Table des pairs limitée à 4, 4 emplacements de modèles, file d'arrivées de 8 entrées. | `0889C9A4`, `09A6C7C0`, `0x09B23268` |

## Exigences

Décision du 12 décembre 2026 : **aucune compatibilité avec les clients PSP ou PPSSPP non modifiés.** Le remake
ne parle qu'à d'autres clients du remake ; son protocole peut s'écarter librement de celui du jeu d'origine.

1. Changer d'équipement au coffre du hall avec les **mêmes règles** qu'à la maison : validation de chaque pièce,
   recalcul des statistiques et des talents, couleurs, sets sauvegardés.
2. Les autres joueurs voient la nouvelle apparence **sans que le joueur quitte le hall**.
3. Aucune limite à 4 dans ce chemin : ni emplacement de préparation partagé, ni table de taille fixe.
4. Un joueur qui arrive après un changement reçoit l'apparence à jour.

## Conception

### 1. Modèle du joueur local : double tampon par joueur

- Chaque chasseur possède son propre modèle actif et, pendant un changement, un modèle « en préparation » qui
  n'appartient qu'à lui. Plus d'emplacement de préparation partagé : c'est ce qui casse le jeu d'origine.
- Le chargement se fait hors de la boucle d'image. Quand il est prêt, l'échange est atomique à une image donnée :
  détacher l'ancien modèle et l'ancienne arme, attacher les nouveaux, réappliquer cheveux et couleurs. C'est la même
  suite que `09A7D900` (`clearModel`/`clearWeapon` puis `bindPlayerModels`/`bindPlayerWeapon`), sans l'emplacement 1.
- Si le chargement échoue, le modèle actif reste en place et le changement est annulé côté réseau aussi.

### 2. Règles : réutiliser le chemin de la maison

- Le sous-menu existe déjà (`09ADF650` → `09ADFB30` → validation `09AA1438`). Le remake appelle exactement la même
  logique que pour le coffre de la maison ; la condition `isHall` du menu principal disparaît.
- Le rangement et la vente d'équipement sont bloqués par le même test (`09AE2C6C`, `09AE307C`). Leur code ne
  dépend de rien de propre au village (voir `HALL_BOX_FINDINGS.md`) : c'est un choix de conception. Le remake les
  ouvre, ce qui donne au hall le même coffre qu'à la maison.
- Le recalcul des statistiques et des talents reste celui de la maison.

### 3. Réseau : message « apparence mise à jour »

Contenu : le même bloc que le message d'arrivée (`0xCE`), plus un numéro de version.

| Champ | Contenu |
| --- | --- |
| Identifiant du joueur | Celui de la session (l'adresse MAC dans le jeu d'origine) |
| Version d'apparence | Entier croissant, propre au joueur, +1 à chaque changement validé |
| Bloc d'apparence | Nom, couleurs, 6 pièces `{classe, pièce, identifiant}`, champs annexes |

Règles :

- L'émetteur envoie le message à tous dès que le changement est **validé localement**, avant même la fin de son
  propre chargement : chacun charge en parallèle.
- Le récepteur **remplace** la fiche du joueur si la version reçue est plus grande que celle qu'il connaît, et
  ignore sinon. C'est l'inverse de `0889C914`, qui ignore toute fiche déjà connue.
- Fiabilité : accusé de réception par pair, comme les messages d'arrivée existants. En plus, la version
  d'apparence est ajoutée aux messages d'état qui circulent en continu (0x4A/0xBA dans le jeu d'origine) : un pair
  qui voit une version plus récente que la sienne demande le bloc complet.
- Le message d'arrivée porte toujours l'apparence et la version courantes, ce qui couvre l'exigence 4.
- Le protocole étant propre au remake, la carte de guilde (message `0x32A` d'origine) peut simplement lire
  l'équipement courant au moment où on la consulte, au lieu d'être envoyée une fois à l'arrivée.

### 4. Capacité

- Fiches de pairs, fiches joueur, modèles et file d'arrivées sont dimensionnés par la capacité du hall,
  un paramètre du serveur, et non par des constantes. Aucun tableau ne suppose 4 ou 6 joueurs.
- La limite « 4 pairs » de `0889C9A4` est une règle à réécrire, pas une contrainte du remake.

## Cas limites

| Cas | Comportement attendu |
| --- | --- |
| Changement pendant l'arrivée d'un autre joueur | Le nouvel arrivant reçoit la version courante ; s'il reçoit d'abord l'ancienne, la mise à jour suivante la remplace (version plus grande). |
| Plusieurs changements rapides | Chaque récepteur ne charge que la dernière version ; un chargement en cours pour une version dépassée est abandonné. |
| Message perdu | Rattrapé par la version portée dans les messages d'état. |
| Le joueur quitte le hall pendant un chargement | Le chargement est abandonné, la fiche supprimée. |
| Joueur en animation (geste, assis) | L'échange attend la fin de l'animation, ou l'interrompt comme le fait la maison : à vérifier sur le jeu d'origine. |

## Questions ouvertes

1. **Champs non identifiés du bloc d'apparence** (`+0x26`–`+0x3F`, `+0xA0`–`+0xC7`) : à relever en variant
   cheveux, peau et voix.

## Tests à prévoir dans le remake

- Deux clients dans le hall : A change d'arme, B voit la nouvelle arme sans que A sorte.
- Quatre clients puis cinq et plus : aucune fiche ni aucun modèle d'un autre joueur n'est touché par le changement.
- Message de mise à jour volontairement perdu : B se resynchronise via la version.
- Dix changements en une seconde : B finit sur la dernière apparence, sans fuite de modèles.
- Un client arrive juste après un changement : il voit l'apparence à jour.
