# Обновление v19 — 2026-11-17

Опубликовано в production: Серёга и Феля в тексте и галерее, список проектов Vivo Office Kit / Студия OriginOS / H3H Cam / Номера. GitHub-адреса проверены по публичному API; OriginOS найден в индексе Antigravity через Obsidian. Нормализация серверного контента обновлена, чтобы прежний сохранённый текст не возвращался. Предыдущие игры сохранены. v19 опубликована 2026-11-17: deploy 6afcb8d40abb883a71139d31, ready. Все 6 Functions пересобраны; /api/content HTTP 200 без fallback, /api/health configured:true. Переменные бота сохранены. Следующий шаг: визуальная оценка владельцем.

---

# Текущие задачи — v18

Обновлено 2026-10-15. По прямому запросу и после подтверждения доступа пользователем агент опубликовал v18 на основном сайте. Восстановление уведомлений после предыдущего deploy подтверждено пользователем; в новой публикации health показывает configured:true.

| ID | Статус | Результат / остаток |
| --- | --- | --- |
| AUDIT-01/02/03, DOC-01 | Готово | База v15, аудит и история сохранены. |
| VISUAL-01, UI-01, INIT-01, FALLBACK-01, GPU-01, ARCH-01 | Готово локально в v16 | Обсерватория, управление, lifecycle, fallback, модули; V16_REPORT.md. |
| TERRARIUM-01 | Готово | Три вида: прыжок и захват, сеть/кокон, засада/рывок/перетаскивание. |
| TERRARIUM-02 | Готово | Новые пиксельные PNG кругопряда и засадника, 72 кадра; исходный скакун сохранён. |
| TERRARIUM-03 | Готово | Мшистый лес, янтарная роща, лунный сад, день/вечер, дневник наблюдений. |
| TERRARIUM-04 | Готово локально | Миграция и резервная копия, восстановление добычи, одна награда; Node и браузер. |
| PERF-01/02 | Готово локально | Ленивый Cosmic; террариум до 30 FPS, пауза вне экрана/в фоне, освобождение ресурсов. Аппаратный бюджет остаётся. |
| MOBILE-01 | Частично | Браузерные размеры 320/390 и 844×390, исправлено обрезание показателей; реальный Android/iOS остаётся. |
| SEC-01 | Экспорт решён; production остаётся | Пустой bot-config в ZIP, старые bundles исключены. Env/сессии и ротация перед deploy. |
| REL-01 | Готов исходный ZIP | Распаковка, CRC/SHA256, 11 наборов проверок. Node 22, новая сборка функций, health и deploy-test перед production. |
| NOTIFY-01 | Готово, подтверждено пользователем | Настройки бота импортированы владельцем в Netlify, после повторной публикации пользователь сообщил «всё работает». Значения остаются вне передаваемого архива. |
| NOMERA-01 | Опубликовано и проверено HTTP | Внешний мир, поиск, быстрый выбор, меню и карточка; семь объектов/шесть орбит. Deploy 6ad13dc638f50c2accfe73bf, ready; настройки Telegram сохранены. |

Подробности: V18_REPORT.md и CODEX_HANDOFF.md. Cosmic, МИКРО, админка и серверные исходники вне изменений v17.


## 2026-12-06 — GitHub Pages migration
Pages build and workflow prepared; existing Netlify backend retained by user decision. Public API CORS deployed and verified. GitHub push/Pages publication pending repository Write access. See GITHUB_PAGES_MIGRATION.md.


## 2026-12-06 — Automatic frontend deployment
Installed .github/workflows/pages.yml through the owner browser session and selected GitHub Actions as Pages source. Pushes to main now run regression/security checks and publish the frontend with the existing Netlify API URL. Backend stays on Netlify; its code still requires separate deployment. Domain unchanged by user decision.
