# Business Radar 1.7.0

[Business Lab и Idea Fusion](LAB.md) · проекты, эксперименты, проверка гипотез и экспорт результатов.

[Персональный рейтинг, сценарии и локальный AI Analyst](INTELLIGENCE.md)

[Глобальный поиск, аналитика и проверка интерфейса](GLOBAL.md) · [Новые разборы](src/world-seed.json) · [Охват для тестов](data/coverage.json)

[Обзор и автоматизация Pain Radar](PAIN.md) · раздел /#pain. Входящие обращения и доказательства хранятся отдельно от ленты стартапов.

Русскоязычный радар бизнес-идей. Основная ветка [Aptisto/Bisiness-radar](https://github.com/Aptisto/Bisiness-radar/tree/main).

- [Выпуск и откат](RELEASE.md) · [Резервные копии](BACKUP.md) · [История](CHANGELOG.md)
- [Снимок аналитики](data/ideas.json) содержит 13 карточек на 20 декабря 2026 года. Оценки, стоимость и сроки являются гипотезами. Первые 12 входят в сборку, остальные получены из D1. Снимок не заменяет живую ленту. Не коммитьте сырые ответы API.
- src/index.html, style.css, app.js отвечают за интерфейс. Шрифты и иконки включаются в сборку локально через build.mjs. src/worker.mjs обслуживает приложение и API. drizzle/ хранит SQL.
- [Ежедневный сбор](config/daily.json) работает через задачу Sites в 09:00 по Москве, независимо от GitHub Actions. Публикация JSON сама по себе расписание не меняет. Конфигурацию сверяйте с задачей после изменений. Reddit может возвращать 403. В этом случае остальные источники продолжают работу.
- Node.js 24. Выполните npm ci и npm run verify. Локальный просмотр npm run dev -- --port 5173 показывает исходную подборку. Сборка не требует секретов.

Browser storage holds bookmarks, preferences and progress. Server returns latest 500 records including scan marker, plus initial collection.

Use the owner-private Sites deployment only. Do not expose the import route on an unprotected Worker. The hosting manifest is supplied from the existing private deployment, not from GitHub.

Проверка новых выпусков описана в config/releases.json. Она отделена от ежедневного сбора и рассчитана на 10:00 по Москве. Для срочной доставки используйте процедуру RELEASE.md.
