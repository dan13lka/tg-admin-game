const SAVE_KEY = 'adminSimSave';
const REGEN_MS = 10000; // ТЕСТ: 10 сек. Для настоящей игры поставь 9000000 (2.5 часа)

// Защита: если Telegram-скрипт не загрузился, игра всё равно работает в браузере
const tg = window.Telegram?.WebApp;
try { tg?.ready(); tg?.expand(); } catch (e) {}

function haptic(kind) {
    try {
        if (!tg?.HapticFeedback) return;
        if (kind === 'success' || kind === 'error') tg.HapticFeedback.notificationOccurred(kind);
        else tg.HapticFeedback.impactOccurred(kind || 'light');
    } catch (e) {}
}

const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const $ = id => document.getElementById(id);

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

let gameState = null;
let currentChat = '';
let lastReactionAt = 0;

function freshState(theme) {
    return {
        theme,
        subs: rnd(10, 60),
        money: 50,
        energy: 10,
        maxEnergy: 10,
        lvl: 1,
        ownedReactions: ['👍', '❤️'],
        lastEnergyTime: Date.now(),
        lastPostText: 'Тут будет пост...'
    };
}

// ---------- Старт и экраны ----------

function startGame(theme) {
    gameState = freshState(theme);
    showGame();
    updateUI();
    logEvent('Добро пожаловать! Твой путь начинается.', '#64b5f6');
    saveGame();
}

function showGame() {
    $('channel-name').innerText = namesDB[gameState.theme];
    $('post-text').innerText = gameState.lastPostText;
    $('setup-screen').classList.remove('active');
    $('game-screen').classList.add('active');
    switchApp('channel');
}

function switchApp(appName) {
    document.querySelectorAll('.app-screen').forEach(el => el.classList.remove('active'));
    $(`app-${appName}`).classList.add('active');
}

function updateUI() {
    const subs = Math.floor(gameState.subs);
    $('subs-count').innerText = subs;
    $('money-count').innerText = Math.floor(gameState.money);
    $('energy-count').innerText = gameState.energy;
    $('energy-max').innerText = gameState.maxEnergy;
    $('channel-lvl').innerText = gameState.lvl;

    const next = lvlThresholds[gameState.lvl];
    $('lvl-progress').innerText = next ? Math.max(0, next - subs) : 'МАКС';

    renderShop();
    renderReactions();
}

// ---------- Уровни и энергия ----------

function checkLevelUp() {
    // while, чтобы не терять уровни при большом скачке подписчиков
    while (lvlThresholds[gameState.lvl] && gameState.subs >= lvlThresholds[gameState.lvl]) {
        gameState.lvl++;
        gameState.maxEnergy += 2;
        gameState.energy = gameState.maxEnergy;
        logEvent(`🎉 УРОВЕНЬ ${gameState.lvl}! Макс энергия +2`, '#ffeb3b');
        haptic('success');
    }
}

function updateEnergyRegen() {
    if (!gameState?.theme) return;
    const now = Date.now();

    if (gameState.energy >= gameState.maxEnergy) {
        gameState.lastEnergyTime = now;
        return;
    }

    const passed = now - gameState.lastEnergyTime;
    if (passed >= REGEN_MS) {
        const gained = Math.floor(passed / REGEN_MS);
        gameState.energy = Math.min(gameState.maxEnergy, gameState.energy + gained);
        gameState.lastEnergyTime = gameState.energy >= gameState.maxEnergy
            ? now
            : gameState.lastEnergyTime + gained * REGEN_MS;
        updateUI();
    }
}

function spend(cost) {
    if (gameState.energy < cost) {
        logEvent('Не хватает энергии! Подожди восстановления.', '#ff5252');
        haptic('error');
        return false;
    }
    gameState.energy -= cost;
    return true;
}

// ---------- Действия канала ----------

function doAction(type) {
    if (!gameState?.theme) return;

    if (type === 'post') {
        if (!spend(1)) return;
        const gain = rnd(5, 15) + gameState.lvl * 2;
        const earned = rnd(0, 5);
        gameState.subs += gain;
        gameState.money += earned;
        gameState.lastPostText = pick(contentDB[gameState.theme]);
        $('post-text').innerText = gameState.lastPostText;
        logEvent(`Пост опубликован! +${gain} подписчиков${earned ? `, +${earned}$` : ''}.`, '#64b5f6');
        haptic('light');
    } else if (type === 'ad') {
        if (gameState.subs < 20) {
            logEvent('Мало подписчиков для рекламы (нужно 20+).', '#ff5252');
            haptic('error');
            return;
        }
        if (!spend(3)) return;
        const lost = rnd(5, 15);
        const earned = rnd(20, 50);
        gameState.subs = Math.max(0, gameState.subs - lost);
        gameState.money += earned;
        logEvent(`Реклама продана! +${earned}$, но −${lost} подписчиков.`, '#ffc107');
        haptic('medium');
    }

    checkLevelUp();
    updateUI();
    saveGame();
}

// ---------- Реакции ----------

function renderReactions() {
    const box = $('reactions-container');
    box.innerHTML = '';
    gameState.ownedReactions.forEach(emoji => {
        const b = document.createElement('button');
        b.className = 'reaction-btn';
        b.textContent = emoji;
        b.onclick = () => {
            // Реакции дают +1 подписчика, но не чаще раза в 0.8 сек (защита от спама)
            const now = Date.now();
            if (now - lastReactionAt < 800) return;
            lastReactionAt = now;
            gameState.subs += 1;
            checkLevelUp();
            updateUI();
            saveGame();
            haptic('light');
        };
        box.appendChild(b);
    });
}

// ---------- Магазин ----------

function renderShop() {
    const box = $('shop-items');
    box.innerHTML = '';
    allReactions
        .filter(r => r.lvlReq <= gameState.lvl)
        .forEach(r => {
            const owned = gameState.ownedReactions.includes(r.emoji);
            const row = document.createElement('div');
            row.className = 'shop-item';
            row.innerHTML = `
                <div class="shop-item-info">
                    <div class="shop-item-name">${r.emoji} Реакция</div>
                    <div class="shop-item-price">${owned ? 'Куплено' : r.price + '$'}</div>
                </div>`;
            const btn = document.createElement('button');
            btn.className = 'buy-btn';
            btn.disabled = owned;
            btn.textContent = owned ? '✅' : 'Купить';
            btn.onclick = () => buyReaction(r.emoji, r.price);
            row.appendChild(btn);
            box.appendChild(row);
        });
}

function buyReaction(emoji, price) {
    if (gameState.ownedReactions.includes(emoji)) return;
    if (gameState.money < price) {
        logEvent('Не хватает денег!', '#ff5252');
        haptic('error');
        return;
    }
    gameState.money -= price;
    gameState.ownedReactions.push(emoji);
    logEvent(`Куплена реакция ${emoji}!`, '#81c784');
    haptic('success');
    updateUI();
    saveGame();
}

// ---------- Чаты ----------

function openChat(chatId) {
    currentChat = chatId;
    $('dialog-name').innerText = chatData[chatId].name;
    $('chat-messages').innerHTML = '';
    chatData[chatId].history.forEach(m => addMessageToUI(m.text, m.type));
    switchApp('dialog');
}

function addMessageToUI(text, type) {
    const box = $('chat-messages');
    const div = document.createElement('div');
    div.className = `message ${type === 'in' ? 'msg-in' : 'msg-out'}`;
    div.innerText = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
}

function sendMessage() {
    const input = $('chat-input');
    const text = input.value.trim();
    if (!text || !currentChat) return;

    const chatId = currentChat; // Фиксируем чат: ответ придёт именно сюда
    chatData[chatId].history.push({ text, type: 'out' });
    addMessageToUI(text, 'out');
    input.value = '';

    setTimeout(() => {
        const reply = pick(chatData[chatId].replies);
        chatData[chatId].history.push({ text: reply, type: 'in' });
        const preview = $(`msg-${chatId}`);
        if (preview) preview.innerText = reply;
        if (currentChat === chatId) addMessageToUI(reply, 'in');
        haptic('light');
    }, 1500);
}

function handleEnter(e) {
    if (e.key === 'Enter') sendMessage();
}

// ---------- Сохранение ----------

function saveGame() {
    if (!gameState?.theme) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(gameState)); } catch (e) {}
}

function loadGame() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
    if (!saved?.theme) return;

    // Объединяем с дефолтами, чтобы старые сохранения не ломались
    gameState = { ...freshState(saved.theme), ...saved };
    showGame();
    updateEnergyRegen();
    updateUI();
    logEvent('С возвращением! Прогресс загружен.', '#81c784');
}

function askConfirm(text, cb) {
    try {
        if (tg?.showConfirm) {
            tg.showConfirm(text, ok => { if (ok) cb(); });
            return;
        }
    } catch (e) {}
    if (window.confirm(text)) cb();
}

function resetGame() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    location.reload();
}

function addResetButton() {
    const hdr = document.querySelector('#app-channel .tg-header');
    if (!hdr || $('reset-btn')) return;
    const b = document.createElement('button');
    b.id = 'reset-btn';
    b.className = 'icon-btn';
    b.title = 'Начать заново';
    b.textContent = '♻️';
    b.onclick = () => askConfirm('Начать игру заново? Прогресс сотрётся.', resetGame);
    hdr.insertBefore(b, hdr.lastElementChild); // перед кнопкой чатов
}

// ---------- Лог событий ----------

function logEvent(text, color) {
    const el = $('event-log');
    el.innerText = text;
    el.style.color = color;
    el.style.opacity = 1;
    clearTimeout(window.logTimeout);
    window.logTimeout = setTimeout(() => { el.style.opacity = 0.5; }, 3000);
}

// ---------- Запуск ----------

document.addEventListener('DOMContentLoaded', () => {
    loadGame();
    addResetButton();
    setInterval(updateEnergyRegen, 1000);
    setInterval(saveGame, 5000);
});
