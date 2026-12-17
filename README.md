# Zoom-Rätsel: Multiplayer-Bilderratespiel

## Funktionen
- Öffentliche Startseite; beliebige Besucher können einen Raum mit zufälliger vierstelliger PIN eröffnen.
- Ein Spielleiter ohne eigene Ratefunktion, inklusive Präsentationsmodus (Bild links ca. 70 %, Punkte/Chat rechts ca. 30 %).
- Bis zu 20 Mitspieler pro Raum, Smartphone-optimiert, Einladungslink mit vorbefüllter PIN.
- Reihum Bilder hochladen; Startzoom 8×, durch Tippen/Klicken schrittweise herauszoomen.
- Live-Chat, manuelle Auswahl der richtigen Antwort, Punktestand, Runden überspringen, Spiel pausieren.
- Wiederverbinden nach Netzunterbrechung im gleichen Browser über lokale Sitzungstokens.
- Bilder werden im Browser auf maximal 1500 Pixel skaliert und als JPEG komprimiert.

## Lokal starten
Node.js 20+ installieren, im Projektordner `npm install` und `npm start` ausführen. Dann `http://localhost:3000` öffnen. Im gleichen WLAN können Smartphones `http://LOKALE-IP:3000` aufrufen (Firewall beachten).

## Auf Render veröffentlichen (ohne GitHub)
Render kann ein **bereits veröffentlichtes Docker-Image** aus einer Container-Registry als Web Service ausführen. Render nimmt nicht einfach eine ZIP-Datei als laufenden Node.js-Dienst entgegen. Ohne GitHub benötigt man daher eine Container-Registry (z. B. Docker Hub) und einen einmaligen Build/Push des Images auf einem Rechner mit Docker.

Beispiel nach Einrichtung eines Docker-Hub-Kontos und Installation von Docker:

```sh
docker login
docker build -t DEIN_DOCKERHUB_NAME/zoom-raetsel:1.0 .
docker push DEIN_DOCKERHUB_NAME/zoom-raetsel:1.0
```

In Render: **New > Web Service > Existing Image**, das öffentliche Image `docker.io/DEIN_DOCKERHUB_NAME/zoom-raetsel:1.0` auswählen; Instance Type **Free** (sofern verfügbar). Der Server verwendet automatisch `PORT` von Render. Health-Check-Pfad: `/health`. Nach dem Deployment gibt Render eine HTTPS-Adresse wie `https://DEIN-SERVICE.onrender.com` aus. **Nur diesen Link** erhalten die Mitspieler. Sie brauchen weder Docker noch ZIP-Datei.

## Grenzen der ersten Version
- Räume, Bilder, Chat und Punkte liegen ausschließlich im RAM. Bei Neustart, Redeploy oder Einschlafen des kostenlosen Render-Dienstes gehen sie verloren.
- Nur für eine Serverinstanz ausgelegt. Kein persistentes Ranking, keine Moderation und keine Benutzerkonten.
- Die vierstellige PIN ist eine Einladung, **kein sicherer Zugriffsschutz**. Wer die PIN kennt, kann beitreten. Keine privaten/sensiblen Bilder verwenden.
- Der Spielleiter kann über Smartphone-Bildschirmspiegelung auf TV/Beamer anzeigen; Vollbildunterstützung variiert je nach Mobilbrowser.
- Die Startseite ist öffentlich; die Raum-PIN wird nur innerhalb des Raums und im Einladungslink angezeigt.
