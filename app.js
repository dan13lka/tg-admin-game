// Инициализация Telegram WebApp
const tg = window.Telegram.WebApp;
tg.ready();
tg.expand(); // Развернуть на весь экран

let subscribers = 0;
let currentTheme = '';
let postsCount = 0;

// Словари контента под разные темы
const contentDB = {
    memes: [
        "Когда понял, что забыл сохранить мем...",
        "Смешной кот смотрит на тебя",
        "Пятничное настроение",
        "Мем про дедлайн"
    ],
    tech: [
        "Вышел новый апдейт Telegram",
        "Как я починил баг за 5 минут",
        "Обзор нового AI инструмента",
        "Почему JavaScript странный"
    ],
    gossip: [
        "Инсайд: звёзды расстались",
        "Фото с закрытой вечеринки",
        "Кто с кем? Новые слухи",
        "Скандал на премии"
    ],
    crypto: [
        "Биткоин снова вырос!",
        "Анализ рынка на сегодня",
        "Альткоины, которые стоит смотреть",
        "Как не попасть на скам"
    ]
};

function startGame(theme) {
    currentTheme = theme;
    subscribers = Math.floor(Math.random() * 100) + 10; // Стартуем с 10-100 подписчиков
    document.getElementById('setup-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    updateUI();
    
    // Вибрация при старте (если поддерживается)
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
}

function generatePost() {
    const themes = contentDB[currentTheme];
    const randomText = themes[Math.floor(Math.random() * themes.length)];
    return `${randomText}\n\n[Пост #${postsCount + 1}]`;
}

function updateUI() {
    document.getElementById('subs-count').innerText = subscribers;
    document.getElementById('post-text').innerText = generatePost();
}

function publishPost() {
    postsCount++;
    // Рандомный прирост (от 1 до 15)
    const gain = Math.floor(Math.random() * 15) + 1;
    subscribers += gain;
    
    // Эффекты
    if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    
    // Обновляем экран
    updateUI();
    
    // Простой алерт через Telegram (если хочется)
    // tg.showAlert(`+${gain} подписчиков!`);
}
