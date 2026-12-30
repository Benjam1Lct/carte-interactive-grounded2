# Carte Grounded 2

Carte interactive de Grounded 2, en français, qui tourne sur ton PC : objets, lieux, souterrains, abysses, quêtes, établi, itinéraires, position des joueurs en direct et guide dessiné par-dessus le jeu. Elle s'ouvre aussi sur téléphone et tablette.

Projet de fan, non affilié à Obsidian ni à Xbox. Aucune image ni donnée du jeu n'est fournie ici : la carte est fabriquée sur ton PC, à partir de ton propre exemplaire. Ne partage pas les fichiers fabriqués.

## Il faut
- Windows 10 ou 11
- Grounded 2 **sur Steam** (la version Xbox / Game Pass n'est pas prise en charge)
- environ 8 Go libres
- Node.js 20 ou plus et Python 3.9 ou plus, 64 bits : l'installateur propose de les installer s'ils manquent

## Installer
1. Télécharge le projet : bouton vert **Code**, puis **Download ZIP** (ou `git clone`).
2. Mets le dossier à l'endroit où il restera (pas dans « Téléchargements »). Si c'est un .zip : clic droit, **Extraire tout**.
3. Ferme le jeu, puis double-clique sur `Installer.cmd`.

L'installateur trouve le jeu et les sauvegardes, fabrique la carte (plusieurs minutes), puis met en place le lancement automatique. Il te demande ton accord avant chaque ajout.

Windows peut afficher un avertissement pour un fichier venu d'Internet. Les fichiers `.cmd` et `.mjs` s'ouvrent avec le Bloc-notes : tu peux lire ce qu'ils font avant d'accepter. Si Windows refuse, ne désactive pas ses protections : récupère plutôt le projet avec `git clone`.

## Utiliser
- **Avec le jeu** : la carte s'ouvre quand tu lances Grounded 2 et se ferme environ 2 minutes après.
- **Sans le jeu** : `Lancer la carte.cmd`.
- **Adresse** : http://localhost:4180 sur le PC, http://grounded.local sur les autres appareils du même réseau (avec `http`, pas `https`).
- Dans la carte, **Connexion au jeu** permet de choisir ta sauvegarde.

## Quand le jeu est mis à jour
Le suivi en direct essaie de s'adapter tout seul. La carte te prévient dans « Connexion au jeu » s'il faut la refaire : ferme le jeu, puis lance `Mettre à jour la carte.cmd`. Si le jeu a trop changé, l'ancienne carte reste en place et un message l'explique.

## Désinstaller
Lance `Désinstaller.cmd`, puis supprime le dossier.

## Ce que fait la carte, et ne fait pas
- Les fichiers du jeu, les sauvegardes et la mémoire du jeu sont **seulement lus**.
- Rien n'est envoyé sur Internet. Si tu l'acceptes, les appareils de ton réseau peuvent ouvrir la carte.
- Le bouton « Placer dans le jeu » est le seul à utiliser la souris et le clavier, et seulement quand tu cliques dessus.
- Ferme la carte avant de lancer un autre jeu protégé par un anti-triche.

## Dossiers
- `carte/` : le serveur, l'installateur, le suivi de la partie, le guide en jeu et le site (`carte/web/`)
- `essai/` : les outils qui fabriquent la carte à partir du jeu
- `outils/ooz-wasm/` : décompression, bibliothèque tierce sous licence GPL-3.0

## Licence
Le code est sous licence [GPL-3.0](LICENSE). Il inclut [ooz-wasm](https://github.com/SnosMe/ooz-wasm), d'Alexander Drozdov, sous la même licence.
Grounded 2, ses images, ses textes et ses données appartiennent à leurs auteurs et ne sont pas couverts par cette licence. Le logiciel est fourni sans garantie.
