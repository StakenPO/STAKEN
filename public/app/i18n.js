/* AERA – language layer (English / Russian).
 * The panel is written in English. When Russian is selected, every text node, placeholder and title in the
 * rendered panel (and every toast / banner built in main.js) goes through t(): exact phrases first, then patterns
 * for sentences with numbers inside. Unknown text stays in English, so nothing ever breaks. */
(function (root) {
  'use strict';

  let lang = 'en';

  const plRu = (n, one, few, many) => {
    n = Math.abs(n) % 100; const d = n % 10;
    if (n > 10 && n < 20) return many;
    if (d > 1 && d < 5) return few;
    if (d === 1) return one;
    return many;
  };

  const RU = {
    'Hide': 'Скрыть', 'Close': 'Закрыть', 'Look and sound': 'Вид и звук', 'For support': 'Для поддержки', 'Hotkeys': 'Горячие клавиши', 'Share': 'Поделиться', 'Result card': 'Карточка результата', 'Hide the amount': 'Скрыть сумму', 'Copy image': 'Копировать', 'Save': 'Сохранить', 'Copy link to AERA': 'Скопировать ссылку на AERA',
    'Alt + arrow up = BUY, Alt + arrow down = SELL. A trade opens at once, without a question. Works only while a session is running and the panel is open.': 'Alt + стрелка вверх: купить, Alt + стрелка вниз: продать. Сделка откроется сразу, без вопросов. Работает, только когда сессия идёт и панель открыта.',
    'Link copied': 'Ссылка скопирована', 'Image copied': 'Картинка скопирована', 'Image saved': 'Картинка сохранена', 'Could not copy': 'Не удалось скопировать', 'Series result': 'Итог серии', 'Session result': 'Итог сессии', 'Demo account': 'Демо-счёт', 'Test account': 'Тестовый счёт', 'Trading is risky. You can lose your money.': 'Торговля связана с риском. Можно потерять деньги.',
    'Waiting for the result': 'Жду результат', 'Possible loss': 'Возможная потеря', 'Fail chance at a 50% win rate': 'Риск срыва при 50% выигранных сделок', 'Stop': 'Стоп', 'Target reached': 'Цель достигнута', 'All trades used': 'Сделки по плану закончились',
    'One session, free': 'Одна сессия, бесплатно', 'Free trial: one session': 'Пробный период: одна сессия', 'Your trial session is over': 'Пробная сессия закончилась', 'Continue with AERA': 'Продолжить с AERA', 'Your session is saved': 'Сессия сохранена', '0 = off': '0 = выключен',
    /* header / tabs */
    'SESSION MANAGER': 'МЕНЕДЖЕР СЕССИЙ', 'Minimize': 'Свернуть', 'Hide (the AERA icon in the toolbar brings it back)': 'Закрыть (вернуть: значок AERA вверху браузера)', 'Checking the license\u2026': 'Проверяем ключ\u2026', 'This key is already used on another device. Write to support and we will free it.': 'Ключ уже занят другим устройством. Напиши в поддержку, мы освободим его.', 'The license could not be verified. AERA keeps trying by itself. Check your internet.': 'Не получилось проверить ключ. AERA пробует снова сама. Проверь интернет.', 'Language': 'Язык', 'Trade': 'Торговля', 'Settings': 'Настройки',
    'Ready': 'Готов', 'License': 'Лицензия',
    /* license / trial */
    'License key': 'Ключ лицензии', 'Change': 'Сменить', 'Cancel': 'Отмена', 'Back': 'Назад', 'Activate': 'Активировать',
    'Add key (extends time)': 'Добавить ключ (продлит время)', 'Get a key': 'Купить ключ', 'Enter key': 'Ввести ключ',
    'Lifetime': 'Навсегда', 'Expired': 'Срок истёк', 'Not activated': 'Не активирована', 'Active': 'Активна',
    'System clock was changed': 'Системное время изменено', 'Free trial is over': 'Пробный период закончился', 'Free trial': 'Пробный период',
    'License required': 'Нужна лицензия',
    'Enter the key you received from the seller to unlock AERA.': 'Введите ключ, полученный от продавца, чтобы открыть AERA.',
    'Your session is saved and goes on after activation.': 'Сессия сохранена и продолжится после активации.',
    'Enter your key': 'Введите ключ', 'Start': 'Начать',
    'Get a trial key': 'Получить пробный ключ', 'Free, takes a few seconds': 'Бесплатно, за пару секунд', 'Full access': 'Полный доступ',
    'This trial key is already used on another device.': 'Этот пробный ключ уже работает на другом устройстве.', 'Too many attempts. Try again in 10 minutes.': 'Слишком много попыток. Попробуйте через 10 минут.',
    'This is a trial key. You need a full one.': 'Это пробный ключ. Нужен полный.',
    'Get a free key': 'Получить ключ бесплатно', 'With a deposit from $100 on a new account': 'С депозитом от $100 на новом аккаунте',
    '$67 for lifetime access': '$67 за доступ навсегда', 'No deposit, any account': 'Без депозита, на любом аккаунте', 'I already have a key': 'У меня уже есть ключ',
    'Your license has expired. Enter a new key to continue.': 'Срок лицензии истёк. Введите новый ключ, чтобы продолжить.',
    'Your system clock was set back. Fix the date and time to continue.': 'Системное время переведено назад. Исправьте дату и время, чтобы продолжить.',
    'Invalid key format.': 'Неверный формат ключа.', 'Invalid key.': 'Неверный ключ.', 'This key has already been used.': 'Этот ключ уже использован.',
    'Activated: lifetime access.': 'Активировано: доступ навсегда.',
    'This key has been blocked.': 'Этот ключ заблокирован.',
    'This key is already used on the maximum number of devices.': 'Этот ключ уже используется на максимальном числе устройств.',
    'This key has expired.': 'Срок действия ключа истёк.',
    'This device is not activated. Enter the key again.': 'Это устройство не активировано. Введите ключ ещё раз.',
    'The license server is not ready yet. Try again later.': 'Сервер лицензий пока не готов. Попробуйте позже.',
    'No connection to the license server. Check your internet and try again.': 'Нет связи с сервером лицензий. Проверьте интернет и попробуйте снова.',
    'Connection needed to verify the license': 'Нужен интернет для проверки лицензии', 'License was blocked': 'Лицензия заблокирована',
    'License is not active on this device': 'Лицензия не активна на этом устройстве',
    'The license could not be verified. Connect to the internet and reload the page.': 'Не удалось проверить лицензию. Подключитесь к интернету и обновите страницу.',
    'This license was blocked. Contact the seller.': 'Эта лицензия заблокирована. Напишите продавцу.',
    'This license is not active on this device. Enter your key again.': 'Эта лицензия не активна на этом устройстве. Введите ключ ещё раз.', 'Cannot verify the key on this page.': 'Не удалось проверить ключ на этой странице.',
    'Don’t have a key yet? Get one from the seller.': 'Ещё нет ключа? Получите его у продавца.',
    /* details / report */
    'Balance': 'Баланс', 'P/L': 'P/L', 'Wins': 'Победы', 'Payout': 'Выплата', 'Target': 'Цель', 'Wins / Left': 'Победы / Осталось', 'Asset': 'Актив',
    'SESSION DETAILS': 'Детали сессии', 'Session details': 'Детали сессии', 'SESSION STATS': 'Итоги сессий',
    'Start balance': 'Начальный баланс', 'End balance': 'Конечный баланс', 'Sessions won': 'Выиграно сессий', 'Trades': 'Сделки', 'Ended': 'Завершено',
    /* planner */
    'Waiting for balance and payout from the page…': 'Жду баланс и выплату со страницы…',
    'Risk amount': 'Сумма риска', 'Target profit $': 'Целевая прибыль $', 'Max liquidation': 'Макс. потери', 'Wins needed': 'Нужно побед',
    'First stake': 'Первая ставка', 'Final capital': 'Итог', 'Account gain': 'Прирост', 'Win profit': 'Прибыль',
    'Trade loss limit': 'Проигрышей до', 'Min capital needed': 'Мин. капитал', '⧉ Share Settings': '⧉ Поделиться планом',
    'Start session': 'Начать сессию', 'Start anyway': 'Всё равно начать', 'Session Log': 'Журнал сессии', 'Session log': 'Журнал сессии',
    'End session · show stats': 'Завершить · показать итоги',
    /* presets */
    'Presets': 'Пресеты', 'Recommended': 'Рекомендуемый', 'Conservative': 'Консервативный', 'Medium': 'Средний', 'Aggressive': 'Рисковый',
    'Slow and steady': 'Медленно и надёжно', 'Best balance of profit and safety': 'Лучший баланс прибыли и безопасности',
    'More profit, more risk': 'Больше прибыли, больше риска', 'Big profit, big risk': 'Большая прибыль, большой риск',
    'Fail chance is estimated at a 50% win rate. A failed session loses the risk amount.': 'Риск провала оценён при 50% выигрышных сделок. Неудачная сессия теряет сумму риска.',
    'Classic': 'Классический', 'Steady': 'Стабильный', 'Few trades, low fail chance': 'Мало сделок, низкий риск провала', 'A bit more profit, still safe': 'Чуть больше прибыли, всё ещё безопасно',
    'Unlimited sessions and full trade log': 'Безлимитные сессии и полный журнал сделок', 'Auto stakes and ready-made presets': 'Автоставки и готовые пресеты', 'CSV export and profit card': 'Экспорт CSV и карточка прибыли',
    'Nothing to export yet. Finish a session with trades first.': 'Пока нечего экспортировать. Сначала завершите сессию со сделками.', 'Profit card saved.': 'Карточка прибыли сохранена.', 'Could not create the image.': 'Не удалось создать изображение.',
    'Applied': 'Выбрано',
    'Session goal': 'Цель сессии', 'Fail chance': 'Риск провала', 'My plan': 'Свой план', 'Preset': 'План', 'Goal': 'Цель', 'Fail': 'Провал',
    'Adjust plan': 'Настроить план', 'Hide controls': 'Скрыть настройки', 'Copy plan': 'Скопировать план', 'Longest plan, lowest fail chance': 'Самый длинный план, минимальный риск провала', 'Open': 'Развернуть',
    'AERA already runs in another tab': 'AERA уже работает в другой вкладке', 'Two tabs would place trades from the same plan. Continue there, or move the session to this tab.': 'Две вкладки ставили бы сделки по одному плану. Продолжи там или перенеси сессию сюда.', 'Continue here': 'Продолжить здесь',
    'Forecast': 'Прогноз', 'Trades you win, %': 'Выигранных сделок, %', 'Set by you': 'Задано тобой', 'From your own log': 'Из твоего журнала', 'A coin flip. Your own number appears after 50 trades': 'Как монетка. Твоя цифра появится после 50 сделок',
    'Successful sessions': 'Успешных сессий', 'One failure takes away': 'Один провал забирает', 'It costs successful sessions': 'Это успешных сессий', 'Average per session': 'В среднем за сессию', 'Break-even at': 'В ноль при победах от', 'Trades you win': 'Выигранных сделок',
    'Daily loss limit reached': 'Дневной лимит потерь', 'Daily loss limit reached. New sessions open tomorrow.': 'Дневной лимит потерь достигнут. Новые сессии откроются завтра.', 'Daily loss limit, %': 'Дневной лимит потерь, %', 'no new session today after losing this much, 0 = off': 'после такой потери новых сессий сегодня нет, 0 = выключено',
    'How did this trade close?': 'Чем закончилась сделка?', 'Won': 'Плюс', 'Lost': 'Минус', 'Refund': 'Возврат', 'Trade already closed?': 'Сделка уже закрыта?', 'Outside sessions': 'Вне сессий',
    'The extension was updated. Reload this page.': 'Расширение обновилось. Перезагрузи страницу.', 'No trade opened. Check the site before you press again.': 'Сделка не открылась. Проверь сайт, прежде чем нажимать снова.', 'Payout not detected. Nothing was placed.': 'Выплата не найдена. Сделка не открыта.',
    'used until the first payout; then it follows the site': 'до первой выплаты; потом подстраивается под сайт', 'Movement of the orbit and the light. By default this follows the system setting.': 'Движение орбиты и света. По умолчанию как в настройках системы.',
    'Ring': 'Кольцо', 'Trades left': 'Осталось сделок', 'Animations': 'Анимации', 'Movement of the plates and the light. By default this follows the system setting.': 'Движение плит и света. По умолчанию как в настройках системы.', 'Result': 'Результат',
    /* active / finished */
    'Next stake': 'Следующая ставка', 'BUY': 'Купить', 'SELL': 'Продать', 'Paused': 'Пауза',
    'TRADE RUNNING': 'Сделка идёт', 'PLACING TRADE…': 'Открываю сделку…', 'End session': 'Завершить сессию',
    'Payout or balance not detected — open Settings → Check page.': 'Выплата или баланс не определены — откройте Настройки → Настройка страницы.',
    'Session complete': 'Сессия завершена', 'Session over': 'Сессия окончена', 'Session closed': 'Сессия закрыта',
    'Target reached. Stop here.': 'Цель достигнута. Остановитесь.', 'All trades used. Stop here.': 'Все сделки использованы. Остановитесь.', 'Session closed. Stop here.': 'Сессия закрыта. Остановитесь.',
    'Repeat Session': 'Повторить сессию', 'Change plan': 'Изменить план',
    'WIN': 'ПЛЮС', 'LOSS': 'МИНУС', 'TIE': 'НИЧЬЯ',
    'No trades yet': 'Сделок пока нет', 'No active session': 'Нет активной сессии', 'Past sessions': 'Прошлые сессии', 'Nothing yet': 'Пока ничего',
    'Export CSV': 'Экспорт CSV', 'Profit card (PNG)': 'Карточка прибыли (PNG)',
    /* setup warnings */
    'Run setup (3 clicks)': 'Настроить (3 клика)', 'amount field': 'поле суммы', 'BUY button': 'кнопка КУПИТЬ', 'SELL button': 'кнопка ПРОДАТЬ',
    /* settings nav */
    'Preferences': 'Предпочтения', 'Sounds, mini log, staking, modes': 'Звуки, мини-журнал, ставки, режимы', 'Trading plan': 'Торговый план',
    'Target, stakes, payout, expiry': 'Цель, ставки, выплата, экспирация', 'Page setup': 'Настройка страницы', 'Elements set': 'Элементы выбраны',
    'Run setup or check page': 'Запустите настройку или проверку', 'Data': 'Данные', 'Reset': 'Сброс', 'Reset all data': 'Сбросить все данные',
    /* preferences */
    'Celebration': 'Празднование', 'Sparkles': 'Искры', 'Retro Future': 'Ретро-футуризм', 'Off': 'Выкл', 'On': 'Вкл',
    'Sounds': 'Звуки', 'Hide ID number': 'Скрывать ID', 'Mini log': 'Мини-журнал', 'Dynamic staking': 'Динамические ставки', 'Auto continue': 'Автопродолжение',
    'Compact mode': 'Компактный режим', 'Test mode': 'Тестовый режим',
    'Pocket Option changes an asset’s payout while you trade. With this on, the stakes you have left follow the live payout so the plan stays correct. Your trades and wins do not change. Off = the payout is frozen at the start of the session.':
      'Pocket Option меняет выплату актива во время торговли. Когда включено, оставшиеся ставки следуют за текущей выплатой, и план остаётся верным. Ваши сделки и победы не меняются. Выкл = выплата фиксируется на старте сессии.',
    'Starts the next session automatically a few seconds after one ends in profit, resized to your new balance.':
      'Через несколько секунд после сессии с прибылью автоматически запускает следующую, пересчитанную под новый баланс.',
    'Strips the trading panel back to the grid and buttons. Mini log switches off. Warnings still show.':
      'Оставляет на панели только сетку и кнопки. Мини-журнал отключается. Предупреждения остаются.',
    'Practice run: nothing is typed or clicked on the site. Trades are simulated (coin flip, with the live payout) on a virtual balance. Turn it on or off only between sessions.':
      'Тренировка: на сайте ничего не вводится и не нажимается. Сделки имитируются (орёл-решка, с текущей выплатой) на виртуальном балансе. Включайте и выключайте только между сессиями.',
    /* plan */
    'Target type': 'Тип цели', 'Auto = fit all trades into the risk amount': 'Авто = уместить все сделки в сумму риска', 'Auto': 'Авто', '% of balance': '% от баланса', 'Fixed $': 'Фиксированная $',
    'Min stake $': 'Мин. ставка $', 'Max stake cap': 'Лимит ставки', '% of balance, 0 = off': '% от баланса, 0 = выкл', 'Min payout %': 'Мин. выплата %',
    'warn and suggest another asset below this': 'ниже этого предупредить и предложить другой актив', 'Expiry fallback (s)': 'Экспирация по умолчанию (с)',
    'Loss detect delay (ms)': 'Задержка фиксации проигрыша (мс)', 'used until the first win; then a loss is shown as fast as a win': 'нужна до первой победы; потом проигрыш фиксируется так же быстро, как победа',
    'Volume %': 'Громкость %', 'Stake entry': 'Ввод ставки', 'Keypad = tap the on-screen digits (mobile site)': 'Клавиатура = нажимать цифры на экране (мобильный сайт)',
    'Typing': 'Печать', 'On-screen keypad': 'Экранная клавиатура', 'BUY / SELL does': 'Кнопки КУПИТЬ / ПРОДАТЬ', 'Click on site': 'Нажимать на сайте', 'Only fill stake': 'Только вводить ставку',
    /* page setup */
    'Amount': 'Сумма', 'Saved per website. Or fix one element: press it, then click that element on the site.': 'Сохраняется для каждого сайта отдельно. Или исправьте один элемент: нажмите кнопку, затем кликните по элементу на сайте.',
    'Copy page report': 'Скопировать отчёт о странице', 'Selector overrides (optional)': 'Свои селекторы (необязательно)', 'Check page': 'Проверить страницу',
    'CSS selector': 'CSS-селектор', 'Account': 'Аккаунт', 'Expiry': 'Экспирация', 'Amount field': 'Поле суммы', 'Up/Buy button': 'Кнопка Вверх/Купить', 'Down/Sell button': 'Кнопка Вниз/Продать',
    'not read (fallback used)': 'не прочитана (используется запасная)',
    /* misc banners / toasts (main.js) */
    'Balance or payout not detected. Settings → Check page.': 'Баланс или выплата не определены. Настройки → Проверить страницу.',
    'Balance not detected.': 'Баланс не определён.', 'Saved.': 'Сохранено.', 'Cancelled.': 'Отменено.', 'Setup cancelled.': 'Настройка отменена.',
    'Setup started: follow the orange hint on the page.': 'Настройка запущена: следуйте оранжевой подсказке на странице.',
    'Finish or end the current session first.': 'Сначала завершите текущую сессию.', 'Plan copied to clipboard.': 'План скопирован.',
    'Page report copied. Paste it into a message to the seller.': 'Отчёт скопирован. Вставьте его в сообщение продавцу.', 'Could not copy.': 'Не удалось скопировать.',
    'Up/Down button not found. Press "Run setup", or switch to "Only fill stake".': 'Кнопка Вверх/Вниз не найдена. Нажмите «Настроить» или переключитесь на «Только вводить ставку».',
    'No trade opened — the site may ignore script clicks. Try "Only fill stake" in Settings.': 'Сделка не открылась — сайт мог проигнорировать клик. Попробуйте «Только вводить ставку» в настройках.',
    'No trade detected, tracking cancelled.': 'Сделка не обнаружена, отслеживание отменено.',
    'Delete settings, session and history?': 'Удалить настройки, сессию и историю?',
    'the AMOUNT field (where the stake is typed)': 'ПОЛЕ СУММЫ (куда вводится ставка)', 'the BUY / Up button': 'кнопку КУПИТЬ / Вверх', 'the SELL / Down button': 'кнопку ПРОДАТЬ / Вниз',
    'SESSION COMPLETE': 'СЕССИЯ ЗАВЕРШЕНА',
    /* site.js reasons */
    'Amount field not found': 'Поле суммы не найдено', 'The stake is not a text field and no keypad opened': 'Ставка — не текстовое поле, и клавиатура не открылась',
    'On-screen keypad not found': 'Экранная клавиатура не найдена', 'Keypad has no "." key': 'На клавиатуре нет клавиши «.»', 'Keypad backspace key not found': 'Клавиша стирания на клавиатуре не найдена',
  };

  const P = [];   // [regex, function(match) -> string]
  const add = (re, fn) => P.push([re, fn]);

  add(/^Trades made by the plan: (\d+)$/, (m) => 'Сделок по плану: ' + m[1]);
  add(/^Wins: (\d+) of (\d+)$/, (m) => 'Победы: ' + m[1] + ' из ' + m[2]);
  add(/^Trades: (\d+)$/, (m) => 'Сделок: ' + m[1]);
  add(/^Sessions won: (\d+) of (\d+)$/, (m) => 'Удачных сессий: ' + m[1] + ' из ' + m[2]);
  add(/^⚠ Payout is (\d+)%, below your (\d+)%\. Higher now:$/, (m) => '⚠ Выплата ' + m[1] + '%, а нужно от ' + m[2] + '%. Сейчас выше:');
  add(/^Session result: (.+)$/, (m) => 'Итог сессии: ' + m[1]);
  add(/^Activated: \+(\d+) days\.$/, (m) => 'Активировано: +' + m[1] + ' ' + plRu(+m[1], 'день', 'дня', 'дней') + '.');
  add(/^(\d+)d (\d+)h left$/, (m) => 'Осталось ' + m[1] + ' д ' + m[2] + ' ч');
  add(/^(\d+)h (\d+)m left$/, (m) => 'Осталось ' + m[1] + ' ч ' + m[2] + ' мин');
  add(/^until (.+)$/, (m) => 'до ' + m[1]);
  add(/^License ID: (.*)$/, (m) => 'ID лицензии: ' + m[1]);
  add(/^of (\$[\d,.]+) · risk (.+)%$/, (m) => 'из ' + m[1] + ' · риск ' + m[2] + '%');
  add(/^from Pocket Option$/, () => 'с Pocket Option');
  add(/^from page$/, () => 'со страницы');
  add(/^(\$[\d,.]+) or more is needed for this plan\.$/, (m) => 'Для этого плана нужно от ' + m[1]);
  add(/^⚠ Payout is (\d+)%, below your (\d+)%\. Open the asset list and AERA will show the best one\.$/, (m) => '⚠ Выплата ' + m[1] + '%, а нужно от ' + m[2] + '%. Откройте список активов, и AERA покажет лучший.');
  add(/^The panel cannot find on this page: (.+)\.$/, (m) => 'Панель не находит на странице: ' + m[1].split(', ').map(t).join(', ') + '.');
  add(/^plan (\$[\d,.]+) → site minimum (\$[\d,.]+)$/, (m) => 'план ' + m[1] + ' → минимум ' + m[2]);
  add(/^plan (\$[\d,.]+) → all that is left$/, (m) => 'план ' + m[1] + ' → весь остаток');
  add(/^The plan now calls for (\$[\d,.]+), below Pocket Option's (\$[\d,.]+) minimum\. Trading on would break the sequence\.$/, (m) => 'План требует ' + m[1] + ', это ниже минимума Pocket Option (' + m[2] + '). Продолжение нарушит последовательность.');
  add(/^The plan calls for (\$[\d,.]+) — more than your balance\. Stop here\.$/, (m) => 'План требует ' + m[1] + ' — больше вашего баланса. Остановитесь.');
  add(/^The plan calls for (\$[\d,.]+), above your (.+)% stake cap \((\$[\d,.]+)\)\. Raise the cap in Settings or end the session\.$/, (m) => 'План требует ' + m[1] + ', это выше вашего лимита ставки ' + m[2] + '% (' + m[3] + '). Увеличьте лимит в настройках или завершите сессию.');
  add(/^(\d+)S$/, (m) => m[1] + ' с');
  add(/^Wins (\d+) of (\d+) · (\d+) left$/, (m) => 'Победы ' + m[1] + ' из ' + m[2] + ' · осталось ' + m[3]);
  add(/^Wins (\d+) of (\d+) · trades (\d+)$/, (m) => 'Победы ' + m[1] + ' из ' + m[2] + ' · сделок ' + m[3]);
  add(/^This session belongs to the (\w+) account$/, (m) => 'Сессия открыта на счёте ' + m[1]);
  add(/^Now (\w+) is open\. Buttons/, (m) => 'Сейчас открыт ' + m[1] + '. Кнопки заблокированы, чтобы ставка не ушла не на тот счёт. Вернись на прежний счёт, и сессия продолжится.');
  add(/^Balance changed by (\S+) outside the session/, (m) => 'Баланс изменился на ' + m[1] + ' не из-за сессии. План это не учитывает.');
  add(/^Corrected: the last trade was a (\w+)\.$/, (m) => 'Исправлено: последняя сделка, ' + ({ WIN: 'плюс', TIE: 'возврат' }[m[1]] || m[1]) + '.');
  add(/^The plan calls for (\S+) — more than is left/, (m) => 'По плану нужно ' + m[1] + ', это больше, чем осталось у сессии. Остановись.');
  add(/^([\d.]+%) of (\d+)$/, (m) => m[1] + ' из ' + m[2]);
  add(/^(\d+) of (\d+)$/, (m) => m[1] + ' из ' + m[2]);
  add(/^BUY (\$.+)$/, (m) => 'Купить ' + m[1]);
  add(/^SELL (\$.+)$/, (m) => 'Продать ' + m[1]);
  add(/^End session and keep (.+)$/, (m) => 'Завершить с ' + m[1]);
  add(/^End session and take (.+)$/, (m) => 'Завершить с ' + m[1]);
  add(/^(\d+) of (\d+) sessions? won( today)?$/, (m) => 'Выиграно сессий: ' + m[1] + ' из ' + m[2] + (m[3] ? ' сегодня' : ''));
  add(/^Current session · (.+)$/, (m) => 'Текущая сессия · ' + m[1]);
  add(/^(\d+)\/(\d+) wins · (\d+) tr$/, (m) => m[1] + '/' + m[2] + ' побед · ' + m[3] + ' сд.');
  add(/^([✓✗]) ([^:]+?)(: .*)?$/, (m) => m[1] + ' ' + t(m[2]) + (m[3] ? ': ' + (RU[m[3].slice(2)] || m[3].slice(2)) : ''));
  add(/^(\d+) wins? in (\d+) trades$/, (m) => m[1] + ' ' + plRu(+m[1], 'победа', 'победы', 'побед') + ' из ' + m[2] + ' сделок');
  add(/^Profit (\+?\$[\d,.]+) \(([\d.]+)%\)$/, (m) => 'Прибыль ' + m[1] + ' (' + m[2] + '%)');
  add(/^First stake (\$[\d,.]+)$/, (m) => 'Первая ставка ' + m[1]);
  add(/^Fail chance ~([\d.]+)%$/, (m) => 'Риск провала ~' + m[1] + '%');
  add(/^Needs (\$[\d,.]+)$/, (m) => 'Нужно ' + m[1]);
  add(/^(.+)\. Press "Run setup" in the panel\.$/, (m) => t(m[1]) + '. Нажмите «Настроить» в панели.');
  add(/^The site did not accept the stake \(field shows (.+), wanted (.+)\)\. Nothing was placed\.$/, (m) => 'Сайт не принял ставку (в поле ' + m[1] + ', нужно ' + m[2] + '). Ничего не открыто.');
  add(/^Stake set to (\$[\d,.]+) — now press (Up|Down) on the site\.$/, (m) => 'Ставка ' + m[1] + ' введена — теперь нажмите ' + (m[2] === 'Up' ? 'Вверх' : 'Вниз') + ' на сайте.');
  add(/^Corrected: the last trade was a (WIN|TIE)\. If this repeats, raise "Expiry fallback" or set the expiry on the site\.$/, (m) => 'Исправлено: последняя сделка была ' + (m[1] === 'WIN' ? 'ПЛЮСОВОЙ' : 'вничью') + '. Если повторится, увеличьте «Экспирацию по умолчанию» или задайте экспирацию на сайте.');
  add(/^That is the same element as (\w+)\. Pick the right one\.$/, (m) => 'Это тот же элемент, что и ' + m[1] + '. Выберите правильный.');
  add(/^Setup done\. Look at the site: the stake should now show (.+)\. If it does not, press Run setup again and pick the right field\.$/, (m) => 'Настройка готова. Посмотрите на сайт: там должна быть ставка ' + m[1] + '. Если нет, запустите настройку снова и выберите правильное поле.');
  add(/^Setup saved, but the test fill failed: (.+)\. Pick the field where you type the stake\.$/, (m) => 'Настройка сохранена, но тестовый ввод не удался: ' + t(m[1]) + '. Выберите поле, куда вводится ставка.');
  add(/^AERA: click (.+)\. Nothing will be placed\. Esc = cancel\.$/, (m) => 'AERA: кликните на ' + t(m[1]) + '. Ничего не откроется. Esc — отмена.');
  add(/^AERA setup (\d)\/3: click (.+)\. Nothing will be placed\. Esc = cancel\.$/, (m) => 'AERA, шаг ' + m[1] + '/3: кликните на ' + t(m[2]) + '. Ничего не откроется. Esc — отмена.');

  function t(s) {
    if (lang !== 'ru' || !s) return s;
    const k = String(s);
    if (Object.prototype.hasOwnProperty.call(RU, k)) return RU[k];
    for (const [re, fn] of P) { const m = k.match(re); if (m) return fn(m); }
    return s;
  }

  /* translate a rendered DOM subtree in place (text nodes + placeholder / title / aria-label) */
  function apply(node) {
    if (lang !== 'ru' || !node) return;
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const raw = n.nodeValue;
      const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/);
      if (!m[2]) continue;
      const core = m[2].replace(/\s+/g, ' ');
      const out = t(core);
      if (out !== core) n.nodeValue = m[1] + out + m[3];
    }
    node.querySelectorAll('[placeholder],[title],[aria-label]').forEach((el) => {
      for (const a of ['placeholder', 'title', 'aria-label']) if (el.hasAttribute(a)) el.setAttribute(a, t(el.getAttribute(a)));
    });
  }

  const setLang = (l) => { lang = l === 'ru' ? 'ru' : 'en'; };
  const getLang = () => lang;
  const detect = () => (/^ru|^uk|^be|^kk/i.test((navigator.language || '')) ? 'ru' : 'en');

  root.PPI18n = { t, apply, setLang, getLang, detect };
})(typeof self !== 'undefined' ? self : globalThis);
