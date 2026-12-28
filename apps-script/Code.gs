// Бот теста «Насколько вы держите свои границы» — Эльмира Pro
// Таблица = база результатов. Скрипт принимает результаты из мини-приложения,
// проверяет подпись Telegram и подписку на канал, сохраняет строку и пишет человеку от имени бота.

const CHANNEL = '@motivationforhappy';
const SHEET = 'Результаты';
const CALENDAR = 'https://calendar.app.google/8CZfbbYYepurK6oZ7';
const PERSONAL = 'https://t.me/elmira_psyholog';
const HEAD = ['Дата', 'Telegram ID', '@ник', 'Имя', 'Профиль', 'Слабая зона',
  'Сказать нет', 'Вина', 'Удержать', 'Закрываться', 'Где тяжелее', 'Что хочет изменить',
  'Первое сообщение', 'Второе сообщение'];

const PROFILE = {
  soft: '«Удобная»', guilt: '«Держу, но оглядываюсь»', wall: '«Всё сама»', gate: '«Хозяйка границ»'
};
const ZONE = { a: 'сказать «нет» и попросить', b: 'вина за чужие чувства', c: 'удержать, когда давят', d: 'закрываться, чтобы не ранили' };
const SPHERE = { husband: 'с мужем', family: 'с родными', work: 'на работе', kids: 'с детьми', all: 'везде понемногу' };

const ABOUT = {
  soft: 'Вы держите на себе очень многое и часто ставите чужие желания выше своих. Это не слабость. Так обычно живут женщины, которые давно привыкли быть надёжными и удобными для всех.',
  guilt: 'Вы уже умеете сказать, что вам не подходит. Но потом прокручиваете разговор и сомневаетесь. Граница есть, просто пока она держится на силе воли, а не на спокойной уверенности.',
  wall: 'Вы хорошо защищены: не жалуетесь, не просите, держите дистанцию. Так закрываются после того, как однажды пустили близко и стало больно. Такая защита спасает от новых ран, но за ней бывает одиноко.',
  gate: 'У вас гибкие границы: вы умеете отказать без долгих оправданий и при этом оставаться близкой с людьми. Сложные ситуации бывают у всех, но баланс вы держите.'
};
const STEP = {
  a: ['Не отвечайте «да» сразу. Возьмите время подумать и вернитесь с ответом.', '«Мне нужно подумать. Отвечу завтра».'],
  b: ['Когда рядом кто-то расстроен, спросите себя: я правда сделала что-то не так, или у человека просто свой плохой день?', '«Это его плохой день. Не мой».'],
  c: ['Вместо «ты больше не будешь» скажите, что будете делать вы, если это повторится. И делайте так каждый раз.', '«Если ты повышаешь голос, я заканчиваю разговор».'],
  d: ['Выберите одного человека, которому доверяете чуть больше, и расскажите ему одну небольшую честную вещь о себе.', '«Мне сейчас непросто. Можно я просто расскажу?»']
};

// ---------- меню в таблице ----------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Бот теста')
    .addItem('1. Ввести токен бота', 'setToken')
    .addItem('2. Проверить бота и канал', 'checkBot')
    .addItem('3. Включить второе сообщение (раз в день)', 'installTrigger')
    .addToUi();
}

function setToken() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Токен бота', 'Вставьте токен, который прислал @BotFather', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().setProperty('BOT_TOKEN', r.getResponseText().trim());
  ui.alert('Токен сохранён. Теперь нажмите «2. Проверить бота и канал».');
}

function checkBot() {
  const ui = SpreadsheetApp.getUi();
  const me = tg('getMe', {});
  if (!me.ok) { ui.alert('Токен не подходит. Введите его заново через пункт 1.'); return; }
  const ch = tg('getChat', { chat_id: CHANNEL });
  sheet_();
  ui.alert('Бот: @' + me.result.username + '\n' +
    (ch.ok ? 'Канал ' + CHANNEL + ' бот видит. Всё готово.' :
      'Канал ' + CHANNEL + ' бот НЕ видит. Добавьте бота в канал администратором.'));
}

function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'followUp') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('followUp').timeBased().everyDays(1).atHour(11).create();
  SpreadsheetApp.getUi().alert('Готово: каждый день около 11:00 бот отправит второе сообщение тем, кто прошёл тест накануне.');
}

// ---------- Telegram ----------
function token_() { return PropertiesService.getScriptProperties().getProperty('BOT_TOKEN') || ''; }

function tg(method, payload) {
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token_() + '/' + method, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  try { return JSON.parse(res.getContentText()); } catch (e) { return { ok: false }; }
}

function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }

// Проверка, что данные пришли из Telegram именно для этого бота
function verify_(initData) {
  if (!initData || !token_()) return null;
  const params = {};
  initData.split('&').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) params[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1).replace(/\+/g, '%20'));
  });
  const hash = params.hash; delete params.hash;
  if (!hash) return null;
  const check = Object.keys(params).sort().map(k => k + '=' + params[k]).join('\n');
  const secret = Utilities.computeHmacSha256Signature(
    Utilities.newBlob(token_()).getBytes(), Utilities.newBlob('WebAppData').getBytes());
  const sign = hex_(Utilities.computeHmacSha256Signature(Utilities.newBlob(check).getBytes(), secret));
  if (sign !== hash) return null;
  if (Date.now() / 1000 - Number(params.auth_date || 0) > 86400) return null;
  try { return JSON.parse(params.user); } catch (e) { return null; }
}

function subscribed_(userId) {
  const m = tg('getChatMember', { chat_id: CHANNEL, user_id: userId });
  if (!m.ok) return false;
  const s = m.result.status;
  return s === 'creator' || s === 'administrator' || s === 'member' || (s === 'restricted' && m.result.is_member);
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#EFE4DA');
  }
  return sh;
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- приём результата из мини-приложения ----------
function doPost(e) {
  let data;
  try { data = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }
  const user = verify_(data.initData);
  if (!user) return json_({ ok: false, error: 'auth' });
  if (!subscribed_(user.id)) return json_({ ok: true, subscribed: false });
  if (data.check) return json_({ ok: true, subscribed: true });

  const k = PROFILE[data.k] ? data.k : 'gate';
  const weak = ZONE[data.weak] ? data.weak : 'a';
  const sum = data.sum || {};
  const sphere = SPHERE[data.sphere] ? data.sphere : '';
  const wish = String(data.wish || '').slice(0, 500);

  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  const sh = sheet_();
  sh.appendRow([new Date(), String(user.id), user.username ? '@' + user.username : '',
    [user.first_name, user.last_name].filter(Boolean).join(' '), PROFILE[k], ZONE[weak],
    Number(sum.a) || 0, Number(sum.b) || 0, Number(sum.c) || 0, Number(sum.d) || 0,
    sphere ? SPHERE[sphere] : '', wish, '', '']);
  const row = sh.getLastRow();
  lock.releaseLock();

  const text = first_(user.first_name, k, weak, sphere);
  const r = tg('sendMessage', {
    chat_id: user.id, text: text,
    reply_markup: { inline_keyboard: [[{ text: 'Записаться на бесплатную диагностику', url: CALENDAR }]] }
  });
  sh.getRange(row, 13).setValue(r.ok ? 'отправлено' : 'не дошло');
  return json_({ ok: true, subscribed: true, sent: !!r.ok });
}

function first_(name, k, weak, sphere) {
  const hi = name ? name + ', спасибо' : 'Спасибо';
  return hi + ', что прошли тест 🌿\n\n' +
    'Ваш результат: ' + PROFILE[k] + '\n\n' + ABOUT[k] + '\n\n' +
    'Труднее всего вам сейчас: ' + ZONE[weak] + (sphere && sphere !== 'all' ? ', и особенно это чувствуется ' + SPHERE[sphere] : '') + '.\n\n' +
    'С чего начать: ' + STEP[weak][0] + '\nМожно сказать так: ' + STEP[weak][1] + '\n\n' +
    'Если хотите разобрать именно вашу ситуацию, у меня есть бесплатная диагностика, 40 минут онлайн. Выберите удобное время по кнопке ниже.\n\n' +
    'Эльмира, психолог';
}

// ---------- второе сообщение на следующий день ----------
function followUp() {
  const sh = sheet_();
  const rows = sh.getDataRange().getValues();
  const now = Date.now();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r[13] || r[12] !== 'отправлено') continue;
    if (now - new Date(r[0]).getTime() < 20 * 3600 * 1000) continue;
    const res = tg('sendMessage', {
      chat_id: r[1],
      text: 'Здравствуйте! Это Эльмира 🌿\n\nВчера вы проходили тест про границы. Получилось попробовать первый шаг?\n\n' +
        'Если хочется не разбираться в одиночку, приходите на бесплатную диагностику: за 40 минут посмотрим, где ваши границы проседают и с чего начать именно вам.\n\n' +
        'А ещё в моём канале каждую неделю выходят серии «Границ» и спокойные фразы, которые помогают сказать «нет» без ссоры.',
      reply_markup: { inline_keyboard: [
        [{ text: 'Выбрать время диагностики', url: CALENDAR }],
        [{ text: 'Написать Эльмире лично', url: PERSONAL }]
      ] }
    });
    sh.getRange(i + 1, 14).setValue(res.ok ? 'отправлено' : 'не дошло');
  }
}

// ---------- переписка: автоответ, пересылка Эльмире, её ответы ----------
const ADMIN_ID = 1109313767; // Эльмира
const MINI_APP = 'https://elkaxay-debug.github.io/granicy-test/';

function installPolling() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'poll') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('poll').timeBased().everyMinutes(1).create();
}

function msgSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Сообщения');
  if (!sh) {
    sh = ss.insertSheet('Сообщения');
    sh.appendRow(['Дата', 'Telegram ID', '@ник', 'Имя', 'Кто пишет', 'Текст']);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, 6).setFontWeight('bold').setBackground('#EFE4DA');
  }
  return sh;
}

function poll() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const offset = Number(props.getProperty('OFFSET') || 0);
    const res = tg('getUpdates', { offset: offset, timeout: 0, allowed_updates: ['message'] });
    if (!res.ok) return;
    let next = offset;
    res.result.forEach(u => {
      next = Math.max(next, u.update_id + 1);
      try { handle_(u.message, props); } catch (e) { console.error(e); }
    });
    if (next !== offset) props.setProperty('OFFSET', String(next));
  } finally { lock.releaseLock(); }
}

function handle_(m, props) {
  if (!m || !m.chat || m.chat.type !== 'private') return;
  const from = m.from || {};
  const text = m.text || m.caption || (m.sticker ? '[стикер]' : m.voice ? '[голосовое]' : m.photo ? '[фото]' : '[сообщение]');
  const nick = from.username ? '@' + from.username : '';
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ');

  // Эльмира отвечает на пересланное сообщение — отправляем человеку
  if (from.id === ADMIN_ID && m.reply_to_message) {
    const to = props.getProperty('MAP_' + m.reply_to_message.message_id);
    if (to) {
      const r = tg('sendMessage', { chat_id: Number(to), text: text });
      msgSheet_().appendRow([new Date(), to, '', '', 'Эльмира', text]);
      tg('sendMessage', { chat_id: ADMIN_ID, text: r.ok ? '✓ Отправлено' : 'Не дошло: человек мог заблокировать бота.', reply_to_message_id: m.message_id });
    } else {
      tg('sendMessage', { chat_id: ADMIN_ID, text: 'Не нашла, кому это отправить. Ответьте свайпом на сообщение с 💬.' });
    }
    return;
  }

  if (/^\/start/.test(text)) {
    tg('sendMessage', { chat_id: m.chat.id,
      text: 'Здравствуйте! Я Эльмира, психолог 🌿\n\nЗдесь короткий тест на 3 минуты: насколько вы держите свои границы. В конце вы получите свой результат и первый шаг, который можно сделать уже сегодня.',
      reply_markup: { inline_keyboard: [[{ text: 'Пройти тест', web_app: { url: MINI_APP } }]] } });
    return;
  }
  if (from.id === ADMIN_ID) return;

  msgSheet_().appendRow([new Date(), String(from.id), nick, name, 'Подписчица', text]);
  tg('sendMessage', { chat_id: m.chat.id, text: 'Спасибо за сообщение! Я передала его Эльмире, она ответит вам здесь же 🤍' });
  const f = tg('sendMessage', { chat_id: ADMIN_ID,
    text: '💬 ' + (name || 'Без имени') + (nick ? ' (' + nick + ')' : '') + ':\n' + text + '\n\nЧтобы ответить, смахните это сообщение влево и напишите ответ.' });
  if (f.ok) props.setProperty('MAP_' + f.result.message_id, String(from.id));
}
