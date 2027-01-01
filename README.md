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

L'installateur trouve le jeu et les sauvegardes, fabrique la carte (compte une bonne demi-heure, sans rien faire), puis met en place le lancement automatique. Il te demande ton accord avant chaque ajout.

Windows peut afficher un avertissement pour un fichier venu d'Internet. Les fichiers `.cmd` et `.mjs` s'ouvrent avec le Bloc-notes : tu peux lire ce qu'ils font avant d'accepter. Si Windows refuse, ne désactive pas ses protections : récupère plutôt le projet avec `git clone`.

## Utiliser
- **Avec le jeu** : la carte s'ouvre quand tu lances Grounded 2 et se ferme environ 2 minutes après.
- **Sans le jeu** : `Lancer la carte.cmd`.
- **Adresse** : http://localhost:4180 sur le PC, http://grounded.local sur les autres appareils du même réseau (avec `http`, pas `https`).
- Dans la carte, **Connexion au jeu** permet de choisir ta sauvegarde.

## Un joueur par appareil
« Guider dans le jeu » et « Placer dans le jeu » demandent pour qui : un joueur, plusieurs ou tout le monde. Le dernier choix est proposé en premier. Le joueur choisi en haut de la carte sert aux fiches (sac, niveaux d'outils).

Réglages > « Carte dans le jeu » remplace l'onglet Carte du menu du jeu (touche M) par cette carte, sur le PC qui la fait tourner. C'est une image posée par-dessus : rien n'est changé dans le jeu, et la recherche s'y fait avec ton clavier : clique dans le champ et écris. Entrée, Échap ou un clic ailleurs rend les touches au jeu.

« Placer dans le jeu » affiche une épingle par-dessus le jeu, sans chemin. Tu peux en poser autant que tu veux ; elles s'effacent quand tu ramasses l'objet ou avec « Retirer ».

Si ton omni-outil est trop faible pour une ressource, sa fiche te le dit avant que tu y ailles.
Si un objet est caché dans quelque chose (mallette, arrosoir, thermos…), la fiche et le guide en jeu le disent, avec le code quand il en faut un. Ils préviennent aussi quand une roche fissurée, de la rouille ou des racines barrent le passage, et avec quoi les casser : la bombe qu'il faut, si tu l'as dans ton sac, si elle est dans vos coffres, ou si la recette reste à débloquer. Ce que vous avez déjà cassé est lu dans la sauvegarde. Le guide contourne les zones froides quand un autre chemin existe.

Pour ouvrir la carte sur un téléphone : **Réglages** montre un QR code. L'appareil doit être sur le même réseau. S'il ne charge pas, `carte/journal.txt` dit s'il est arrivé jusqu'au PC (lignes « [arrivée] »).

## Guider les autres joueurs
« Guider dans le jeu » et « Placer dans le jeu » agissent sur le PC de chaque joueur choisi. Chaque autre joueur installe pour cela un petit client, une seule fois, sur son PC :
1. Il ouvre la carte sur son PC (http://grounded.local, sur le même réseau que toi), puis **Réglages**, **Télécharger le petit client**. Il peut aussi télécharger ce projet.
2. Il décompresse le dossier et lance `Installer.cmd` (`Installer (joueur).cmd` dans ce projet).

Ensuite, tout est automatique : le client démarre avec son jeu, trouve la carte sur le réseau et s'arrête avec le jeu. Il se met aussi à jour tout seul, depuis le PC qui fait tourner la carte. Il n'accepte que les fichiers signés par la carte d'où vient son .zip (un client installé depuis ce projet ne se met pas à jour : télécharge-le plutôt depuis la carte). Si une nouvelle version ne démarre pas, il remet l'ancienne. Il lui faut Grounded 2 sur Steam, Node.js et Python, mais pas la carte. Pour l'enlever : `Désinstaller (joueur).cmd`, ou `Desinstaller.cmd` dans `%LOCALAPPDATA%\Guide Grounded 2`.

## La carte sur plusieurs PC
Un autre joueur peut aussi installer la carte complète, avec `Installer.cmd` : elle s'ouvre alors chez lui même si ton PC est éteint. Une seule carte tourne à la fois sur le réseau : le premier PC qui lance le jeu l'ouvre, les autres s'y relient, et un autre prend la suite s'il s'arrête. Les points posés à la main et les objets cochés à la main restent sur le PC où tourne la carte.

## Chemins
Les chemins suivent le sol praticable du jeu, puis la carte finit le trajet pas à pas sur les vraies formes solides du décor : marche, sauts de 2,3 m de haut au plus, chutes de quelques mètres, nage, entrées de grottes. Elle ne propose jamais de grimper une paroi ni de traverser un mur. Quand aucun accès à pied n'existe, le tracé s'arrête au plus près et dit combien il manque en hauteur : il faut alors construire ou planer. Les bases que vous construisez ne sont pas prises en compte. Le premier calcul vers un endroit difficile peut prendre une dizaine de secondes.
Le guide se sert des tubes S.T.P. que vous avez débloqués quand ils raccourcissent le chemin : il emmène d'abord au tube le plus utile, dit quelle destination choisir, puis reprend après la téléportation. La carte montre les deux tubes. Il évite aussi les pentes de plus de 60°, où le personnage glisse, et les sauts où l'on ne tiendrait pas à l'arrivée ; il n'en propose un que s'il n'a rien trouvé d'autre.

Pour descendre, il tient compte de ce que chacun a sur lui : chute libre jusqu'à 19 m (le jeu ne blesse qu'à partir de 22 m environ), vol plané avec un duvet de pissenlit ou sur l'araignée. Le trajet change tout seul quand on monte sur sa monture ou qu'on prend un pissenlit.

Pour récolter sans rouvrir la carte, coche « Enchaîner » au moment de guider : dès que l'objet est ramassé (ou s'il n'est plus là), le guide passe au plus proche du même genre. Les endroits déjà vidés ne reviennent pas avant 30 minutes.

Touche un joueur sur la carte pour ouvrir sa fiche : « Guider dans le jeu » mène jusqu'à lui et suit ses déplacements.

Pour une créature, le guide suit la plus proche encore en vie autour de toi ; s'il n'y en a pas, il t'emmène là où elle apparaît.

## Quand le jeu est mis à jour
Le suivi en direct essaie de s'adapter tout seul. La carte te prévient dans « Connexion au jeu » s'il faut la refaire : ferme le jeu, puis lance `Mettre à jour la carte.cmd`. Si le jeu a trop changé, l'ancienne carte reste en place et un message l'explique.

## Désinstaller
Lance `Désinstaller.cmd`, puis supprime le dossier.

## Ce que fait la carte, et ne fait pas
- Les fichiers du jeu, les sauvegardes et la mémoire du jeu sont **seulement lus**.
- Rien n'est envoyé sur Internet. Si tu l'acceptes, les appareils de ton réseau peuvent ouvrir la carte.
- La carte n'utilise jamais la souris ni le clavier du jeu (sauf les lettres que tu tapes dans un champ de la carte affichée dans le jeu, qui vont au champ) : le guide et les épingles sont seulement affichés par-dessus.
- Ferme la carte avant de lancer un autre jeu protégé par un anti-triche.

## Dossiers
- `carte/` : le serveur, l'installateur, le suivi de la partie, le guide en jeu et le site (`carte/web/`)
- `essai/` : les outils qui fabriquent la carte à partir du jeu
- `outils/ooz-wasm/` : décompression, bibliothèque tierce sous licence GPL-3.0

## Licence
Le code est sous licence [GPL-3.0](LICENSE). Il inclut [ooz-wasm](https://github.com/SnosMe/ooz-wasm), d'Alexander Drozdov, sous la même licence.
Grounded 2, ses images, ses textes et ses données appartiennent à leurs auteurs et ne sont pas couverts par cette licence. Le logiciel est fourni sans garantie.
