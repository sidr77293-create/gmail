#!/usr/bin/env node

/**
 * WhatsApp Number Checker Bot - Single File Production Setup
 * 
 * Features:
 * - Multi-session WhatsApp Management
 * - Telegram Bot Interface (Admin & User roles)
 * - User Limits & Subscription System
 * - High-performance Number Checking
 * - Auto-recovery & Stability handling
 */

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const TelegramBot = require('node-telegram-bot-api');
const { Client, LocalAuth } = require('whatsapp-web.js');
const QRCode = require('qrcode');

// ==========================================
// 1. CONFIGURATION & ENVIRONMENT
// ==========================================

function loadEnv() {
    try {
        const envPath = path.resolve(process.cwd(), '.env');
        if (!fs.existsSync(envPath)) return;
        const content = fs.readFileSync(envPath, 'utf8');
        content.split('\n').forEach(line => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) return;
            const [key, ...values] = trimmed.split('=');
            if (key && values.length > 0) {
                const val = values.join('=').trim().replace(/^["']|["']$/g, '');
                if (!process.env[key]) process.env[key] = val;
            }
        });
    } catch (e) { /* ignore */ }
}

loadEnv();

const CONFIG = {
    BOT_TOKEN: process.env.BOT_TOKEN || '7778949929:AAGm1evDOERiI8nb211z45vAgKIMHaTOr70',
    ADMIN_ID: 5718596664,
    REQUIRED_CHANNELS: ['@DailyEarningTips25', '@BotSeller25'],
    // WhatsApp Web Puppeteer Config
    CHROME_ARGS: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--no-zygote',
        '--single-process',
        '--disable-gpu',
        '--disable-extensions'
    ]
};

// ==========================================
// 2. UTILITY FUNCTIONS
// ==========================================

const Logger = {
    info: (msg) => console.log(`\x1b[32m[INFO] ${new Date().toISOString()} ${msg}\x1b[0m`),
    warn: (msg) => console.log(`\x1b[33m[WARN] ${new Date().toISOString()} ${msg}\x1b[0m`),
    error: (msg) => console.log(`\x1b[31m[ERROR] ${new Date().toISOString()} ${msg}\x1b[0m`)
};

const Utils = {
    delay: (ms) => new Promise(resolve => setTimeout(resolve, ms)),

    formatDate: (date) => {
        if (!date) return null;
        return new Date(date).toISOString().split('T')[0];
    },

    getCountryFlag: (phone) => {
        const prefixes = {
            '1': '🇺🇸', '7': '🇷🇺', '20': '🇪🇬', '27': '🇿🇦', '30': '🇬🇷', '31': '🇳🇱',
            '32': '🇧🇪', '33': '🇫🇷', '34': '🇪🇸', '39': '🇮🇹', '40': '🇷🇴', '41': '🇨🇭',
            '43': '🇦🇹', '44': '🇬🇧', '45': '🇩🇰', '46': '🇸🇪', '47': '🇳🇴', '48': '🇵🇱',
            '49': '🇩🇪', '51': '🇵🇪', '52': '🇲🇽', '53': '🇨🇺', '54': '🇦🇷', '55': '🇧🇷',
            '56': '🇨🇱', '57': '🇨🇴', '58': '🇻🇪', '60': '🇲🇾', '61': '🇦🇺', '62': '🇮🇩',
            '63': '🇵🇭', '64': '🇳🇿', '65': '🇸🇬', '66': '🇹🇭', '81': '🇯🇵', '82': '🇰🇷',
            '84': '🇻🇳', '86': '🇨🇳', '90': '🇹🇷', '91': '🇮🇳', '92': '🇵🇰', '93': '🇦🇫',
            '94': '🇱🇰', '95': '🇲🇲', '98': '🇮🇷', '212': '🇲🇦', '213': '🇩🇿', '216': '🇹🇳',
            '218': '🇱🇾', '220': '🇬🇲', '221': '🇸🇳', '234': '🇳🇬', '249': '🇸🇩', '254': '🇰🇪',
            '255': '🇹🇿', '256': '🇺🇬', '260': '🇿🇲', '263': '🇿🇼', '880': '🇧🇩', '886': '🇹🇼',
            '960': '🇲🇻', '961': '🇱🇧', '962': '🇯🇴', '963': '🇸🇾', '964': '🇮🇶', '965': '🇰🇼',
            '966': '🇸🇦', '967': '🇾🇪', '968': '🇴🇲', '970': '🇵🇸', '971': '🇦🇪', '972': '🇮🇱',
            '973': '🇧🇭', '974': '🇶🇦', '975': '🇧🇹', '976': '🇲🇳', '977': '🇳評', '992': '🇹🇯',
            '993': '🇹🇲', '994': '🇦🇿', '995': '🇬🇪', '996': '🇰🇬', '998': '🇺🇿'
        };
        const cleaned = phone.replace(/[^\d]/g, '');
        for (const [prefix, flag] of Object.entries(prefixes).sort((a, b) => b[0].length - a[0].length)) {
            if (cleaned.startsWith(prefix)) return flag;
        }
        return '🌐';
    },

    extractNumbers: (text) => {
        const nums = [];
        const seen = new Set();
        const matches = text.match(/\+?[\d\s\-\(\)]{8,20}/g) || [];

        for (const m of matches) {
            let n = m.replace(/[^\d+]/g, '').trim();
            if (n.length < 8) continue; // Too short to be a valid phone
            if (!n.startsWith('+')) n = '+' + n;
            if (!seen.has(n)) {
                nums.push(n);
                seen.add(n);
            }
        }
        return nums;
    }
};

// ==========================================
// 3. DATABASE SETUP
// ==========================================

const DB_PATH = path.join(process.cwd(), 'whatsapp_sessions.db');
const db = new Database(DB_PATH);

// Enable WAL for better concurrency/performance
db.pragma('journal_mode = WAL');

function initDatabase() {
    Logger.info('Initializing database schemas...');
    db.exec(`
        CREATE TABLE IF NOT EXISTS whatsapp_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            phone_number TEXT,
            is_active INTEGER DEFAULT 1,
            is_ready INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_used TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS session_counter (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            total_checks INTEGER DEFAULT 0
        );

        INSERT OR IGNORE INTO session_counter (id) VALUES (1);

        CREATE TABLE IF NOT EXISTS user_limits (
            user_id INTEGER PRIMARY KEY,
            daily_limit INTEGER DEFAULT 0,
            used_today INTEGER DEFAULT 0,
            last_reset_date TEXT,
            total_checks INTEGER DEFAULT 0,
            subscription_start_date TEXT,
            subscription_expiry_date TEXT,
            last_check_time TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    `);
}

// ==========================================
// 4. USER LIMITS MODULE
// ==========================================

class UserLimits {
    constructor() {
        this.DEFAULT_LIMIT_DAYS = 30;
    }

    setLimit(userId, limit, days = null) {
        const start = Utils.formatDate(new Date());
        const duration = days || this.DEFAULT_LIMIT_DAYS;
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + duration);
        const expiry = Utils.formatDate(expiryDate);

        const exists = db.prepare('SELECT user_id FROM user_limits WHERE user_id = ?').get(userId);

        try {
            if (exists) {
                db.prepare(`
                    UPDATE user_limits 
                    SET daily_limit = ?, subscription_start_date = ?, subscription_expiry_date = ?, used_today = 0 
                    WHERE user_id = ?
                `).run(limit, start, expiry, userId);
            } else {
                db.prepare(`
                    INSERT INTO user_limits 
                    (user_id, daily_limit, used_today, last_reset_date, subscription_start_date, subscription_expiry_date) 
                    VALUES (?, ?, 0, ?, ?, ?)
                `).run(userId, limit, start, start, expiry);
            }
            Logger.info(`Set limit for ${userId}: ${limit} (Expires: ${expiry})`);
            return true;
        } catch (error) {
            Logger.error(`Error setting limit for ${userId}: ${error.message}`);
            return false;
        }
    }

    getInfo(userId) {
        this._resetDaily(userId);
        const row = db.prepare('SELECT * FROM user_limits WHERE user_id = ?').get(userId);

        if (row) {
            let days = 0;
            if (row.subscription_expiry_date) {
                const expiry = new Date(row.subscription_expiry_date);
                expiry.setHours(23, 59, 59, 999);
                const now = new Date();
                days = Math.max(0, Math.ceil((expiry - now) / (1000 * 60 * 60 * 24)));
            }
            return {
                limit: row.daily_limit,
                used: row.used_today,
                remaining: Math.max(0, row.daily_limit - row.used_today),
                total: row.total_checks,
                days,
                isRegistered: true
            };
        }
        return { isRegistered: false, days: 0 };
    }

    canCheck(userId, count = 1, isAdmin = false) {
        if (isAdmin) return { ok: true };

        this._resetDaily(userId);
        const row = db.prepare('SELECT daily_limit, used_today, subscription_expiry_date FROM user_limits WHERE user_id = ?').get(userId);

        if (!row) return { ok: false, msg: '❌ You are not registered. Please contact admin.' };

        if (row.subscription_expiry_date) {
            const expiry = new Date(row.subscription_expiry_date);
            expiry.setHours(23, 59, 59, 999);
            if (new Date() > expiry) return { ok: false, msg: '❌ Subscription expired!' };
        }

        if (row.used_today + count > row.daily_limit) {
            return { ok: false, msg: `❌ Daily limit exceeded! Used ${row.used_today}/${row.daily_limit}.` };
        }

        return { ok: true };
    }

    addUsage(userId, count) {
        this._resetDaily(userId);
        const time = new Date().toISOString();
        try {
            db.prepare(`
                UPDATE user_limits 
                SET used_today = used_today + ?, total_checks = total_checks + ?, last_check_time = ? 
                WHERE user_id = ?
            `).run(count, count, time, userId);
            return true;
        } catch (error) {
            Logger.error(`Error adding usage: ${error.message}`);
            return false;
        }
    }

    _resetDaily(userId) {
        const row = db.prepare('SELECT last_reset_date FROM user_limits WHERE user_id = ?').get(userId);
        if (row) {
            const today = Utils.formatDate(new Date());
            if (row.last_reset_date !== today) {
                db.prepare('UPDATE user_limits SET used_today = 0, last_reset_date = ? WHERE user_id = ?').run(today, userId);
            }
        }
    }

    getAllUsers() {
        return db.prepare('SELECT * FROM user_limits ORDER BY created_at DESC').all();
    }
}

const limits = new UserLimits();

// ==========================================
// 5. WHATSAPP MANAGER
// ==========================================

class WhatsAppManager {
    constructor() {
        this.clients = new Map();
        this.isInitializing = new Set();
        this.sessionHealth = new Map();
        this.lastUsed = new Map();
        this.activeRequests = new Map();

        this.MAX_RETRIES = 3;
        this.RETRY_DELAY = 1000;
        this.CHECK_TIMEOUT = 12000; // slightly reduced for responsiveness
        this.MAX_CONCURRENT_PER_CLIENT = 1;
    }

    getChromePath() {
        if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
        // Common paths for Linux servers (VPS)
        const paths = [
            '/usr/bin/google-chrome',
            '/usr/bin/chromium-browser',
            '/usr/bin/chromium'
        ];
        for (const p of paths) {
            if (fs.existsSync(p)) return p;
        }
        return undefined;
    }

    async createSession(name, onQR, onReady, onError) {
        if (this.isInitializing.has(name)) {
            if (onError) onError('Session creation already in progress');
            return;
        }

        this.isInitializing.add(name);
        Logger.info(`Creating Session: ${name}`);

        try {
            const client = new Client({
                authStrategy: new LocalAuth({ clientId: name, dataPath: '.wwebjs_auth' }),
                puppeteer: {
                    headless: true,
                    executablePath: this.getChromePath(),
                    args: CONFIG.CHROME_ARGS
                }
            });

            client.on('qr', async (qr) => {
                Logger.info(`QR Received for ${name}`);
                if (onQR) {
                    try {
                        const buffer = await QRCode.toBuffer(qr, { type: 'png', width: 300, margin: 2 });
                        onQR(buffer);
                    } catch (e) { Logger.error(`QR Gen Error: ${e.message}`); }
                }
            });

            client.on('ready', () => {
                Logger.info(`Session Ready: ${name}`);
                const phone = client.info?.wid?.user || 'Unknown';

                db.prepare(`
                    INSERT OR REPLACE INTO whatsapp_sessions (name, phone_number, is_active, is_ready, last_used) 
                    VALUES (?, ?, 1, 1, ?)
                `).run(name, phone, Date.now());

                this.clients.set(name, client);
                this.sessionHealth.set(name, { success: 0, fail: 0, lastCheck: Date.now() });
                this.activeRequests.set(name, 0);
                this.isInitializing.delete(name);

                if (onReady) onReady(phone);
            });

            client.on('auth_failure', (msg) => {
                Logger.error(`Auth Failure ${name}: ${msg}`);
                this.isInitializing.delete(name);
                if (onError) onError(`Auth Failed: ${msg}`);
            });

            client.on('disconnected', (reason) => {
                Logger.warn(`Session Disconnected ${name}: ${reason}`);
                db.prepare('UPDATE whatsapp_sessions SET is_ready = 0 WHERE name = ?').run(name);

                this.clients.delete(name);
                this.sessionHealth.delete(name);
                this.activeRequests.delete(name);

                setTimeout(() => {
                    const sessPath = path.join('.wwebjs_auth', `session-${name}`);
                    if (fs.existsSync(sessPath)) {
                        Logger.info(`Attempting auto-reconnect for ${name}`);
                        this.createSession(name, null, null, null);
                    }
                }, 5000);
            });

            await client.initialize();

        } catch (error) {
            Logger.error(`Client Init Error ${name}: ${error.message}`);
            this.isInitializing.delete(name);
            if (onError) onError(error.message);
        }
    }

    async loadSessions() {
        const sessions = db.prepare('SELECT name FROM whatsapp_sessions WHERE is_active = 1').all();
        Logger.info(`Loading ${sessions.length} saved sessions...`);

        for (const s of sessions) {
            const sessionPath = path.join('.wwebjs_auth', `session-${s.name}`);
            if (fs.existsSync(sessionPath)) {
                this.createSession(s.name, null,
                    (p) => Logger.info(`Restored ${s.name} (${p})`),
                    (e) => Logger.error(`Restore failed ${s.name}: ${e}`)
                );
                await Utils.delay(1000);
            } else {
                Logger.warn(`Missing files for ${s.name}, marking inactive.`);
                db.prepare('UPDATE whatsapp_sessions SET is_active = 0 WHERE name = ?').run(s.name);
            }
        }
    }

    getClient() {
        const candidates = [];
        for (const [name, client] of this.clients.entries()) {
            if (client.info) {
                const health = this.sessionHealth.get(name) || { success: 0, fail: 0 };
                const active = this.activeRequests.get(name) || 0;
                if (active >= this.MAX_CONCURRENT_PER_CLIENT) continue;

                candidates.push({ name, client, health, active, lastUsed: this.lastUsed.get(name) || 0 });
            }
        }

        if (candidates.length === 0) return null;

        candidates.sort((a, b) => {
            if (a.active !== b.active) return a.active - b.active;
            const aTotal = a.health.success + a.health.fail;
            const bTotal = b.health.success + b.health.fail;
            const aRate = aTotal > 0 ? (a.health.success / aTotal) : 1;
            const bRate = bTotal > 0 ? (b.health.success / bTotal) : 1;
            if (Math.abs(aRate - bRate) > 0.1) return bRate - aRate;
            return a.lastUsed - b.lastUsed;
        });

        const selected = candidates[0];
        this.lastUsed.set(selected.name, Date.now());
        try { db.prepare('UPDATE session_counter SET total_checks = total_checks + 1 WHERE id = 1').run(); } catch (e) { }
        return { client: selected.client, name: selected.name };
    }

    async checkNumber(phone, retries = 0) {
        let session = this.getClient();
        if (!session) {
            await Utils.delay(500);
            session = this.getClient();
            if (!session) return { status: 'error', message: 'System Busy' };
        }

        const { client, name } = session;
        const active = this.activeRequests.get(name) || 0;
        this.activeRequests.set(name, active + 1);

        try {
            const clean = phone.replace(/[^\d]/g, '');
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Timeout')), this.CHECK_TIMEOUT)
            );

            const result = await Promise.race([
                client.getNumberId(clean),
                timeoutPromise
            ]);

            const health = this.sessionHealth.get(name);
            health.success++;
            health.lastCheck = Date.now();
            this.activeRequests.set(name, this.activeRequests.get(name) - 1);

            return result
                ? { status: 'exists', jid: result._serialized }
                : { status: 'not_exists' };

        } catch (error) {
            this.activeRequests.set(name, this.activeRequests.get(name) - 1);
            const health = this.sessionHealth.get(name);
            health.fail++;
            Logger.error(`Check Error (${phone}) on ${name}: ${error.message}`);
            if (retries < this.MAX_RETRIES) {
                await Utils.delay(this.RETRY_DELAY);
                return this.checkNumber(phone, retries + 1);
            }
            return { status: 'error', message: error.message };
        }
    }

    async checkBatch(numbers, progressCallback) {
        const results = [];
        const sessionCount = Math.max(1, this.clients.size);
        const BATCH_SIZE = sessionCount * this.MAX_CONCURRENT_PER_CLIENT;

        for (let i = 0; i < numbers.length; i += BATCH_SIZE) {
            const chunk = numbers.slice(i, i + BATCH_SIZE);
            const promises = chunk.map(async (num) => {
                const res = await this.checkNumber(num);
                return { number: num, ...res };
            });

            const chunkResults = await Promise.all(promises);
            results.push(...chunkResults);

            if (progressCallback) {
                progressCallback(results.length, numbers.length);
            }
            if (i + BATCH_SIZE < numbers.length) await Utils.delay(300);
        }
        return results;
    }

    getActiveSessions() {
        return Array.from(this.clients.entries()).map(([name, client]) => {
            const h = this.sessionHealth.get(name);
            const total = h.success + h.fail;
            const rate = total > 0 ? Math.round((h.success / total) * 100) : 100;
            return {
                name,
                phone: client.info?.wid?.user || 'Unknown',
                ready: !!client.info,
                rate,
                active: this.activeRequests.get(name) || 0
            };
        });
    }

    async removeSession(name) {
        const client = this.clients.get(name);
        if (client) {
            try { await client.destroy(); } catch (e) { }
            this.clients.delete(name);
        }
        this.sessionHealth.delete(name);
        this.activeRequests.delete(name);
        db.prepare('DELETE FROM whatsapp_sessions WHERE name = ?').run(name);
        try {
            const p = path.join('.wwebjs_auth', `session-${name}`);
            if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
        } catch (e) { Logger.error(`Cleanup failed for ${name}: ${e.message}`); }
    }
}

const wa = new WhatsAppManager();

// ==========================================
// 6. TELEGRAM BOT
// ==========================================

class Bot {
    constructor() {
        if (!CONFIG.BOT_TOKEN) {
            Logger.error('BOT_TOKEN is missing');
            return;
        }
        this.bot = new TelegramBot(CONFIG.BOT_TOKEN, {
            polling: { interval: 800, autoStart: true, params: { timeout: 10 } }
        });
        this.states = new Map();
        this.bot.on('polling_error', (err) => {
            if (!err.message.includes('409 Conflict')) Logger.error(`Polling: ${err.message}`);
        });
        this.registerHandlers();
    }

    isAdmin(id) {
        return id === CONFIG.ADMIN_ID;
    }

    async checkChannel(userId) {
        if (this.isAdmin(userId)) return { joined: true };
        if (!CONFIG.REQUIRED_CHANNELS || CONFIG.REQUIRED_CHANNELS.length === 0) return { joined: true };
        for (const ch of CONFIG.REQUIRED_CHANNELS) {
            try {
                const member = await this.bot.getChatMember(ch, userId);
                if (!['creator', 'administrator', 'member', 'restricted'].includes(member.status)) {
                    return { joined: false };
                }
            } catch (e) {
                return { joined: false };
            }
        }
        return { joined: true };
    }

    getKeyboard(userId) {
        const admin = this.isAdmin(userId);
        const options = [
            ['➕ Add Account', '🔍 Check Number'],
            ['👤 My Info', '❓ Help']
        ];

        return { keyboard: options, resize_keyboard: true };
    }

    async registerHandlers() {
        this.bot.onText(/\/start/, (msg) => this.handleStart(msg));
        this.bot.on('message', (msg) => this.handleMessage(msg));
        this.bot.on('callback_query', (q) => this.handleCallback(q));
    }

    async handleStart(msg) {
        const { id } = msg.chat;
        const joined = await this.checkChannel(msg.from.id);
        if (!joined.joined) return this.sendJoinRequest(id);
        await this.bot.sendMessage(id,
            `👋 <b>Welcome to WhatsApp Checker</b>\n\nFast & Reliable Number Validation.\nSelect an option below to begin.`,
            { parse_mode: 'HTML', reply_markup: this.getKeyboard(msg.from.id) }
        );
    }

    async sendJoinRequest(chatId) {
        const buttons = CONFIG.REQUIRED_CHANNELS.map(ch =>
            [{ text: `📢 Join ${ch}`, url: `https://t.me/${ch.replace('@', '')}` }]
        );
        buttons.push([{ text: '✅ Verify Joined', callback_data: 'verify_join' }]);
        await this.bot.sendMessage(chatId, '🔒 <b>Access Restricted</b>\nPlease join our channels to use the bot.', {
            parse_mode: 'HTML', reply_markup: { inline_keyboard: buttons }
        });
    }

    async handleCallback(q) {
        const chatId = q.message.chat.id;
        if (q.data === 'verify_join') {
            const check = await this.checkChannel(q.from.id);
            if (check.joined) {
                await this.bot.answerCallbackQuery(q.id, { text: '✅ Verified!' });
                await this.bot.deleteMessage(chatId, q.message.message_id);
                this.handleStart(q.message);
            } else {
                await this.bot.answerCallbackQuery(q.id, { text: '❌ Not yet joined!', show_alert: true });
            }
        }
    }

    async handleMessage(msg) {
        if (!msg.text || msg.text.startsWith('/')) return;
        const chatId = msg.chat.id;
        const userId = msg.from.id;
        const text = msg.text.trim();

        const check = await this.checkChannel(userId);
        if (!check.joined) return this.sendJoinRequest(chatId);

        const state = this.states.get(userId);
        if (state) {
            await this.handleState(chatId, userId, text, state);
            return;
        }

        if (text === '🔍 Check Number') return this.startCheck(chatId, userId);
        if (text === '👤 My Info') return this.showInfo(chatId, userId);
        if (text === '❓ Help') return this.showHelp(chatId, userId);

        if (this.isAdmin(userId)) {
            if (text === '➕ Add Account') return this.startAddAccount(chatId, userId);
            if (text === '🗑️ Remove Account') return this.startRemoveAccount(chatId, userId);
            if (text === '⚙️ Set Limit') return this.startSetLimit(chatId, userId);
            if (text === '📊 Status') return this.showStatus(chatId);
        }

        const numbers = Utils.extractNumbers(text);
        if (numbers.length > 0) await this.processCheck(chatId, userId, numbers);
    }

    async handleState(chatId, userId, text, state) {
        try {
            if (state.action === 'add_account_name') {
                const name = text.replace(/[^a-zA-Z0-9_]/g, '_');
                this.states.delete(userId);
                await this.bot.sendMessage(chatId, `⏳ Initializing session <b>${name}</b>...`, { parse_mode: 'HTML' });
                wa.createSession(name,
                    async (qr) => { await this.bot.sendPhoto(chatId, qr, { caption: `📱 Scan QR for <b>${name}</b>`, parse_mode: 'HTML' }); },
                    async (phone) => { await this.bot.sendMessage(chatId, `✅ Connected: ${phone}`, { reply_markup: this.getKeyboard(userId) }); },
                    async (err) => { await this.bot.sendMessage(chatId, `❌ Error: ${err}`); }
                );
            } else if (state.action === 'remove_account_name') {
                this.states.delete(userId);
                await wa.removeSession(text);
                await this.bot.sendMessage(chatId, `✅ Session <b>${text}</b> removed.`, { parse_mode: 'HTML', reply_markup: this.getKeyboard(userId) });
            } else if (state.action === 'set_limit_id') {
                const targetId = parseInt(text);
                if (isNaN(targetId)) return this.bot.sendMessage(chatId, '❌ Invalid ID');
                this.states.set(userId, { action: 'set_limit_val', targetId });
                await this.bot.sendMessage(chatId, '🔢 Enter daily limit:');
            } else if (state.action === 'set_limit_val') {
                const val = parseInt(text);
                limits.setLimit(state.targetId, val);
                this.states.delete(userId);
                await this.bot.sendMessage(chatId, `✅ Limit set to ${val} for ID ${state.targetId}`, { reply_markup: this.getKeyboard(userId) });
            } else if (state.action === 'await_numbers') {
                this.states.delete(userId);
                const nums = Utils.extractNumbers(text);
                if (nums.length > 0) await this.processCheck(chatId, userId, nums);
                else await this.bot.sendMessage(chatId, '❌ No numbers found.');
            }
        } catch (e) {
            Logger.error(`State Error: ${e.message}`);
            this.states.delete(userId);
        }
    }

    async startCheck(chatId, userId) {
        if (wa.clients.size === 0) return this.bot.sendMessage(chatId, '❌ No active WhatsApp sessions.');
        this.states.set(userId, { action: 'await_numbers' });
        await this.bot.sendMessage(chatId, '📝 <b>Send numbers to check</b>', { parse_mode: 'HTML' });
    }

    async processCheck(chatId, userId, numbers) {
        const admin = this.isAdmin(userId);
        const check = limits.canCheck(userId, numbers.length, admin);
        if (!check.ok) return this.bot.sendMessage(chatId, check.msg);

        const unique = [...new Set(numbers)];
        const statusMsg = await this.bot.sendMessage(chatId, `⏳ Checking ${unique.length} numbers...`);
        const start = Date.now();

        const results = await wa.checkBatch(unique, async (done, total) => {
            if (done % 5 === 0) {
                try { await this.bot.editMessageText(`⏳ Checking... (${done}/${total})`, { chat_id: chatId, message_id: statusMsg.message_id }); } catch (e) { }
            }
        });

        try { await this.bot.deleteMessage(chatId, statusMsg.message_id); } catch (e) { }
        if (!admin) limits.addUsage(userId, unique.length);

        const valid = results.filter(r => r.status === 'exists');
        const invalid = results.filter(r => r.status === 'not_exists');
        const errors = results.filter(r => r.status === 'error');
        const time = ((Date.now() - start) / 1000).toFixed(1);

        let report = `<b>📊 Check Complete</b>\n\n✅ Registered: ${valid.length}\n❌ Not Registered: ${invalid.length}\n⏱️ Time: ${time}s\n\n`;
        valid.forEach((r, i) => { report += `${i + 1}. ${Utils.getCountryFlag(r.number)} <code>${r.number}</code> ✅\n`; });
        if (report.length > 4000) report = report.substring(0, 3950) + '\n... (truncated)';
        await this.bot.sendMessage(chatId, report, { parse_mode: 'HTML', reply_markup: this.getKeyboard(userId) });
    }

    async startAddAccount(chatId, userId) {
        this.states.set(userId, { action: 'add_account_name' });
        await this.bot.sendMessage(chatId, '📝 Enter a name for the new session:');
    }

    async startRemoveAccount(chatId, userId) {
        const sessions = wa.getActiveSessions();
        if (sessions.length === 0) return this.bot.sendMessage(chatId, '❌ No sessions.');
        let msg = '🗑️ <b>Select Session to Remove:</b>\n\n';
        sessions.forEach(s => msg += `• <code>${s.name}</code> (${s.phone})\n`);
        msg += '\nType the name to delete:';
        this.states.set(userId, { action: 'remove_account_name' });
        await this.bot.sendMessage(chatId, msg, { parse_mode: 'HTML' });
    }

    async startSetLimit(chatId, userId) {
        this.states.set(userId, { action: 'set_limit_id' });
        await this.bot.sendMessage(chatId, '👤 Enter User ID to set limit:');
    }

    async showStatus(chatId) {
        const sessions = wa.getActiveSessions();
        const users = limits.getAllUsers();
        let msg = `📊 <b>System Status</b>\n\n👥 Users: ${users.length}\n📱 Sessions: ${sessions.length}\n\n`;
        sessions.forEach(s => { msg += `• <b>${s.name}</b>: ${s.rate}% Success ${s.active > 0 ? '🔄' : '💤'}\n`; });
        await this.bot.sendMessage(chatId, msg, { parse_mode: 'HTML' });
    }

    async showInfo(chatId, userId) {
        const i = limits.getInfo(userId);
        const role = this.isAdmin(userId) ? 'Admin 👑' : 'User';
        let msg = `👤 <b>Your Info</b>\n\n🆔 ID: <code>${userId}</code>\n🔑 Role: ${role}\n`;
        if (i.isRegistered && !this.isAdmin(userId)) {
            msg += `📊 Usage: ${i.used}/${i.limit}\n📅 Expires: ${i.days} days\n`;
        }
        await this.bot.sendMessage(chatId, msg, { parse_mode: 'HTML' });
    }

    async showHelp(chatId, userId) {
        await this.bot.sendMessage(chatId, `❓ <b>Help</b>\n\nSend any number to check if it has WhatsApp.\nMake sure to join required channels.`, { parse_mode: 'HTML' });
    }
}

async function main() {
    Logger.info('Starting WhatsApp Checker...');
    initDatabase();
    await wa.loadSessions();
    new Bot();
    Logger.info('System Online & Ready.');
}

process.on('uncaughtException', (err) => Logger.error(`Uncaught: ${err.message}`));
process.on('unhandledRejection', (r) => Logger.error(`Unhandled Rejection: ${r}`));

main();
