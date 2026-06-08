# Stackit API Test UI

Kleine lokale Testoberflaeche, um einen LLM-Endpoint mit Bearer-Token zu pruefen.

## Start

1. Node.js 18+ installieren
2. Im Projektordner starten:

```bash
npm start
```

3. Im Browser aufrufen:

- http://localhost:3000

## Verwendung

- `Token`: Bearer Token fuer Stackit
- `Base URL`: API-Basis (z. B. `https://.../v1`)
- `API Path`: Standard ist `/chat/completions`
- `Models Path`: Standard ist `/models`
- `Model`: Modellname laut Stackit
- `System Prompt` und `User Prompt`: Eingabe fuer das Modell

Buttons:

- `Request senden`: Fuehrt den Chat-Completion-Request aus.
- `GET /models`: Fragt verfuegbare Modelle am konfigurierten Models-Path ab.

Die App zeigt sowohl extrahierten Text (`content`) als auch die komplette Rohantwort (`rawResponse`) an.

## Sicherheitshinweis

Der Token wird nur fuer den Request an den lokalen Server gesendet und dort direkt an den konfigurierten Upstream-Endpoint weitergereicht. Der Token wird nicht in Dateien gespeichert.
