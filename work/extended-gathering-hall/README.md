# MHForever — Extended Gathering Hall

**État du projet : 10 décembre 2026 — recherche expérimentale, non jouable.**

Projet communautaire indépendant visant à étendre les fonctionnalités multijoueurs de Monster Hunter Freedom Unite dans MHForever. Il ne s'agit pas d'une version officielle de MHForever ni d'une nouvelle distribution du jeu.

## Objectifs

- Changer d'arme, d'armure et de set d'équipement depuis le coffre du hall.
- Commander des repas Felyne depuis la table du hall, sans quitter la session.
- Étudier la possibilité de dépasser quatre chasseurs dans un même hall.
- Accueillir 250 joueurs simultanés répartis sur l'infrastructure, les halls et les salles.
- Conserver sans modification les zones solo et les mécaniques de chasse.

## Avancement

| Chantier | État au 10 décembre |
| --- | --- |
| Étude de faisabilité | Rapport technique établi le 9 décembre. |
| Équipement | Structures de référence et points d'intégration potentiels identifiés ; fonctions du hall à cartographier et à valider sur l'édition EU. |
| Cuisine Felyne | Structures de référence et piste d'intégration identifiées ; validation native, coûts et cycle des repas non établis. |
| Hall étendu | Limites des tables de joueurs, modèles et diffusion réseau identifiées ; aucune augmentation validée. |
| Infrastructure 250 joueurs | Approche par répartition des salles retenue comme hypothèse d'architecture ; aucun test de charge réel effectué. |
| Toolkit Phase 1B | Prototype hors dépôt créé ; 10/10 tests synthétiques rapportés le 9 décembre. Son archive et son code ne sont pas inclus dans cette publication. |
| Intégration MHForever | Aucun correctif de production, aucun nouveau symbole EU vérifié, aucune instrumentation connectée au jeu. |

## Résultats techniques de l'étude

L'étude statique s'appuie sur les références MHForever (commit `4c3f046`, v0.15.0), mhp2g-decomp (`05bb6de`) et aemu_postoffice (`d26abc5`). Ces révisions sont celles du rapport du 9 décembre, non une affirmation sur leurs dernières versions.

### Équipement — priorité Phase 1B

Les structures GameSys, PlayerManager, EquipManager et NetPlayerData fournissent des pistes pour retrouver le chemin de modification de l'équipement. Le rapport identifie aussi des mécanismes existants de hooks hôte, notamment dans les menus et le coffre de fournitures. Ce ne sont pas encore des hooks du coffre du hall.

Le travail restant porte sur l'initialisation du menu, la confirmation, l'appartenance et l'éligibilité des objets, les sets sauvegardés, la synchronisation des structures du joueur, le rechargement du modèle et des animations, le recalcul des statistiques et talents, puis la transmission de l'apparence aux autres joueurs. Toute écriture devra emprunter un chemin natif vérifié ; pas de modification partielle de sauvegarde.

### Cuisine

La référence japonaise indique que la cuisine possède une scène et un état propres, et que les talents de repas sont utilisés par les mécanismes natifs du jeu. L'hypothèse consiste à présenter un menu dans le hall et à réutiliser les règles natives sans changement de scène, qui risquerait de rompre la session. Les fonctions de validation, les champs écrits, les coûts, restrictions, effets, consommation et résidence des overlays restent à confirmer pour l'édition européenne.

### Capacité et serveur

La présence de tableaux dimensionnés pour un nombre fixe de joueurs et de modèles, ainsi que l'envoi des diffusions à chaque pair, impose des contraintes côté client. L'augmentation du nombre de chasseurs dans un hall relève donc d'une investigation distincte de la capacité totale du serveur.

L'objectif de 250 joueurs signifie 250 connexions simultanées **au total**, réparties entre groupes et éventuellement instances, et non 250 chasseurs dans le même hall. Le service aemu_postoffice est une base candidate. Ses limites de configuration ne constituent pas une mesure de capacité en conditions réelles. Des tests de charge isolés sont nécessaires pour observer CPU, mémoire, débit, latence, pertes, déconnexions et stabilité.

## Validation

Le compte rendu du prototype Phase 1B indique 10 tests synthétiques réussis. Ils ne démontrent ni la compatibilité avec un exécutable régional, ni le fonctionnement en jeu, ni la capacité réseau. Le toolkit, comprenant notamment `toolkit.py`, des fixtures, tests, README, `VALIDATION.md` et `FINDINGS.md`, existe sous la forme d'une archive de travail distincte ; celle-ci n'a pas pu être récupérée pour être publiée dans ce commit. Les résultats synthétiques n'ont pas été réexécutés pour cette publication.

Le blocage principal est l'absence d'une copie locale exploitable de l'exécutable EU ULES01213 v1.01, issue d'une copie légitime du jeu. Les adresses de la référence japonaise ULJM05500 ne sont pas transposables par un simple décalage. Aucun nouvel offset EU n'est considéré comme validé.

## Prochaines étapes

1. Cartographier et confirmer les fonctions européennes de gestion d'équipement à partir d'une copie locale du jeu.
2. Préparer une instrumentation en lecture seule et vérifier le comportement du hall, les overlays et la synchronisation entre deux clients.
3. Valider le chemin complet d'équipement, y compris les refus et la persistance, avant toute modification en jeu.
4. Cartographier et valider le cycle natif des repas.
5. Implémenter un générateur de charge aemu_postoffice isolé et mesurer progressivement la capacité réelle de l'infrastructure.
6. Étudier l'extension du hall au-delà de quatre chasseurs sans altérer les quêtes ni les zones solo.

## Références et contenu

- [MHForever — projet officiel](https://github.com/Mango77x/MHForever)
- [Documentation MHForever au commit étudié](https://github.com/Mango77x/MHForever/tree/4c3f046/docs)
- [Règles de contribution](https://github.com/Mango77x/MHForever/blob/4c3f046/CONTRIBUTING.md)

Ce document présente un état d'avancement et ne distribue aucun exécutable, ROM, ISO, sauvegarde, contenu extrait du jeu ou code propriétaire. Il ne modifie pas le dépôt officiel, et ne constitue pas une annonce de fonctionnalité disponible.
