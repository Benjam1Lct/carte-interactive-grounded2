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

## Un joueur par appareil
En haut de la carte, choisis ton joueur : « Guider dans le jeu », « Placer dans le jeu » et les itinéraires sont alors pour toi. Sur le PC d'un joueur relié, la carte le reconnaît seule ; un téléphone ou une tablette demande une fois, puis s'en souvient. Le guide s'arrête tout seul quand l'objet est ramassé.

Pour ouvrir la carte sur un téléphone : **Réglages** montre un QR code. L'appareil doit être sur le même réseau. S'il ne charge pas, `carte/journal.txt` dit s'il est arrivé jusqu'au PC (lignes « [arrivée] »).

## Guider les autres joueurs
« Guider dans le jeu » et « Placer dans le jeu » agissent sur le PC du joueur choisi. « Placer » y utilise la souris et le clavier quelques secondes, seulement quand on appuie sur le bouton. Chaque autre joueur installe pour cela un petit client, une seule fois, sur son PC :
1. Il ouvre la carte sur son PC (http://grounded.local, sur le même réseau que toi), puis **Réglages**, **Télécharger le petit client**. Il peut aussi télécharger ce projet.
2. Il décompresse le dossier et lance `Installer.cmd` (`Installer (joueur).cmd` dans ce projet).

Ensuite, tout est automatique : le client démarre avec son jeu, trouve la carte sur le réseau et s'arrête avec le jeu. Il se met aussi à jour tout seul, depuis le PC qui fait tourner la carte. Il n'accepte que les fichiers signés par la carte d'où vient son .zip (un client installé depuis ce projet ne se met pas à jour : télécharge-le plutôt depuis la carte). Si une nouvelle version ne démarre pas, il remet l'ancienne. Il lui faut Grounded 2 sur Steam, Node.js et Python, mais pas la carte. Pour l'enlever : `Désinstaller (joueur).cmd`, ou `Desinstaller.cmd` dans `%LOCALAPPDATA%\Guide Grounded 2`.

## Itinéraires
Les chemins suivent le sol praticable du jeu. Les sauts et la nage sont vérifiés contre le décor : un passage bouché par un mur est écarté. Là où le sol du jeu s'interrompt (toits, étagères, étages), la carte cherche un passage dans l'espace libre et indique de combien il faut monter ou descendre. Si l'objet est enfermé dans une paroi, le tracé s'arrête juste devant et le dit. Les bases que vous construisez ne sont pas prises en compte.
Pour une créature, le guide suit la plus proche encore en vie autour de toi ; s'il n'y en a pas, il t'emmène là où elle apparaît.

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
