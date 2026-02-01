# WhatsApp Number Checker Bot

Multi-session WhatsApp Management with Telegram Bot Interface.

## 🚀 Features
- Multi-session WhatsApp Management.
- Telegram Bot Interface (Admin & User roles).
- User Limits & Subscription System.
- High-performance Number Checking.
- Auto-recovery & Stability handling.

## 🛠️ Requirements
- Node.js (v18 or higher)
- Chromium/Chrome browser (for WhatsApp Web)
- A Telegram Bot Token (from [@BotFather](https://t.me/BotFather))

## 📦 Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/your-repo-name.git
   cd your-repo-name
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Edit `.env` and fill in your details:
     - `BOT_TOKEN`: Your Telegram Bot Token.
     - `ADMIN_ID`: Your Telegram User ID.

## 🐍 Python Hosting (Bridge)
If your hosting provider only supports Python, you can use the `main.py` file to launch the bot. It will automatically trigger `npm install` and run the Node.js process.
- **Entry Point**: `main.py`


## 🐳 Deployment Notes (Linux/VPS)
If you are deploying on a Linux server without a GUI, you might need to install these dependencies for Puppeteer:
```bash
sudo apt-get update && sudo apt-get install -y ca-certificates fonts-liberation libasound2 libatk-bridge2.0-0 libatk1.0-0 libc6 libcairo2 libcups2 libdbus-1-3 libexpat1 libfontconfig1 libgbm1 libgcc1 libglib2.0-0 libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 libstdc++6 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxkbcommon0 libxrandr2 libxrender1 libxss1 libxtst6 lsb-release wget xdg-utils
```

## 📜 License
MIT License.
