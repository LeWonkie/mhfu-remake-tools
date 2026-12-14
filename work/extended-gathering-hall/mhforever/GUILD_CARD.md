# Guild Card · premières vérifications EU · 14 décembre 2026

Deux essais locaux de Give de 1 vers 5 dans le hall 24 avec le patch 0028. Les joueurs étaient membres de la
même quête et se voyaient dans la table native. Au premier essai le destinataire avait un dialogue ouvert,
au second il était libre. Dans les deux cas, le jeu a indiqué « Unable to send Guild Card ». Les deux cartes
mémoire de test contenaient des fichiers MHP2NDG.BIN identiques et le même personnage était chargé.

## Ce que montrent les traces

Avec `MHF_HUB_TRACE=1`, chaque essai montre six envois de 810 octets par le client 1 et six réponses de
70 octets par le client 5. Les deux directions utilisent 64/04 v16. La MAC cible est à +14 dans le datagramme.
D’autres échanges de 74 octets portent aussi le code 64/04. Relayer aveuglément toute cette famille
inclurait des messages sans rapport avec le don.

Le menu Receive de la page 2 décrit la réception d’un objet ou d’un compagnon Felyne. Il liste le joueur
connu de 5. Rien ici ne permet d’affirmer qu’il est nécessaire à la réception d’une carte.

## Lecture du programme européen

- `0889D8A8` compose les messages. La branche `0889D950` copie huit octets de GameSys + 0x679A0,
  puis lit la carte à GameSys + 0x67758, avec un pas de 0x2E0. Les morceaux 0 à 4 font 736 octets
  et le dernier 536, soit 4 216 octets utiles. Le bloc envoyé a une taille fixe de 0x2FC.
- `0889B2D8` appelle `088FC810` avec l’identifiant reçu (+0x0C), les données (+0x14) et les deux
  champs de fin (+0x2F8, +0x2F4). Le résultat alimente la réponse de type 1 à `0889B300`.
- `088FC870` compare l’identifiant reçu aux huit octets locaux de GameSys + 0x679A0.
  En cas d’égalité, la fonction retourne immédiatement zéro. Les douze réponses observées portent
  ce résultat et les indices 0 à 5. C’est cohérent avec un rejet de sa propre carte.
- À `0889B310`, l’émetteur avance au morceau suivant ou, au sixième, appelle `088FC724`.

## Prochain contrôle

Rejouer avec deux personnages créés indépendamment, d’abord dans la même quête. Vérifier le résultat
à l’écran et dans Card List, puis comparer avec les échanges entre figurants. Conserver les validations
natives, y compris le refus de sa propre carte. Le kit Windows accepte deux dossiers de sauvegarde.
Les traces brutes contiennent des données de personnage et restent locales.
