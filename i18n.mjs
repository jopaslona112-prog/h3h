/** Automatic system-language detection (RU / EN) and DOM localization for H3H Universe. */
import {
  LANG_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  normalizeLanguage,
  detectSystemLanguage,
  readQueryLanguage,
  readStoredLanguage,
  saveStoredLanguage,
  resolveBrowserLanguage,
} from './lang-core.mjs';
import {applyCosmicStaticDom} from './cosmic/i18n.mjs';

export {LANG_STORAGE_KEY, SUPPORTED_LANGUAGES, normalizeLanguage, detectSystemLanguage};

export const WORLD_COPY = {
  ru: {
    home: {
      name: 'Ядро H3H',
      label: 'ЯДРО H3H',
      tag: 'НАЧАЛО ПУТЕШЕСТВИЯ',
      type: 'Личная орбита',
      desc: 'Игры, странные идеи и немного личного. Всё, что я создаю и люблю, — в одной маленькой вселенной.',
      cta: 'Знакомиться',
      keywords: 'ядро главная марат h3h home core',
      markerAria: 'Выбрать ядро H3H',
    },
    cosmic: {
      name: 'Cosmic 3D',
      label: 'COSMIC',
      tag: 'ИССЛЕДУЙ БЕСКОНЕЧНОСТЬ',
      type: 'Космическая игра',
      desc: 'Стань маленькой планетой. Собирай свет, находи далёкие маяки и отправляйся в путешествие под музыку космоса.',
      cta: 'Перейти в мир',
      keywords: 'космос планета маяки космическая игра space cosmic 3d',
      markerAria: 'Выбрать мир Cosmic',
    },
    micro: {
      name: 'МИКРО',
      label: 'МИКРО',
      tag: 'БОЛЬШАЯ ЖИЗНЬ В МАЛОМ',
      type: 'Эволюция клетки',
      desc: 'Начни с одной клетки. Выживай, меняй свой организм и открой удивительный мир, который обычно остаётся незаметным.',
      cta: 'Перейти в мир',
      keywords: 'микро клетка эволюция днк micro cell evolution dna',
      markerAria: 'Выбрать мир МИКРО',
    },
    spider: {
      name: 'Паучий уголок',
      label: 'ТЕРРАРИУМ',
      tag: 'ЗДЕСЬ ТЕБЯ ЖДУТ',
      type: 'Живой террариум',
      desc: 'Уютный мир среди мха и листьев. Покорми паучка, понаблюдай за его охотой и просто побудь рядом.',
      cta: 'Перейти в мир',
      keywords: 'паук паучок террариум мох spider terrarium pet',
      markerAria: 'Выбрать Паучий уголок',
    },
    labs: {
      name: 'H3H Labs',
      label: 'H3H LABS',
      tag: 'А ЧТО, ЕСЛИ…',
      type: 'Эксперименты и инструменты',
      desc: 'Место, где идеи становятся инструментами. Русский Vivo Office Kit, Студия OriginOS и H3H Cam — загляни в мастерскую.',
      cta: 'Перейти в мир',
      keywords: 'камера вебкам webcam утилиты телефон H3H Cam vivo originos labs tools',
      markerAria: 'Выбрать H3H Labs',
    },
    streams: {
      name: 'Станция эфира',
      label: 'STREAMS',
      tag: 'НА ОДНОЙ ВОЛНЕ',
      type: 'Twitch · holy3holy',
      desc: 'Игры, разговоры и моменты, которые лучше разделить. Заходи на канал — увидимся по ту сторону экрана.',
      cta: 'Открыть проект',
      keywords: 'стримы эфир твич twitch streams holy3holy',
      markerAria: 'Выбрать сектор трансляций',
    },
    nomera: {
      name: 'Номера',
      label: 'НОМЕРА',
      tag: 'СОБЕРИ ГАРАЖ. ВЫЙДИ НА СТАРТ.',
      type: 'Машины · номера · гонки',
      desc: 'Собирай автомобильные номера, пополняй гараж и выезжай на трассу. Заезды в 2D и 3D — ещё один мир H3H, в котором решает скорость.',
      cta: 'Играть в Номера',
      keywords: 'nomera номера машины машинки авто автомобиль гараж гонки заезды трасса 2d 3d коллекция cars racing plates',
      markerAria: 'Выбрать игру Номера — машины и гонки',
    },
  },
  en: {
    home: {
      name: 'H3H Core',
      label: 'H3H CORE',
      tag: 'START OF THE JOURNEY',
      type: 'Personal orbit',
      desc: 'Games, curious ideas, and a little bit of the personal. Everything I build and enjoy lives inside one small universe.',
      cta: 'Meet me',
      keywords: 'home core marat h3h personal orbit ядро',
      markerAria: 'Select H3H Core',
    },
    cosmic: {
      name: 'Cosmic 3D',
      label: 'COSMIC',
      tag: 'EXPLORE INFINITY',
      type: 'Space game',
      desc: 'Become a tiny planet. Gather starlight, discover distant beacons, and drift through space to ambient music.',
      cta: 'Enter world',
      keywords: 'cosmic space planet beacons game 3d космос',
      markerAria: 'Select Cosmic 3D world',
    },
    micro: {
      name: 'MICRO',
      label: 'MICRO',
      tag: 'BIG LIFE IN TINY SCALE',
      type: 'Cell evolution',
      desc: 'Start as a single cell. Survive, adapt your organism, and explore a vibrant microscopic world usually hidden from sight.',
      cta: 'Enter world',
      keywords: 'micro cell evolution dna organism game микро',
      markerAria: 'Select MICRO world',
    },
    spider: {
      name: 'Spider Corner',
      label: 'TERRARIUM',
      tag: 'SOMEONE IS WAITING',
      type: 'Living terrarium',
      desc: 'A cozy corner among moss and ferns. Feed your little spider, watch it hunt, and just keep it company.',
      cta: 'Enter world',
      keywords: 'spider terrarium pet moss jumping spider паук террариум',
      markerAria: 'Select Spider Corner terrarium',
    },
    labs: {
      name: 'H3H Labs',
      label: 'H3H LABS',
      tag: 'WHAT IF…',
      type: 'Experiments & tools',
      desc: 'Where side ideas turn into real tools. Vivo Office Kit RU, OriginOS Studio, and H3H Cam — step into the workshop.',
      cta: 'Enter world',
      keywords: 'labs tools webcam camera phone H3H Cam vivo originos workshop мастерская',
      markerAria: 'Select H3H Labs',
    },
    streams: {
      name: 'Broadcast Station',
      label: 'STREAMS',
      tag: 'ON THE SAME WAVE',
      type: 'Twitch · holy3holy',
      desc: 'Games, late-night talks, and moments better shared live. Drop by the channel — see you on the other side of the screen.',
      cta: 'Open channel',
      keywords: 'streams twitch live broadcast holy3holy стримы',
      markerAria: 'Select Streams sector',
    },
    nomera: {
      name: 'Nomera',
      label: 'NOMERA',
      tag: 'BUILD YOUR GARAGE. HIT THE GRID.',
      type: 'Cars · plates · racing',
      desc: 'Collect rare license plates, expand your garage, and take your car to the track. 2D and 3D races inside another H3H world.',
      cta: 'Play Nomera',
      keywords: 'nomera plates cars garage racing track 2d 3d collection номера машины гонки',
      markerAria: 'Select Nomera — cars and racing',
    },
  },
};

export function getWorldCopy(worldId, lang = getCurrentLanguage()) {
  const safeLang = normalizeLanguage(lang) || 'ru';
  return WORLD_COPY[safeLang]?.[worldId] || WORLD_COPY.ru[worldId] || null;
}

export const STRINGS = {
  ru: {
    metaTitle: 'H3H Universe — моя маленькая вселенная',
    metaDescription: 'Вселенная H3H: Cosmic 3D, МИКРО, Паучий уголок и Номера — машины, коллекция номеров и гонки. Проекты Марата, стримы holy3holy и немного личного.',
    toastCalmOn: 'Тихий режим: меньше движения',
    toastCalmOff: 'Движение снова включено',
    toastLangSwitched: 'Язык: Русский',
    photoArchiveSuffix: 'ДОМАШНИЙ АРХИВ',
    photoOnPage: 'Фото на странице',
    photoSeryoga: 'Серёга крупным планом.',
    photoFelya: 'Феля у окна.',
    cosmicLoading: 'Зажигаем звёзды…',
    cosmicStart: 'Войти в космос',
    cosmicLoadError: 'Не удалось загрузить космос. Обнови страницу, чтобы попробовать снова.',
    letterEmpty: 'Напиши хотя бы одно слово.',
    letterSending: 'Отправляется…',
    letterSendingNote: 'Передаём письмо Марату в Telegram…',
    letterDelivered: 'Письмо доставлено в Telegram. Спасибо за твою мысль.',
    letterRateLimit: 'Слишком много писем. Подожди минуту и повтори.',
    letterMissingEndpoint: 'Отправка недоступна: серверная функция не загружена. Текст сохранён в поле.',
    letterFailed: 'Доставка не подтверждена. Текст остался в поле — можно повторить отправку.',
    letterSendLabel: 'Отправить письмо',
    letterPreviewDefault: 'H3H ✳ МОЯ МАЛЕНЬКАЯ ВСЕЛЕННАЯ',
    letterPreviewWithText: 'Предпросмотр: твоя мысль зажглась звёздами на холсте.',
    letterPreviewEmpty: 'Предпросмотр эффекта. Напиши свою фразу — и её буквы разлетятся звёздами.',
    universeStatusFallback: 'Карта без 3D · все миры доступны',
    universeStatusOrbit: '3D-обзор орбиты · нажми «Отпустить» для прокрутки',
    universeStatusTour: 'Облёт вселенной',
    universeStatusEco: 'Тихий космос · экономия энергии',
    universeStatusReady: 'Вселенная ждёт тебя',
    universeControlOn: 'Отпустить',
    universeControlOff: '3D-обзор',
    universeControlTitleOn: 'Вернуть обычную прокрутку страницы · Esc',
    universeControlTitleOff: 'Включить вращение и масштаб орбиты жестами и колесом',
    universeTourOn: 'Остановить',
    universeTourOff: 'Облёт',
    universeProgress: ({seen, total}) => `Исследовано ${seen} / ${total}`,
    universeOpenHome: 'Знакомиться',
    universeOpenExternal: 'Открыть проект',
    universeOpenWorld: 'Перейти в мир',
    langToggleAria: 'Переключить язык на английский',
    langToggleTitle: 'Язык интерфейса · RU / EN (по умолчанию — язык системы)',
  },
  en: {
    metaTitle: 'H3H Universe — my little universe',
    metaDescription: 'H3H Universe: Cosmic 3D, MICRO, Spider Corner, and Nomera — cars, plate collection, and racing. Marat’s projects, holy3holy streams, and personal notes.',
    toastCalmOn: 'Calm mode: reduced motion',
    toastCalmOff: 'Motion turned back on',
    toastLangSwitched: 'Language: English',
    photoArchiveSuffix: 'HOME ARCHIVE',
    photoOnPage: 'Photo on page',
    photoSeryoga: 'Seryoga up close.',
    photoFelya: 'Felya by the window.',
    cosmicLoading: 'Lighting the stars…',
    cosmicStart: 'Enter space',
    cosmicLoadError: 'Could not load Cosmic 3D. Refresh the page to try again.',
    letterEmpty: 'Write at least one word first.',
    letterSending: 'Sending…',
    letterSendingNote: 'Sending your letter to Marat via Telegram…',
    letterDelivered: 'Letter delivered to Telegram. Thanks for sharing your thought.',
    letterRateLimit: 'Too many letters right now. Wait a minute and try again.',
    letterMissingEndpoint: 'Sending is unavailable here: server function is offline. Your text is still safe.',
    letterFailed: 'Delivery was not confirmed. Your text is still in the box — feel free to retry.',
    letterSendLabel: 'Send letter',
    letterPreviewDefault: 'H3H ✳ MY LITTLE UNIVERSE',
    letterPreviewWithText: 'Preview: your thought just lit up into stars on the canvas.',
    letterPreviewEmpty: 'Effect preview. Type your own phrase to watch its letters scatter into stars.',
    universeStatusFallback: '2D map mode · all worlds available',
    universeStatusOrbit: '3D orbit active · press "Release" to scroll',
    universeStatusTour: 'Touring the universe',
    universeStatusEco: 'Quiet cosmos · eco mode',
    universeStatusReady: 'The universe awaits',
    universeControlOn: 'Release',
    universeControlOff: '3D Orbit',
    universeControlTitleOn: 'Return to normal page scrolling · Esc',
    universeControlTitleOff: 'Enable rotating and zooming the orbit with gestures and scroll wheel',
    universeTourOn: 'Stop',
    universeTourOff: 'Flyby',
    universeProgress: ({seen, total}) => `Explored ${seen} / ${total}`,
    universeOpenHome: 'Meet me',
    universeOpenExternal: 'Open project',
    universeOpenWorld: 'Enter world',
    langToggleAria: 'Switch language to Russian',
    langToggleTitle: 'Interface language · RU / EN (follows system language by default)',
  },
};

export function t(key, lang = getCurrentLanguage(), params = {}) {
  const safeLang = normalizeLanguage(lang) || 'ru';
  const entry = STRINGS[safeLang]?.[key] ?? STRINGS.ru[key];
  if (typeof entry === 'function') return entry(params);
  return entry ?? '';
}

const DOM_COPY = {
  ru: {
    skip: 'К содержимому',
    brandAria: 'holy3holy, на главную',
    brandSub: 'личная орбита Марата',
    navAria: 'Основная навигация',
    navLinks: [
      'Вселенная',
      'Проекты',
      'Сейчас',
      'Хвостатые',
      'Cosmic <span>↗</span>',
      'МИКРО <span>↗</span>',
      'Паучий уголок',
      'Номера <span>↗</span>',
      'Письмо',
    ],
    motionTitle: 'Уменьшить движение',
    motionLabel: 'Тихий режим',
    universeKicker: '<span class="tiny-orbit" aria-hidden="true">✳</span> H3H UNIVERSE <span class="kicker-line"></span> МЕСТО ДЛЯ ОТКРЫТИЙ',
    universeTitle: 'Моя маленькая <em>вселенная.</em>',
    universeLead: 'Игры, идеи и немного меня. У каждого мира — своя история.<br class="desktop-break"> Выбери орбиту и посмотри, куда она приведёт.',
    universeExplore: '<span>Начать<br>исследование</span><span class="explore-arrow" aria-hidden="true">↗</span>',
    universeStageAria: 'Звёздная карта. Прокрутка страницы свободна. Для вращения и масштаба нажми 3D-обзор, тяни мышью или используй Ctrl и колесо. С клавиатуры: стрелки, плюс, минус; Home — общий вид.',
    universeMarkersAria: 'Объекты вселенной',
    universeAxis: '<span>✦</span> ТЫ ГДЕ-ТО ЗДЕСЬ',
    hintDesktop: 'Прокрутка свободна · «3D-обзор» или Ctrl + колесо — масштаб',
    hintTouch: 'Прокрутка свободна<br>«3D-обзор» — вращать орбиту',
    hintControl: 'Свободный 3D-обзор · Колесо и жесты — карта · «Отпустить» или Esc — к странице',
    searchLabel: 'Найти мир',
    searchTitle: 'Найти мир · /',
    tourTitle: 'Автоматический облёт миров',
    qualityTitle: 'Меньше нагрузки на устройство',
    qualityLabel: 'Эко',
    zoomInAria: 'Приблизить карту',
    zoomInTitle: 'Приблизить',
    zoomOutAria: 'Отдалить карту',
    zoomOutTitle: 'Отдалить',
    resetAria: 'Сбросить поворот и масштаб',
    resetTitle: 'Общий вид · Home',
    prevAria: 'Предыдущий мир',
    nextAria: 'Следующий мир',
    focusLabel: 'Рассмотреть',
    directoryHeading: 'ШЕСТЬ ОРБИТ. БЕСКОНЕЧНОЕ ЛЮБОПЫТСТВО.',
    shortcutsAria: 'Быстрый выбор мира',
    shortcuts: {
      cosmic: ['Cosmic 3D', 'Исследовать космос'],
      micro: ['МИКРО', 'Начать новую жизнь'],
      spider: ['Террариум', 'Заглянуть к паучку'],
      nomera: ['Номера', 'Гараж, номера и гонки'],
      labs: ['H3H Labs', 'Попробовать новое'],
      streams: ['Streams', 'На одной волне'],
    },
    sectionEnd: 'А за всеми этими мирами — я <span aria-hidden="true">↓</span>',
    searchEyebrow: 'НАВИГАЦИЯ ПО ВСЕЛЕННОЙ',
    searchDialogTitle: 'Куда отправимся?',
    searchCloseAria: 'Закрыть поиск',
    searchInputLabel: 'Название мира или проекта',
    searchPlaceholder: 'Игра, инструмент или целый мир…',
    searchEmpty: 'Пока такого мира нет. Попробуй другое название.',
    searchFootnote: 'Семь точек на карте. Твоя следующая — где-то здесь.',
    heroEyebrowLeft: 'НОЯБРЬ 2026',
    heroEyebrowRight: 'ЭТО Я СЕЙЧАС',
    heroTitleTop: 'Здесь я.',
    heroTitleEmphasis: 'И мой космос.',
    heroDescription: 'Делаю игры и приложения, перевожу полезные инструменты и делюсь тем, что получается. А дома — Серёга и Феля.',
    heroTwitchLabel: 'Зайти на Twitch',
    heroTelegramLabel: 'Telegram-канал',
    heroTelegramAria: 'Telegram-канал holy3holy',
    heroHandwritten: 'Можно просто побыть здесь.',
    heroNowLink: 'Чем я занят <span>↓</span>',
    c3CanvasAria: 'Трёхмерный мир Cosmic. WASD — полёт, L — обзор мышью, Esc — пауза, R и F — вверх и вниз.',
    c3MouseLook: 'Мышь',
    c3MouseLookAria: 'Обзор мышью без удержания · L',
    c3MouseLookTitle: 'Обзор мышью · L, Esc — отпустить',
    c3AudioAria: 'Выключить музыку',
    c3FullscreenAria: 'На весь экран',
    c3Exit: 'К сайту <span>↙</span>',
    c3Kicker: 'МЕДИТАТИВНЫЙ КОСМОС',
    c3Description: 'Собирай свет. Расти.<br>Следуй за музыкой.',
    c3StartNote: '8 маяков · 21 планета · экспедиции',
    c3StartHelp: 'Как играть <span>+</span>',
    c3LocalNote: 'Прогресс сохраняется на этом устройстве',
    ticker: 'PLAY. CREATE. REPEAT. <span>✳</span> НЕМНОГО ХАОСА. МНОГО ИДЕЙ. <span>✳</span> И КОШКИ, КОНЕЧНО. <span>✳</span> PLAY. CREATE. REPEAT. <span>✳</span> НЕМНОГО ХАОСА. МНОГО ИДЕЙ. <span>✳</span> И КОШКИ, КОНЕЧНО. <span>✳</span>',
    microLinkAria: 'Открыть игру МИКРО — эволюция клетки',
    microEyebrow: 'НОВАЯ ИГРА / H3H',
    microTitle: 'МИКРО<span>Эволюция начинается с одной клетки.</span>',
    microDesc: 'Питайся, охоться, собирай ДНК и развивай организм. Семь этапов роста, способности, существа и редактор эволюции.',
    microCta: 'Играть в браузере <b>↗</b>',
    microImgAlt: 'Биолюминесцентная клетка игры МИКРО в тёмно-синей воде',
    spiderLinkAria: 'Открыть игру Паучий уголок',
    spiderEyebrow: 'ТЕРРАРИУМ / H3H',
    spiderTitle: 'Паучий уголок<span>Твой маленький питомец.</span>',
    spiderDesc: 'Корми паучка, наблюдай за охотой, играй с ним и помогай расти. Возвращайся за ежедневным подарком — паучок запомнит твой уход.',
    spiderCta: 'Открыть террариум',
    spiderImgAlt: 'Паук-скакунчик в стеклянном террариуме с мхом и папоротником',
    nomeraLinkAria: 'Играть в Номера — откроется в новой вкладке',
    nomeraEyebrow: 'H3H NOMERA / ТВОЙ ГАРАЖ. ТВОЯ ГОНКА.',
    nomeraTitle: 'Номера<span>Красивый номер — только начало.</span>',
    nomeraDesc: 'Собирай автомобильные номера, выбирай машину в гараже и выезжай на трассу. От коллекции до стартовой решётки — твоя история на колёсах.',
    nomeraTagsAria: 'Что есть в игре',
    nomeraTags: ['Коллекция номеров', 'Гараж', 'Гонки 2D / 3D'],
    nomeraCta: 'Играть в Номера <b aria-hidden="true">↗</b>',
    nomeraDestination: 'Откроется на holy3holy-dev.github.io',
    nomeraImgAlt: 'Иллюстрация гоночного автомобиля H3H с номером 777 на тёмной трассе',
    projectsEyebrow: 'МОЯ МАСТЕРСКАЯ / НОЯБРЬ 2026',
    projectsTitle: 'Сделано из любопытства.',
    projectsLead: 'Игры, переводы и инструменты, которыми хочется пользоваться самому.',
    projectsFilterAria: 'Фильтр проектов',
    projectsFilterAll: 'Все <span>04</span>',
    projectsFilterTools: 'Инструменты <span>03</span>',
    projectsFilterGames: 'Игры <span>01</span>',
    projectsRows: [
      {
        category: 'Локализация',
        title: 'Vivo Office Kit — русский перевод',
        desc: 'Русский интерфейс Vivo Office Kit для работы со смартфоном на компьютере. Установщик, portable-версия и обновление перевода.',
      },
      {
        category: 'Android · Vivo / iQOO',
        title: 'Студия OriginOS',
        desc: 'Инструменты персонализации OriginOS: иконки, темы, шрифты и виджеты. Страница проекта, инструкции и выпуски.',
      },
      {
        category: 'Android → Windows / OBS',
        title: 'H3H Cam',
        desc: 'Телефон как веб-камера для компьютера и стримов. Подключение по USB или Wi-Fi, управление камерой и передача видео.',
      },
      {
        category: 'Браузерная игра',
        title: 'Номера',
        desc: 'Коллекция автомобильных номеров, собственный гараж и заезды в 2D и 3D.',
      },
    ],
    projectGo: 'Открыть <b aria-hidden="true">↗</b>',
    projectsNote: 'Подробности, доступные сборки и инструкции — на страницах проектов.',
    nowKicker: '01 / ЧЕМ ЖИВУ',
    nowTitle: 'В процессе.',
    nowDescription: 'Люблю разбираться, пробовать<br>и делать что-то своё.',
    card0Kicker: 'ИГРЫ И СТРИМЫ',
    card0Title: 'Встретимся в чате.',
    card0Text: 'League of Legends, CS2, Hunt. Играю, общаюсь и учусь чувствовать себя свободнее в эфире.',
    card0Label: 'twitch.tv/holy3holy',
    card1Kicker: 'САЙТЫ И 3D',
    card1Title: 'Покрутить идею.',
    card1Text: 'Собрал просмотрщик 3D-моделей в браузере. Мне нравится превращать «а что, если» в штуки, которыми можно пользоваться.',
    card1Label: 'Открыть 3D-просмотрщик',
    card2Kicker: 'ЭКСПЕРИМЕНТЫ',
    card2Art: 'А ЧТО,<br>ЕСЛИ<span>?</span>',
    card2Title: 'Пробую новое.',
    card2Text: 'Разбираюсь с ботами для стримов, экспериментирую с обработкой фото и собираю свой космос по кусочкам.',
    card2Label: 'Пробую. Собираю. Переделываю.',
    additionsKicker: 'ДОБАВЛЕНО В ОРБИТУ',
    additionsTitle: 'Новое здесь.',
    additionsDescription: 'Файлы, заметки и вещи,<br>которыми хочется поделиться.',
    catsKicker: '02 / ДОМАШНЯЯ ОРБИТА',
    catsTitleText: 'А дома —',
    catsEmphasis: 'они.',
    catsDescription: 'Серёга и Феля.<br>Мои домашние спутники.',
    catSeryogaSmall: 'БЕЛЫЙ И ПУШИСТЫЙ',
    catSeryogaName: 'Серёга',
    catSeryogaAlt: 'Серёга крупным планом',
    catFelyaSmall: 'ЛЮБОПЫТНЫЙ ВЗГЛЯД',
    catFelyaName: 'Феля',
    catFelyaAlt: 'Феля у окна',
    catsFooterNote: 'Фотографии из моего домашнего архива.',
    catsAllButton: 'Ещё немного хвостатых <span>↗</span>',
    letterKicker: '03 / ЧУТЬ БОЛЬШЕ ЛИЧНОГО',
    letterTitleTop: 'Привет.',
    letterTitleBottom: 'Рад, что ты здесь.',
    letterParagraph0: 'Раньше здесь были разные страницы. Теперь захотелось собрать всё в одном месте — то, что делаю, что мне интересно и что хочется сохранить.',
    letterParagraph1: 'Сейчас в моей жизни есть стримы, игры, новые проекты и коты. Что-то получается, что-то приходится переделывать. Мне нравится, что можно продолжать пробовать.',
    letterParagraph2: 'Можно посмотреть фотографии, сыграть ещё один раунд или оставить здесь мысль. Пусть превратится во что-нибудь красивое.',
    letterSignature: 'Марат',
    letterLabHeading: 'Пусть мысль<br>станет звёздами.',
    letterInputLabel: 'Мысль для космического письма',
    letterPlaceholder: 'Что сейчас у тебя на уме?',
    letterEffectAria: 'Как разлетаются буквы',
    letterOrbit: 'Орбита',
    letterBurst: 'Вспышка',
    letterSendHtml: 'Отправить письмо <span>↗</span>',
    letterPreviewTitle: 'Посмотреть анимацию звёзд на холсте',
    letterPreviewText: 'Эффект',
    footerTagline: 'Маленькая вселенная.<br>Можно возвращаться.',
    footerTopLink: 'На орбиту <span>↑</span>',
    footerDate: 'МАРАТ / 2026',
    backToTopLabel: 'Наверх',
    backToTopAria: 'Вернуться наверх',
    backToTopTitle: 'Вернуться наверх',
    closePhotosAria: 'Закрыть фотографии',
    prevPhotoAria: 'Предыдущее фото',
    nextPhotoAria: 'Следующее фото',
    galleryHint: '← → листать · Esc закрыть',
  },
  en: {
    skip: 'Skip to content',
    brandAria: 'holy3holy, back to top',
    brandSub: 'Marat’s personal orbit',
    navAria: 'Main navigation',
    navLinks: [
      'Universe',
      'Projects',
      'Now',
      'Cats',
      'Cosmic <span>↗</span>',
      'MICRO <span>↗</span>',
      'Spider Corner',
      'Nomera <span>↗</span>',
      'Letter',
    ],
    motionTitle: 'Reduce motion',
    motionLabel: 'Calm mode',
    universeKicker: '<span class="tiny-orbit" aria-hidden="true">✳</span> H3H UNIVERSE <span class="kicker-line"></span> A PLACE FOR DISCOVERY',
    universeTitle: 'My little <em>universe.</em>',
    universeLead: 'Games, ideas, and a little bit of me. Every world has its own story.<br class="desktop-break"> Pick an orbit and see where it leads.',
    universeExplore: '<span>Start<br>exploring</span><span class="explore-arrow" aria-hidden="true">↗</span>',
    universeStageAria: 'Star map. Page scrolling stays free. Press 3D Orbit, drag with a mouse, or hold Ctrl and scroll to zoom. Keyboard: arrows, plus, minus; Home resets overview.',
    universeMarkersAria: 'Universe worlds',
    universeAxis: '<span>✦</span> YOU ARE SOMEWHERE HERE',
    hintDesktop: 'Page scroll stays free · “3D Orbit” or Ctrl + wheel to zoom',
    hintTouch: 'Page scroll stays free<br>“3D Orbit” to rotate map',
    hintControl: 'Free 3D Orbit · Wheel & gestures move map · “Release” or Esc for page scroll',
    searchLabel: 'Find world',
    searchTitle: 'Find world · /',
    tourTitle: 'Automatic world flyby',
    qualityTitle: 'Lower GPU load on this device',
    qualityLabel: 'Eco',
    zoomInAria: 'Zoom in',
    zoomInTitle: 'Zoom in',
    zoomOutAria: 'Zoom out',
    zoomOutTitle: 'Zoom out',
    resetAria: 'Reset rotation and zoom',
    resetTitle: 'Overview · Home',
    prevAria: 'Previous world',
    nextAria: 'Next world',
    focusLabel: 'Focus',
    directoryHeading: 'SIX ORBITS. ENDLESS CURIOSITY.',
    shortcutsAria: 'Quick world selector',
    shortcuts: {
      cosmic: ['Cosmic 3D', 'Explore space'],
      micro: ['MICRO', 'Start a new life'],
      spider: ['Terrarium', 'Visit the spider'],
      nomera: ['Nomera', 'Garage, plates & races'],
      labs: ['H3H Labs', 'Try something new'],
      streams: ['Streams', 'On the same wave'],
    },
    sectionEnd: 'And behind all these worlds — me <span aria-hidden="true">↓</span>',
    searchEyebrow: 'UNIVERSE NAVIGATION',
    searchDialogTitle: 'Where shall we go?',
    searchCloseAria: 'Close search',
    searchInputLabel: 'World or project name',
    searchPlaceholder: 'A game, tool, or whole world…',
    searchEmpty: 'No world matches that yet. Try another name.',
    searchFootnote: 'Seven points on the chart. Your next one is right here.',
    heroEyebrowLeft: 'NOVEMBER 2026',
    heroEyebrowRight: 'THIS IS ME NOW',
    heroTitleTop: 'Here I am.',
    heroTitleEmphasis: 'And my cosmos.',
    heroDescription: 'I build games and apps, localize useful tools, and share what comes out of it. Back home, it’s Seryoga and Felya.',
    heroTwitchLabel: 'Watch on Twitch',
    heroTelegramLabel: 'Telegram channel',
    heroTelegramAria: 'holy3holy Telegram channel',
    heroHandwritten: 'Feel free to just hang out here.',
    heroNowLink: 'What I’m up to <span>↓</span>',
    c3CanvasAria: 'Cosmic 3D world. WASD to fly, L for mouse look, Esc to pause, R and F for altitude.',
    c3MouseLook: 'Mouse',
    c3MouseLookAria: 'Toggle free mouse look · L',
    c3MouseLookTitle: 'Mouse look · L, Esc to release',
    c3AudioAria: 'Toggle music',
    c3FullscreenAria: 'Toggle fullscreen',
    c3Exit: 'Back to site <span>↙</span>',
    c3Kicker: 'MEDITATIVE SPACE',
    c3Description: 'Gather light. Grow.<br>Follow the music.',
    c3StartNote: '8 beacons · 21 planets · expeditions',
    c3StartHelp: 'How to play <span>+</span>',
    c3LocalNote: 'Progress saves locally on this device',
    ticker: 'PLAY. CREATE. REPEAT. <span>✳</span> A LITTLE CHAOS. LOTS OF IDEAS. <span>✳</span> AND CATS, OF COURSE. <span>✳</span> PLAY. CREATE. REPEAT. <span>✳</span> A LITTLE CHAOS. LOTS OF IDEAS. <span>✳</span> AND CATS, OF COURSE. <span>✳</span>',
    microLinkAria: 'Open MICRO — cell evolution game',
    microEyebrow: 'NEW GAME / H3H',
    microTitle: 'MICRO<span>Evolution starts with a single cell.</span>',
    microDesc: 'Feed, hunt, collect DNA, and evolve your organism. Seven stages of growth, abilities, creatures, and an evolution editor.',
    microCta: 'Play in browser <b>↗</b>',
    microImgAlt: 'Bioluminescent single cell from the game MICRO drifting in deep blue water',
    spiderLinkAria: 'Open Spider Corner terrarium game',
    spiderEyebrow: 'TERRARIUM / H3H',
    spiderTitle: 'Spider Corner<span>Your tiny companion.</span>',
    spiderDesc: 'Feed your little spider, watch it hunt, play together, and help it grow. Come back for daily gifts — your spider remembers your care.',
    spiderCta: 'Open terrarium',
    spiderImgAlt: 'Jumping spider perched on mossy driftwood inside a glass bell-jar terrarium',
    nomeraLinkAria: 'Play Nomera — opens in a new tab',
    nomeraEyebrow: 'H3H NOMERA / YOUR GARAGE. YOUR RACE.',
    nomeraTitle: 'Nomera<span>A rare plate is only the beginning.</span>',
    nomeraDesc: 'Collect license plates, pick a ride in your garage, and hit the track. From collection to the starting grid — your story on wheels.',
    nomeraTagsAria: 'Game highlights',
    nomeraTags: ['Plate collection', 'Garage', '2D / 3D Racing'],
    nomeraCta: 'Play Nomera <b aria-hidden="true">↗</b>',
    nomeraDestination: 'Opens on holy3holy-dev.github.io',
    nomeraImgAlt: 'Illustration of an H3H race car with plate 777 on a dark track',
    projectsEyebrow: 'MY WORKSHOP / NOVEMBER 2026',
    projectsTitle: 'Built out of curiosity.',
    projectsLead: 'Games, localizations, and tools I genuinely want to use myself.',
    projectsFilterAria: 'Filter projects',
    projectsFilterAll: 'All <span>04</span>',
    projectsFilterTools: 'Tools <span>03</span>',
    projectsFilterGames: 'Games <span>01</span>',
    projectsRows: [
      {
        category: 'Localization',
        title: 'Vivo Office Kit — Russian Translation',
        desc: 'Russian interface for Vivo Office Kit to pair your phone with a PC. Includes installer, portable build, and translation updates.',
      },
      {
        category: 'Android · Vivo / iQOO',
        title: 'OriginOS Studio',
        desc: 'Personalization tools for OriginOS: icons, themes, fonts, and widgets. Project page, guides, and releases.',
      },
      {
        category: 'Android → Windows / OBS',
        title: 'H3H Cam',
        desc: 'Use your phone as a webcam for PC and streaming. USB or Wi-Fi connection, camera controls, and clean video feed.',
      },
      {
        category: 'Browser game',
        title: 'Nomera',
        desc: 'Collect custom license plates, build your own garage, and race in 2D and 3D.',
      },
    ],
    projectGo: 'Open <b aria-hidden="true">↗</b>',
    projectsNote: 'Details, available builds, and guides live on each project page.',
    nowKicker: '01 / WHAT I’M INTO',
    nowTitle: 'In progress.',
    nowDescription: 'I love tinkering, trying new things,<br>and building something of my own.',
    card0Kicker: 'GAMES & STREAMS',
    card0Title: 'See you in chat.',
    card0Text: 'League of Legends, CS2, Hunt. Playing, chatting, and learning to feel right at home live on air.',
    card0Label: 'twitch.tv/holy3holy',
    card1Kicker: 'WEB & 3D',
    card1Title: 'Spin an idea around.',
    card1Text: 'Built a 3D model viewer right in the browser. I love turning “what if” moments into tools people can actually use.',
    card1Label: 'Open 3D Viewer',
    card2Kicker: 'EXPERIMENTS',
    card2Art: 'WHAT<br>IF<span>?</span>',
    card2Title: 'Trying new things.',
    card2Text: 'Tinkering with stream bots, experimenting with photo editing, and assembling my own cosmos piece by piece.',
    card2Label: 'Testing. Building. Reworking.',
    additionsKicker: 'ADDED TO ORBIT',
    additionsTitle: 'New here.',
    additionsDescription: 'Files, notes, and things<br>worth sharing.',
    catsKicker: '02 / HOME ORBIT',
    catsTitleText: 'And at home —',
    catsEmphasis: 'them.',
    catsDescription: 'Seryoga and Felya.<br>My home satellites.',
    catSeryogaSmall: 'WHITE & FLUFFY',
    catSeryogaName: 'Seryoga',
    catSeryogaAlt: 'Seryoga up close',
    catFelyaSmall: 'CURIOUS GAZE',
    catFelyaName: 'Felya',
    catFelyaAlt: 'Felya by the window',
    catsFooterNote: 'Photos from my home archive.',
    catsAllButton: 'A few more cat photos <span>↗</span>',
    letterKicker: '03 / A LITTLE MORE PERSONAL',
    letterTitleTop: 'Hey.',
    letterTitleBottom: 'Glad you’re here.',
    letterParagraph0: 'This used to be scattered across separate pages. Now I wanted to gather everything in one place — what I make, what inspires me, and what I want to keep.',
    letterParagraph1: 'Right now life is full of streams, games, side projects, and cats. Some things work, others get rebuilt from scratch. I love that I can just keep trying.',
    letterParagraph2: 'Browse the photos, play one more round, or leave a thought right here. Let it turn into something bright.',
    letterSignature: 'Marat',
    letterLabHeading: 'Let a thought<br>become stars.',
    letterInputLabel: 'Thought for the cosmic letter',
    letterPlaceholder: 'What’s on your mind right now?',
    letterEffectAria: 'How the letters scatter',
    letterOrbit: 'Orbit',
    letterBurst: 'Burst',
    letterSendHtml: 'Send letter <span>↗</span>',
    letterPreviewTitle: 'Preview the star animation on canvas',
    letterPreviewText: 'Preview',
    footerTagline: 'A little universe.<br>Always open to return to.',
    footerTopLink: 'Back to orbit <span>↑</span>',
    footerDate: 'MARAT / 2026',
    backToTopLabel: 'Top',
    backToTopAria: 'Back to top',
    backToTopTitle: 'Back to top',
    closePhotosAria: 'Close photos',
    prevPhotoAria: 'Previous photo',
    nextPhotoAria: 'Next photo',
    galleryHint: '← → browse · Esc to close',
  },
};

let currentLang = 'ru';

function readQueryLang() {
  return readQueryLanguage();
}

function readSavedLang() {
  return readStoredLanguage();
}

function resolveInitialLanguage() {
  return resolveBrowserLanguage();
}

export function getCurrentLanguage() {
  return currentLang;
}

export function applySiteLanguage(lang, doc = typeof document !== 'undefined' ? document : null) {
  const safeLang = normalizeLanguage(lang) || 'ru';
  currentLang = safeLang;
  if (!doc) return safeLang;

  const copy = DOM_COPY[safeLang];
  const setText = (selector, text, root = doc) => {
    const el = root.querySelector(selector);
    if (el && typeof text === 'string') el.textContent = text;
  };
  const setHtml = (selector, html, root = doc) => {
    const el = root.querySelector(selector);
    if (el && typeof html === 'string') el.innerHTML = html;
  };
  const setAttr = (selector, attr, val, root = doc) => {
    const el = root.querySelector(selector);
    if (el && typeof val === 'string') el.setAttribute(attr, val);
  };

  doc.documentElement.lang = safeLang;
  doc.title = t('metaTitle', safeLang);
  setAttr('meta[name="description"]', 'content', t('metaDescription', safeLang));

  // Header & navigation
  setText('.skip', copy.skip);
  setAttr('.header .brand', 'aria-label', copy.brandAria);
  setText('.header .brand-name > span', copy.brandSub);
  setAttr('.header > nav', 'aria-label', copy.navAria);
  const navLinks = [...doc.querySelectorAll('.header > nav a')];
  navLinks.forEach((link, idx) => {
    if (copy.navLinks[idx]) link.innerHTML = copy.navLinks[idx];
  });
  setAttr('#motionToggle', 'title', copy.motionTitle);
  setText('#motionToggle .motion-label', copy.motionLabel);

  const langBtn = doc.getElementById('langToggle');
  if (langBtn) {
    langBtn.setAttribute('aria-label', t('langToggleAria', safeLang));
    langBtn.setAttribute('title', t('langToggleTitle', safeLang));
    langBtn.dataset.lang = safeLang;
    for (const codeEl of langBtn.querySelectorAll('[data-lang-code]')) {
      codeEl.classList.toggle('is-active', codeEl.dataset.langCode === safeLang);
    }
  }

  // Universe section
  setHtml('.universe-kicker', copy.universeKicker);
  setHtml('#universeTitle', copy.universeTitle);
  setHtml('.universe-lead', copy.universeLead);
  setHtml('#universeExplore', copy.universeExplore);
  setAttr('#universeStage', 'aria-label', copy.universeStageAria);
  setAttr('#universeMarkers', 'aria-label', copy.universeMarkersAria);

  for (const marker of doc.querySelectorAll('#universeMarkers .universe-marker')) {
    const worldCopy = getWorldCopy(marker.dataset.world, safeLang);
    if (!worldCopy) continue;
    const span = marker.querySelector('span');
    if (span) span.textContent = worldCopy.label;
    marker.setAttribute('aria-label', worldCopy.markerAria);
  }

  setHtml('.universe-axis', copy.universeAxis);
  setText('.universe-map-hint .hint-desktop', copy.hintDesktop);
  setHtml('.universe-map-hint .hint-touch', copy.hintTouch);
  setText('.universe-map-hint .hint-control', copy.hintControl);

  setAttr('#universeSearch', 'aria-label', copy.searchLabel);
  setAttr('#universeSearch', 'title', copy.searchTitle);
  setText('#universeSearch .search-label', copy.searchLabel);
  setAttr('#universeTour', 'title', copy.tourTitle);
  setAttr('#universeQuality', 'title', copy.qualityTitle);
  const qualitySpan = doc.querySelector('#universeQuality > span:last-child');
  if (qualitySpan) qualitySpan.textContent = copy.qualityLabel;

  setAttr('#universeZoomIn', 'aria-label', copy.zoomInAria);
  setAttr('#universeZoomIn', 'title', copy.zoomInTitle);
  setAttr('#universeZoomOut', 'aria-label', copy.zoomOutAria);
  setAttr('#universeZoomOut', 'title', copy.zoomOutTitle);
  setAttr('#universeReset', 'aria-label', copy.resetAria);
  setAttr('#universeReset', 'title', copy.resetTitle);
  setAttr('#universePrev', 'aria-label', copy.prevAria);
  setAttr('#universeNext', 'aria-label', copy.nextAria);
  setText('#universeFocus', copy.focusLabel);

  const dirHeadingSpan = doc.querySelector('.universe-directory-heading > span:first-child');
  if (dirHeadingSpan) dirHeadingSpan.textContent = copy.directoryHeading;
  setAttr('.universe-shortcuts', 'aria-label', copy.shortcutsAria);
  for (const btn of doc.querySelectorAll('.universe-shortcuts button[data-world]')) {
    const pair = copy.shortcuts[btn.dataset.world];
    if (!pair) continue;
    const strong = btn.querySelector('.shortcut-copy strong');
    const small = btn.querySelector('.shortcut-copy small');
    if (strong) strong.textContent = pair[0];
    if (small) small.textContent = pair[1];
  }
  setHtml('.universe-section-end a', copy.sectionEnd);

  // Search dialog
  setText('.universe-search-header > div > span', copy.searchEyebrow);
  setText('#universeSearchTitle', copy.searchDialogTitle);
  setAttr('#universeSearchClose', 'aria-label', copy.searchCloseAria);
  setText('label[for="universeSearchInput"]', copy.searchInputLabel);
  setAttr('#universeSearchInput', 'placeholder', copy.searchPlaceholder);
  setText('#universeSearchEmpty', copy.searchEmpty);
  setText('.universe-search-footnote', copy.searchFootnote);

  // Personal intro & Cosmic 3D intro card
  setText('#heroEyebrowLeft', copy.heroEyebrowLeft);
  setText('#heroEyebrowRight', copy.heroEyebrowRight);
  setText('#heroTitleTop', copy.heroTitleTop);
  setText('#heroTitleEmphasis', copy.heroTitleEmphasis);
  setText('#heroDescription', copy.heroDescription);
  setText('#heroTwitchLabel', copy.heroTwitchLabel);
  setAttr('.hero-socials .telegram-link', 'aria-label', copy.heroTelegramAria);
  setText('.hero-socials .telegram-link > span:last-child', copy.heroTelegramLabel);
  setText('#heroHandwritten', copy.heroHandwritten);
  setHtml('.intro-bottom .text-link', copy.heroNowLink);

  setAttr('#c3canvas', 'aria-label', copy.c3CanvasAria);
  setText('#c3mouseLook', copy.c3MouseLook);
  setAttr('#c3mouseLook', 'aria-label', copy.c3MouseLookAria);
  setAttr('#c3mouseLook', 'title', copy.c3MouseLookTitle);
  setAttr('#c3audio', 'aria-label', copy.c3AudioAria);
  setAttr('#c3fullscreen', 'aria-label', copy.c3FullscreenAria);
  setHtml('#c3exit', copy.c3Exit);
  setText('#c3kicker', copy.c3Kicker);
  setHtml('#c3description', copy.c3Description);
  const c3StartLabel = doc.getElementById('c3startLabel');
  if (c3StartLabel && c3StartLabel.textContent !== t('cosmicLoading', 'ru') && c3StartLabel.textContent !== t('cosmicLoading', 'en')) {
    c3StartLabel.textContent = t('cosmicStart', safeLang);
  }
  setText('#c3startNote', copy.c3StartNote);
  setHtml('#c3startHelp', copy.c3StartHelp);
  setText('#c3localNote', copy.c3LocalNote);
  applyCosmicStaticDom(safeLang, doc);

  // Ticker
  setHtml('.ticker > div', copy.ticker);

  // Game exhibition plates: MICRO, Spider Corner, Nomera
  setAttr('#micro .micro-feature-link', 'aria-label', copy.microLinkAria);
  setText('#micro .eyebrow', copy.microEyebrow);
  setHtml('#microTitle', copy.microTitle);
  setText('#micro .micro-feature-copy > p:not(.eyebrow)', copy.microDesc);
  setHtml('#micro .micro-feature-cta', copy.microCta);
  setAttr('#micro .micro-feature-image', 'alt', copy.microImgAlt);

  setAttr('#spider .micro-feature-link', 'aria-label', copy.spiderLinkAria);
  setText('#spider .eyebrow', copy.spiderEyebrow);
  setHtml('#spiderTitle', copy.spiderTitle);
  setText('#spider .micro-feature-copy > p:not(.eyebrow)', copy.spiderDesc);
  setText('#spider .micro-feature-cta', copy.spiderCta);
  setAttr('#spider .spider-feature-image', 'alt', copy.spiderImgAlt);

  setAttr('#nomera .micro-feature-link', 'aria-label', copy.nomeraLinkAria);
  setText('#nomera .eyebrow', copy.nomeraEyebrow);
  setHtml('#nomeraTitle', copy.nomeraTitle);
  setText('#nomera .micro-feature-copy > p:not(.eyebrow)', copy.nomeraDesc);
  setAttr('#nomera .nomera-tags', 'aria-label', copy.nomeraTagsAria);
  const nomeraTagItems = [...doc.querySelectorAll('#nomera .nomera-tags li')];
  nomeraTagItems.forEach((li, idx) => {
    if (copy.nomeraTags[idx]) li.textContent = copy.nomeraTags[idx];
  });
  setHtml('#nomera .micro-feature-cta', copy.nomeraCta);
  setText('#nomera .nomera-destination', copy.nomeraDestination);
  setAttr('#nomera .nomera-feature-image', 'alt', copy.nomeraImgAlt);

  // Workshop (#projects)
  setText('#projects .projects-intro .eyebrow', copy.projectsEyebrow);
  setText('#projectsTitle', copy.projectsTitle);
  setText('#projects .projects-intro > p:last-child', copy.projectsLead);
  setAttr('#projectsFilter', 'aria-label', copy.projectsFilterAria);
  setHtml('#projectsFilter button[data-filter="all"]', copy.projectsFilterAll);
  setHtml('#projectsFilter button[data-filter="tools"]', copy.projectsFilterTools);
  setHtml('#projectsFilter button[data-filter="games"]', copy.projectsFilterGames);

  const projectRows = [...doc.querySelectorAll('#projects .project-list .project-row')];
  projectRows.forEach((row, idx) => {
    const item = copy.projectsRows[idx];
    if (!item) return;
    setText('.project-category', item.category, row);
    setText('.project-copy strong', item.title, row);
    setText('.project-description', item.desc, row);
    setHtml('.project-go', copy.projectGo, row);
  });
  setText('#projects .projects-note', copy.projectsNote);

  // Now section (#now)
  setText('#nowKicker', copy.nowKicker);
  setText('#nowTitle', copy.nowTitle);
  setHtml('#nowDescription', copy.nowDescription);
  setText('#card0Kicker', copy.card0Kicker);
  setText('#card0Title', copy.card0Title);
  setText('#card0Text', copy.card0Text);
  setText('#card0Label', copy.card0Label);
  setText('#card1Kicker', copy.card1Kicker);
  setText('#card1Title', copy.card1Title);
  setText('#card1Text', copy.card1Text);
  setText('#card1Label', copy.card1Label);
  setText('#card2Kicker', copy.card2Kicker);
  setHtml('.ideas-card .idea-art > span', copy.card2Art);
  setText('#card2Title', copy.card2Title);
  setText('#card2Text', copy.card2Text);
  setText('#card2Label', copy.card2Label);

  // Additions section
  setText('#additionsKicker', copy.additionsKicker);
  setText('#additionsTitle', copy.additionsTitle);
  setHtml('#additionsDescription', copy.additionsDescription);

  // Cats section (#cats)
  setText('#catsKicker', copy.catsKicker);
  setText('#catsTitleText', copy.catsTitleText);
  setText('#catsEmphasis', copy.catsEmphasis);
  setHtml('#catsDescription', copy.catsDescription);
  const seryogaCard = doc.querySelector('[data-gallery="seryoga"]');
  if (seryogaCard) {
    setText('.photo-label small', copy.catSeryogaSmall, seryogaCard);
    setText('.photo-label strong', copy.catSeryogaName, seryogaCard);
    setAttr('img', 'alt', copy.catSeryogaAlt, seryogaCard);
  }
  const felyaCard = doc.querySelector('[data-gallery="girls"]');
  if (felyaCard) {
    setText('.photo-label small', copy.catFelyaSmall, felyaCard);
    setText('.photo-label strong', copy.catFelyaName, felyaCard);
    setAttr('img', 'alt', copy.catFelyaAlt, felyaCard);
  }
  setText('.cats-footer > span', copy.catsFooterNote);
  setHtml('#allPhotos', copy.catsAllButton);

  // Personal Letter & Cosmic Letter (#letter)
  setText('#letterKicker', copy.letterKicker);
  setText('#letterTitleTop', copy.letterTitleTop);
  setText('#letterTitleBottom', copy.letterTitleBottom);
  setText('#letterParagraph0', copy.letterParagraph0);
  setText('#letterParagraph1', copy.letterParagraph1);
  setText('#letterParagraph2', copy.letterParagraph2);
  setText('#letterSignature', copy.letterSignature);
  setHtml('.letter-lab .lab-body h3', copy.letterLabHeading);
  setText('label[for="letterInput"]', copy.letterInputLabel);
  setAttr('#letterInput', 'placeholder', copy.letterPlaceholder);
  setAttr('.letter-lab .segmented', 'aria-label', copy.letterEffectAria);
  setText('[data-effect="orbit"]', copy.letterOrbit);
  setText('[data-effect="burst"]', copy.letterBurst);
  const letterSend = doc.getElementById('letterSend');
  if (letterSend && !letterSend.disabled) letterSend.innerHTML = copy.letterSendHtml;
  setAttr('#letterPreview', 'title', copy.letterPreviewTitle);
  setText('#letterPreview > span:last-child', copy.letterPreviewText);

  // Footer, Back-to-top & Lightbox
  setHtml('.footer > p', copy.footerTagline);
  setHtml('.footer .text-link', copy.footerTopLink);
  setText('.footer-date', copy.footerDate);
  setText('#backToTop .back-to-top-label', copy.backToTopLabel);
  setAttr('#backToTop', 'aria-label', copy.backToTopAria);
  setAttr('#backToTop', 'title', copy.backToTopTitle);
  setAttr('#closePhotos', 'aria-label', copy.closePhotosAria);
  setAttr('#prevPhoto', 'aria-label', copy.prevPhotoAria);
  setAttr('#nextPhoto', 'aria-label', copy.nextPhotoAria);
  setText('.gallery-hint', copy.galleryHint);

  return safeLang;
}

export function setSiteLanguage(lang, {persist = false} = {}) {
  const next = applySiteLanguage(lang);
  if (persist) {
    saveStoredLanguage(next);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('h3h:langchange', {detail: {lang: next}}));
  }
  return next;
}

export function initLanguage() {
  const initial = resolveInitialLanguage();
  applySiteLanguage(initial);

  if (typeof document !== 'undefined') {
    const toggle = document.getElementById('langToggle');
    if (toggle && !toggle.dataset.i18nBound) {
      toggle.dataset.i18nBound = '1';
      toggle.addEventListener('click', () => {
        const next = currentLang === 'ru' ? 'en' : 'ru';
        setSiteLanguage(next, {persist: true});
        const toastEl = document.getElementById('toast');
        if (toastEl) {
          toastEl.textContent = t('toastLangSwitched', next);
          toastEl.hidden = false;
          clearTimeout(toggle._toastTimer);
          toggle._toastTimer = setTimeout(() => {
            toastEl.hidden = true;
          }, 2600);
        }
      });
    }
  }

  if (typeof window !== 'undefined' && !window.__h3hLangListenerBound) {
    window.__h3hLangListenerBound = true;
    window.addEventListener('languagechange', () => {
      if (readQueryLang() || readSavedLang()) return;
      const detected = resolveInitialLanguage();
      if (detected !== currentLang) {
        setSiteLanguage(detected, {persist: false});
      }
    });
  }

  return initial;
}

if (typeof document !== 'undefined' && typeof window !== 'undefined' && document.getElementById('universeShell')) {
  initLanguage();
}
