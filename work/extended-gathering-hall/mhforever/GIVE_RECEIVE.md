# Give et Receive entre figurants

Sur ULES01213 v1.01, les participants à une même quête gardent leur échange natif. Pour les autres,
MHForever présente les chasseurs du hall par groupes de trois dans Give et prête une copie de la liste
au menu Receive. L’état de connexion du hall à +0x12D5 doit être présent dans cette copie pour que le
jeu confirme le don. Au contrôle de présence du destinataire, un figurant actif reste éligible.
Le groupe de quête ne change pas.

## Échanges MHFX T version 1

Le destinataire reçoit une offre privée toutes les 300 ms. Une annulation retire l’offre, qui expire
aussi après quatre secondes de silence. La confirmation vient du jeu. MHForever vérifie le pair,
le numéro de transaction et le contenu avant de confier la demande au traitement natif.

| Opération | Demande | Réponse |
| --- | --- | --- |
| Objet | 7, identifiant et quantité sur 4 octets | 8, 8 octets |
| Felyne | 17, identifiant sur 16 octets | 18, 136 octets |

Le destinataire peut répéter sa demande après 400 ms. Le donneur conserve le reçu pour répondre
aux doublons sans relancer le débit. Une déconnexion après débit et avant livraison de la réponse
peut encore faire perdre un don. Utiliser uniquement des sauvegardes de test.

## Essais Linux

Deux clients isolés dans le hall 22, sans quête commune, sur deux copies de Hunter. Après un premier
don de Méga Potion, les stocks passent de 5 et 5 à 4 et 6. Le retour de deux unités donne 6 et 4.
L’icône du Felyne Brian apparaît dans Receive et le jeu refuse le doublon déjà présent.

Après retrait de Brian dans la copie jetable du destinataire, Receive confirme sa réception.
Brian figure ensuite dans la réserve, page 2, au niveau 18 avec les mêmes trois talents.
Le donneur conserve Brian dans son équipe. Les valeurs d’attaque et de défense diffèrent
entre le Felyne actif et la réserve (106/170 contre 86/150). Le troisième personnage, qq,
n’a pas encore de cuisine et le jeu refuse le don pour ce motif.

Ces essais précèdent l’ajout du retrait immédiat à l’annulation. Contrôler ce point sous Windows,
ainsi que les pages supplémentaires et le comportement lors d’un départ.
