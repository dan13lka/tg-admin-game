const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

let subs = 0;
let money = 0;
let theme = '';
let postCount = 0;

const contentDB = {
    memes: ["Смешной кот смотрит на тебя", "Мем про дедлайн", "Пятничное настроение", "Когда понял, что забыл сохранить мем..."],
    tech: ["Вышел новый апдейт Telegram", "Как я починил баг за 5 минут", "Обзор нового AI инструмента", "Почему JavaScript странный"],
    gossip: ["Инсайд: звёзды расстались", "Фото с закрытой вечеринки", "Кто с кем? Новые слухи", "Скандал на премии"],
    crypto: ["Биткоин снова вырос!", "Анализ рынка на сегодня", "Альткоины, которые стоит смотреть", "Как не попасть на скам"]
};

const namesDB = {
    memes: "Мемный завод",
    tech: "IT Просвет",
    gossip: "Желтый пресс",
    crypto: "Крипто Сигналы"
};

const badgesDB = {
    memes: "🤣",
    tech: "💻",
    gossip: "💅",
    crypto: "📈"
};

function startGame(selectedTheme) {
    theme = selectedTheme;
    subs = Math.floor(Math.random() * 50) + 10;
    money = 0;
    postCount = 0;
    
    document.getElementById('channel-name').innerText = namesDB[theme];
    document.getElementById('channel-badge').innerText = badgesDB[theme];
    
    document.getElementById('setup-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    
    updateUI();
    logEvent("Добро пожаловать! Начни постить.", "#4a86ff");
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
}

function updateUI() {
    document.getElementById('subs-count').innerText = subs;
    document.getElementById('money-count').innerText = money;
    
    // Проверка на бан
    if (subs < 0) {
        gameOver();
    }
}

function generatePost() {
    const themes = contentDB[theme];
    return themes[Math.floor(Math.random() * themes.length)];
}

function doAction(type) {
    if (subs <= 0 && type !== 'boost') {
        logEvent("У тебя нет подписчиков! Купи рекламу.", "#ff5252");
        return;
    }

    let changeSubs = 0;
    let changeMoney = 0;
    let logMsg = "";
    let logColor = "#fff";

    if (type === 'post') {
        changeSubs = Math.floor(Math.random() * 15) + 5;
        changeMoney = Math.floor(Math.random() * 5);
        logMsg = `📝 Пост опубликован! +${changeSubs} подписчиков.`;
        logColor = "#64b5f6";
    } 
    else if (type === 'ad') {
        if (subs < 20) {
            logEvent("Слишком мало подписчиков для рекламы!", "#ff5252");
            return;
        }
        changeSubs = -(Math.floor(Math.random() * 15) + 5); // Теряем подписчиков
        changeMoney = Math.floor(Math.random() * 30) + 20; // Получаем деньги
        logMsg = `💰 Реклама продана! +${changeMoney}$, но -${Math.abs(changeSubs)} подписчиков.`;
        logColor = "#ffc107";
    } 
    else if (type === 'boost') {
        if (money < 30) {
            logEvent("Не хватает денег на продвижение!", "#ff5252");
            return;
        }
        changeMoney = -30;
        changeSubs = Math.floor(Math.random() * 30) + 10;
        logMsg = `🚀 Продвижение запущено! -30$, +${changeSubs} подписчиков.`;
        logColor = "#81c784";
    }

    subs += changeSubs;
    money += changeMoney;
    
    // Обновляем телефон
    document.getElementById('post-text').innerText = generatePost();
    
    // Эффекты
    if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    
    logEvent(logMsg, logColor);
    updateUI();
}

function logEvent(text, color) {
    const logEl = document.getElementById('event-log');
    logEl.innerText = text;
    logEl.style.color = color;
    logEl.style.opacity = 1;
    
    // Плавное исчезновение через 3 секунды
    clearTimeout(window.logTimeout);
    window.logTimeout = setTimeout(() => {
        logEl.style.opacity = 0.5;
    }, 3000);
}

function gameOver() {
    // Просто блокируем кнопки и показываем сообщение
    document.querySelector('.actions-panel').innerHTML = '<h2 style="color:red; text-align:center; width:100%;">КАНАЛ ЗАБАНЕН</h2>';
    document.getElementById('post-text').innerText = "Ваш канал улетел в бан за накрутку и спам. Игра окончена.";
    if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('error');
}
