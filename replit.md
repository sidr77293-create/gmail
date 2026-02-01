# WhatsApp Number Checker Bot

## Overview

A multi-session WhatsApp management system with a Telegram bot interface. The application allows users to check WhatsApp numbers through a Telegram bot, supporting multiple WhatsApp sessions, user roles (Admin & User), subscription/limits system, and auto-recovery mechanisms.

The bot uses WhatsApp Web automation via Puppeteer to validate phone numbers, with all interactions controlled through a Telegram bot interface.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Single-File Architecture
The entire application logic resides in `index.js` - a monolithic single-file approach that consolidates:
- Configuration management
- Database operations
- Telegram bot handlers
- WhatsApp client management
- Number checking logic

**Rationale**: Simplifies deployment and reduces complexity for a focused utility application.

### Core Components

**Telegram Bot Interface**
- Uses `node-telegram-bot-api` for handling user commands and interactions
- Admin role (identified by `ADMIN_ID`) has elevated privileges
- Regular users have limits/subscription-based access
- Required channel membership verification before usage

**WhatsApp Web Automation**
- Uses `whatsapp-web.js` with Puppeteer under the hood
- `LocalAuth` strategy for session persistence (stored in `.wwebjs_auth/`)
- Multi-session support - can manage multiple WhatsApp accounts
- QR code generation via `qrcode` library for authentication

**Data Storage**
- SQLite database via `better-sqlite3` for synchronous, embedded storage
- Stores user data, subscription info, and session management
- No external database server required

### Authentication Flow
1. User starts Telegram bot
2. Bot verifies channel membership
3. Admin can create/manage WhatsApp sessions
4. WhatsApp sessions authenticated via QR code (sent as image through Telegram)
5. Sessions persist via local file storage

### Environment Configuration
- Custom `.env` loader built into the application
- Key configs: `BOT_TOKEN`, `ADMIN_ID`
- Required Telegram channels configured in code

## External Dependencies

### npm Packages
| Package | Purpose |
|---------|---------|
| `node-telegram-bot-api` | Telegram bot framework |
| `whatsapp-web.js` | WhatsApp Web automation |
| `better-sqlite3` | Embedded SQLite database |
| `qrcode` | QR code generation for WhatsApp auth |

### External Services
- **Telegram Bot API**: Primary user interface, requires bot token from @BotFather
- **WhatsApp Web**: Number validation backend, requires Chrome/Chromium

### System Requirements
- Node.js v18+
- Chromium/Chrome browser (Puppeteer dependency)
- Linux servers may need additional system packages for headless Chrome (see README)

### File Storage
- `.wwebjs_auth/` - WhatsApp session data and Chrome profile persistence
- `.wwebjs_cache/` - WhatsApp Web cache files
- SQLite database file (created at runtime)