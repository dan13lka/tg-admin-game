const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

// Состояние игры
let gameState = {
    subs: 0,
    money: 0,
    energy: 10,
    maxEnergy: 10,
    lvl: 1,
    theme: '',
    activeReactions: ['👍', '❤️'], // Доступные реакции
    ownedReactions: ['👍', '❤️'],
    lastEnergyTime: Date.now(),
    lastPostText: 'Тут будет пост...'
};

// Конфигурация
const contentDB = {
    memes: ["Смешной кот", "Мем про дедлайн", "Пятничное настроение"],
    tech: ["Апдейт Telegram", "Починил баг", "Обзор AI"],
    gossip: ["Звёзды расстались", "Фото с вечеринки", "Скандал"],
    crypto: ["Биткоин вырос!", "Анализ рынка", "Как не попасть на скам"]
};
const namesDB = { memes: "Мемный завод", tech: "IT Просвет", gossip: "Желтый пресс", crypto: "Крипто Сигналы" };
const lvlThresholds = [0, 100, 500, 2000, 10000, 50000, 250000]; // Пороги подписчиков для уровней

const allReactions = [
    { emoji: '👍', price: 0, lvlReq: 1 },
    { emoji: '❤️', price: 0, lvlReq: 1 },
    { emoji: '🔥', price: 50, lvlReq: 2 },
    { emoji: '😂', price: 100, lvlReq: 2 },
    { emoji: '😮', price: 250, lvlReq: 3 },
    { emoji: '😢', price: 500, lvlReq: 4 },
    { emoji: '💩', price: 1000, lvlReq: 5 },
    { emoji: '👎', price: 2500, lvlReq: 6 }
];

const chatData = {
    mom: { name: "Мама", history: [{ text: "Ты поел?", type: "in" }], replies: ["Где ты?", "Я вижу, что ты онлайн"] },
    ex: { name: "Бывшая", history: [{ text: "Привет...", type: "in" }], replies: ["Ты изменился...", "Может, встретимся?"] },
    friend: { name: "Кент", history: [{ text: "Здарова", type: "in" }], replies: ["Го пивас?", "Ты че, ботанишь?"] }
};

let currentChat = '';

// Загрузка игры
window.onload = () => {
    loadGame();
    setInterval(updateEnergyRegen, 1000); // Проверка энергии каждую секунду
    setInterval(saveGame, 5000); // Автосохранение
};

function startGame(theme) {
    gameState.theme = theme;
    gameState.subs = Math.floor(Math.random() * 50) + 10;
    gameState.money = 50;
    gameState.energy = 10;
    gameState.lastEnergyTime = Date.now();
    
    document.getElementById('channel-name').innerText = namesDB[theme];
    document.getElementById('setup-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    
    updateUI();
    renderShop();
    renderReactions();
    logEvent("Добро пожаловать! Твой путь начинается.", "#64b5f6");
}

function updateUI() {
    document.getElementById('subs-count').innerText = Math.floor(gameState.subs);
    document.getElementById('money-count').innerText = Math.floor(gameState.money);
    document.getElementById('energy-count').innerText = gameState.energy;
    document.getElementById('energy-max').innerText = gameState.maxEnergy;
    document.getElementById('channel-lvl').innerText = gameState.lvl;
    
    // Прогресс до след уровня
    let nextLvlSubs = lvlThresholds[gameState.lvl] || 999999;
    let prevLvlSubs = lvlThresholds[gameState.lvl - 1] || 0;
    let progress = Math.max(0, nextLvlSubs - gameState.subs);
    document.getElementById('lvl-progress').innerText = progress > 0 ? Math.floor(progress) : "МАКС";

    // Обновляем доступные реакции в магазине
    renderShop();
    renderReactions();
}

function checkLevelUp() {
    let nextLvlSubs = lvlThresholds[gameState.lvl];
    if (nextLvlSubs && gameState.subs >= nextLvlSubs) {
        gameState.lvl++;
        gameState.maxEnergy += 2; // Увеличиваем макс. энергию
        gameState.energy = gameState.maxEnergy;
        logEvent(`🎉 УРОВЕНЬ ${gameState.lvl}! Макс энергия +2.`, "#ffeb3b");
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    }
}

// Энергия
function updateEnergyRegen() {
    // 1 энергия восстанавливается каждые 2.5 часа (9000 секунд). Для теста сделаем 10 секунд!
    // В реальной игре поменяй 10000 на 9000000
    const regenRate = 10000; // 10 секунд для теста
    const now = Date.now();
    const timePassed = now - gameState.lastEnergyTime;
    
    if (gameState.energy < gameState.maxEnergy) {
        if (timePassed >= regenRate) {
            const gained = Math.floor(timePassed / regenRate);
            gameState.energy = Math.min(gameState.maxEnergy, gameState.energy + gained);
            gameState.lastEnergyTime = now - (timePassed % regenRate);
            updateUI();
        }
    } else {
        gameState.lastEnergyTime = now;
    }
}

function doAction(type) {
    let cost = (type === 'post') ? 1 : (type === 'ad' ? 3 : 0);
    
    if (gameState.energy < cost) {
        logEvent("Не хватает энергии! Жди восстановления.", "#ff5252");
        return;
    }

    let changeSubs = 0, changeMoney = 0, msg = "", color = "#fff";

    if (type === 'post') {
        gameState.energy -= 1;
        changeSubs = Math.floor(Math.random() * 15) + 5;
        changeMoney = Math.floor(Math.random() * 5);
        msg = `Пост опубликован! +${changeSubs} подписчиков.`; color = "#64b5f6";
        gameState.lastPostText = getRandomPost();
    } else if (type === 'ad') {
        if (gameState.subs < 20) { logEvent("Мало подписчиков для рекламы!", "#ff5252"); return; }
        gameState.energy -= 3;
        changeSubs = -(Math.floor(Math.random() * 15) + 5);
        changeMoney = Math.floor(Math.random() * 30) + 20;
        msg = `Реклама продана! +${changeMoney}$, но -${Math.abs(changeSubs)} подписчиков.`; color = "#ffc107";
    }

    gameState.subs += changeSubs;
    gameState.money += changeMoney;
    
    document.getElementById('post-text').innerText = gameState.lastPostText;
    logEvent(msg, color);
    
    checkLevelUp();
    updateUI();
    saveGame();
}

function getRandomPost() {
    const arr = contentDB[gameState.theme];
    return arr[Math.floor(Math.random() * arr.length)];
}

// Реакции
function renderReactions() {
    const container = document.getElementById('reactions-container');
    container.innerHTML = '';
    
    // Показываем только купленные реакции
    gameState.ownedReactions.forEach(emoji => {
        const btn = document.createElement('button');
        btn.className = 'reaction-btn';
        btn.innerText = emoji;
        btn.onclick = () => {
            logEvent(`Ты поставил реакцию ${emoji}`, "#888");
            if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
        };
        container.appendChild(btn);
    });
}

// Магазин
function renderShop() {
    const container = document.getElementById('shop-items');
    container.innerHTML = '';
    
    allReactions.forEach(r => {
        if (r.lvlReq > gameState.lvl) return; // Скрываем, если лвл не дорос
        
        const isOwned = gameState.ownedReactions.includes(r.emoji);
        
        const div = document.createElement('div');
        div.className = 'shop-item';
        div.innerHTML = `
            <div class="shop-item-info">
                <div class="shop-item-name">${r.emoji} Реакция</div>
                <div class="shop-item-price">${isOwned ? 'Куплено' : r.price + '$'}</div>
            </div>
            <button class="buy-btn" onclick="buyReaction('${r.emoji}', ${r.price})" ${isOwned ? 'disabled' : ''}>
                ${isOwned ? '✅' : 'Купить'}
            </button>
        `;
        container.appendChild(div);
    });
}

function buyReaction(emoji, price) {
    if (gameState.money >= price) {
        gameState.money -= price;
        gameState.ownedReactions.push(emoji);
        logEvent(`Куплена реакция ${emoji}!`, "#81c784");
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        updateUI();
        saveGame();
    } else {
        logEvent("Не хватает денег!", "#ff5252");
    }
}

// ЧАТЫ
function switchApp(appName) {
    document.querySelectorAll('.app-screen').forEach(el => el.classList.remove('active'));
    document.getElementById(`app-${appName}`).classList.add('active');
}

function openChat(chatId) {
    currentChat = chatId;
    document.getElementById('dialog-name').innerText = chatData[chatId].name;
    const container = document.getElementById('chat-messages');
    container.innerHTML = '';
    
    chatData[chatId].history.forEach(m => addMessageToUI(m.text, m.type));
    switchApp('dialog');
}

function addMessageToUI(text, type) {
    const container = document.getElementById('chat-messages');
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${type === 'in' ? 'msg-in' : 'msg-out'}`;
    msgDiv.innerText = text;
    container.appendChild(msgDiv);
    container.scrollTop = container.scrollHeight;
}

function sendMessage() {
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text) return;

    addMessageToUI(text, 'out');
    chatData[currentChat].history.push({ text, type: 'out' });
    input.value = '';

    setTimeout(() => {
        const replies = chatData[currentChat].replies;
        const replyText = replies[Math.floor(Math.random() * replies.length)];
        addMessageToUI(replyText, 'in');
        chatData[currentChat].history.push({ text: replyText, type: 'in' });
        document.getElementById(`msg-${currentChat}`).innerText = replyText;
        if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
    }, 1500);
}

function handleEnter(e) {
    if (e.key === 'Enter') sendMessage();
}

// СИСТЕМА СОХРАНЕНИЯ
function saveGame() {
    if (gameState.theme) {
        localStorage.setItem('adminSimSave', JSON.stringify(gameState));
    }
}

function loadGame() {
    const saved = localStorage.getItem('adminSimSave');
    if (saved) {
        try {
            gameState = JSON.parse(saved);
            // Восстанавливаем регенерацию энергии при заходе
            updateEnergyRegen(); 
            
            if (gameState.theme) {
                document.getElementById('channel-name').innerText = namesDB[gameState.theme];
                document.getElementById('setup-screen').classList.remove('active');
                document.getElementById('game-screen').classList.add('active');
                updateUI();
                logEvent("Прогресс загружен!", "#81c784");
            }
        } catch (e) {
            console.error("Ошибка загрузки", e);
        }
    }
}

function logEvent(text, color) {
    const logEl = document.getElementById('event-log');
    logEl.innerText = text;
    logEl.style.color = color;
    logEl.style.opacity = 1;
    clearTimeout(window.logTimeout);
    window.logTimeout = setTimeout(() => { logEl.style.opacity = 0.5; }, 3000);
}
