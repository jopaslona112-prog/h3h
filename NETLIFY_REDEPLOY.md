# Повторная публикация через Netlify Drop

Для проекта iridescent-lolly-73cae4, без подключения Git.

1. Сохраните ранее импортированные TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в Environment variables этого проекта. Их работу после предыдущей публикации подтвердил пользователь; в архиве значений нет.
2. Распакуйте H3H_v18_NetlifyDrop.zip в отдельную папку. Внутри должны быть netlify.toml, package.json и папки public и netlify.
3. Откройте Deploys именно существующего проекта iridescent-lolly-73cae4, прокрутите вниз до области загрузки.
4. Перетащите всю распакованную папку проекта в эту область. Загружать нужно корень проекта с netlify.toml, а не только public.
5. Дождитесь окончания сборки и статуса Published. После публикации откройте https://iridescent-lolly-73cae4.netlify.app/api/health — configured должно стать true.

В netlify.toml задана команда npm run check: frontend уже статический, дополнительных преобразований не требует. Netlify устанавливает зависимости, запускает проверки и собирает шесть Functions из netlify/functions с esbuild на Node 22. Publish directory — только public; серверные исходники не раздаются посетителям.

Архив подготовлен для серверной сборки Netlify Drop из исходников. Он отличается от ZIP с предварительно собранными функциями для tools/deploy.html. Старые function ZIP, приватный bot-config, файл импорта .env и зависимости в него не включены. Конфигурация бота внутри исходников пустая; функции читают TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID из окружения.

Во время диагностики 2026-10-10 /api/health отвечал HTTP 200, configured: false. После импорта настроек и повторной публикации пользователь сообщил, что всё работает. Автоматическое управление Chrome остановлено инструментом из-за невозможности надёжно определить URL; изменения в панели и публикация агентом не выполнялись. Подготовленный архив проверяется после распаковки; backend-тесты используют mock, доставка в Telegram не проверяется этим документом.

Официальные инструкции: https://docs.netlify.com/manage/projects/add-new-project/#use-drag-and-drop-to-publish и https://docs.netlify.com/build/functions/environment-variables/.
