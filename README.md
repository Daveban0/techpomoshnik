# Техпомощник

[Техпомощник](https://daveban0.github.io/techpomoshnik/) — бесплатный справочник с пошаговыми инструкциями для Android, Windows и умных часов.

- [Русская версия](https://daveban0.github.io/techpomoshnik/)
- [English version](https://daveban0.github.io/techpomoshnik/en/)
- [Карта сайта](https://daveban0.github.io/techpomoshnik/sitemap.xml)

Структура проекта и правила публикации описаны в [README.txt](README.txt). После обновления списка инструкций на главных страницах запустите `python scripts/sync_home_cards.py`, чтобы карточки оставались доступны без JavaScript.

- [Проверка приватности и доступности по 20 пунктам](PRIVACY-REVIEW.md)


## Синхронный выпуск сайта и Android

Приложение использует те же страницы, стили и скрипты, что и сайт. Сборка автоматически забирает новые публичные страницы RU/EN и проверяет внутренние ссылки. Служебные файлы верификации домена не входят в APK. Раздел «О проекте» в приложении показывает номер комплекта материалов.

1. Проверить одну и ту же ревизию сайта и APK в `qa/preflight-release`. Команда `python android-app/sync_site.py --check-apk TechPomoshnik.apk` сверяет состав и байты всех вложенных файлов.
2. Проверить подписанный APK, опубликовать его с тегом **точной проверенной ревизии**, если нужно явно указать, что сборка только для новой установки.
3. Только после проверки прямой ссылки на этот APK продвинуть ту же проверенную ревизию в `main` без принудительного обновления. Проверка на `main` обнаружит расхождение с последним публичным APK. После обновления Pages команда `python android-app/verify_live_assets.py TechPomoshnik.apk --release НОМЕР` сверит все упакованные материалы с общедоступной версией сайта.

Уже установленная копия не меняется сама: Android разрешит установку поверх только с совместимой подписью. Перед новой установкой сохрани копию заметок, избранного и журнала вне приложения.

## Performance and reliability checks

- `node scripts/test_performance_budget.js` checks the initial offline request/transfer budget and the bilingual home documents. Its gzip numbers are estimates of payload, not a hosting capacity guarantee.
- `node scripts/test_worker_resilience.js` and `node scripts/test_worker_failure_browser.js` check offline recovery, slow or overloaded origins, safe upgrades, and overlapping downloads. A real 404 is never treated as a successful cached page, and the connection test never uses an offline answer.
- `node scripts/benchmark_static_loopback.js` tests the static pages with simultaneous local visitors. It binds only to `127.0.0.1` and never load tests the live website. GitHub Pages handles public delivery and has its own rate and bandwidth limits.
