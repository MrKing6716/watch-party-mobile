# Смотрим вместе — приложения для Android и Windows

Один код для двух приложений: Android (Expo / React Native) и Windows (Electron, интерфейс — веб-сборка Expo). Сайт — отдельный проект.

Возможности: общие комнаты с синхронным просмотром (YouTube, прямые ссылки MP4/HLS, сторонние сайты), чат, регистрация по почте с подтверждением, история просмотров (Firebase, проект `smotrim-vmeste-b0b2c`), языки: кыргызский, русский, английский.

## Структура

- `App.jsx`, `index.js` — приложение.
- `src/` — экраны, плееры, аккаунт (`src/account`), история (`src/history`), языки (`src/i18n.js`, `src/i18nStrings.js`).
- `desktop/` — Windows-оболочка на Electron и сборка `WatchParty.exe` (см. `desktop/README.md`).
- `tests/` — автоматические проверки.
- `firestore.rules` — правила доступа к истории в Firestore.

## Команды

```
npm ci
npm test
npm run test:firebase
npm run web
npm run desktop
npm run build:desktop -- <новая-папка>
```

`npm run test:firebase` запускает проверки на эмуляторах Firebase (нужен Firebase CLI и Java).

Android-сборка: `npx expo prebuild --platform android`, затем `gradlew assembleRelease` / `bundleRelease` в папке `android`. Для подписи нужен свой ключ (`credentials.json` и `credentials/android/keystore.jks`); ключ владельца в исходники не входит.
