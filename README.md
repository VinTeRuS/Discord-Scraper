# Discord Scraper

Скачивание сообщений с серверов Discord. Self-bot на JS.

> Self-боты нарушают ToS Discord. Используйте на свой страх и риск.

## Установка

```bash
git clone https://github.com/VinTeRuS/Discord-Scraper.git
cd Discord-Scraper
npm install
cp .env.example .env
```

Вставьте токен в `.env`:

```
DISCORD_TOKEN=ваш_токен
```

<details>
<summary>Как получить токен?</summary>

1. Discord в браузере -> DevTools (F12) -> Network
2. Отправьте сообщение
3. Скопируйте заголовок `authorization`
</details>

## Запуск

```bash
npm start
```

## Меню

| Пункт | Описание |
|-------|----------|
| Быстрый скрейп | Выбрать сервер, скачать все каналы |
| Выбор каналов | Выбрать конкретные каналы |
| Все серверы | Скачать все серверы целиком |
| ЛС | Личные сообщения (одну или все) |
| Авто-скрейп | Вставить invite-ссылки -> вступить + скачать |
| Вступить | Массовое вступление по ссылкам |

## Управление при скачивании

Во время скачивания доступны горячие клавиши:

| Клавиша | Действие |
|---------|----------|
| `P` | Пауза |
| `R` | Продолжить |
| `Q` | Остановить |

## CLI аргументы

```bash
node index.js --auto https://discord.gg/abc https://discord.gg/xyz
node index.js --auto https://discord.gg/abc --html --media
node index.js --auto https://discord.gg/abc --all
```

| Флаг | Описание |
|------|----------|
| `--auto` | Авто-скрейп |
| `--html` | Экспорт в HTML |
| `--txt` | Экспорт в TXT |
| `--all` | Все форматы |
| `--media` | Скачать медиа |

## Прокси

Поддержка HTTP/HTTPS/SOCKS5 прокси. Добавьте в `.env`:

```
PROXY=http://user:pass@host:port
PROXY=socks5://host:port
```

Все запросы к Discord будут идти через прокси.

## Исключение пользователей

Чтобы не скачивать сообщения от определённых пользователей (например, свои), добавьте их ID в `.env`:

```
EXCLUDE_IDS=123456789,987654321
```

Как узнать ID: Discord -> Настройки -> Расширенные -> Режим разработчика -> ПКМ на пользователя -> Копировать ID.

## Форматы экспорта

- **JSON** — данные с метаинформацией
- **TXT** — текст с разделителями по датам
- **HTML** — страница в стиле Discord

Изменённые сообщения помечаются во всех форматах.

## Настройки

`config.json`:

```json
{
  "delay": { "betweenRequests": 500 },
  "messages": { "maxTotal": null },
  "export": { "format": "json", "directory": "./output" },
  "media": { "downloadImages": true, "downloadVideos": true }
}
```

## Лицензия

All Rights Reserved (c) VinTeRuS
