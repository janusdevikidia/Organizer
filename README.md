# Organizer

Tâches, calendrier, notes et concentration dans une application web rapide, installable et utilisable hors ligne.
Sans compte ni serveur : les données restent dans ton navigateur.

## Fonctionnalités

- **Trois onglets** : Tâches, Calendrier, Projets
- **Ajout en une ligne** ; coller une liste crée une tâche par ligne
- **Projets** : tâches visibles sous chaque projet, vues rapides (échéances, épinglées, plus tard, terminées) et projets triables
- **Saisie naturelle** : « Dentiste mardi à 14h » règle la date et l'heure
- **Aides locales** : projet proposé, tâche « à faire d'abord », journée trop chargée, tâches souvent reportées
- **Préparer ma journée** : les retards se trient un par un
- **Habitudes** quotidiennes avec série de jours
- **Listes réutilisables** : courses, valise, ménage
- **Rappels** : export d'une tâche vers l'agenda du téléphone (.ics)
- **Et aussi** : sous-tâches, répétitions, minuteur, statistiques, recherche, annulation, thème sombre, hors ligne, sauvegarde

## Mise en ligne (GitHub Pages)

**Settings → Pages → Deploy from a branch**, branche principale, dossier **/ (root)**.

## En local

```bash
python -m http.server
```

Puis ouvrir http://localhost:8000. N'importe quel serveur de fichiers statiques convient.

## Bon à savoir

- Chaque appareil et chaque navigateur a ses propres données. Utilise **Réglages → Exporter** pour sauvegarder ou transférer.
- Le minuteur prévient uniquement tant que l'application reste ouverte.

## Licence

MIT
