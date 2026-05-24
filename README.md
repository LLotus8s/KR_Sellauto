# AutoMarket 39

Веб-приложение по заданию № 39 «Продажа автомобилей»: каталог новых и подержанных автомобилей, покупатели, магазины, роли пользователей, модерация объявлений и автоматизированный подбор вариантов.

## Технологии

- Frontend: Vite + React
- Backend: Node.js + Express REST API
- Database: PostgreSQL
- Фото автомобилей: файлы загружаются в `backend/uploads`, а в PostgreSQL хранится массив URL/путей `photo_urls`

## Структура проекта

```text
backend/   Node.js + Express REST API
frontend/  Vite + React интерфейс
sql/       SQL-скрипты для DBeaver и локального PostgreSQL
```

## Роли

- `director` — директор: аналитика, покупательная способность, стоимость склада, самый дорогой автомобиль.
- `admin` — администратор: проверка и публикация автомобилей после осмотра.
- `customer_seller` — покупатель + продавец: регистрация по телефону, добавление своих требований покупателя, выставление автомобиля.
- Гость — просмотр каталога, вход или регистрация.

## Быстрый запуск

1. Установить зависимости:

```bash
npm install
```

2. Создать локальную базу PostgreSQL через DBeaver:

```text
sql/00_create_database.sql
```

3. Подключиться в DBeaver к базе `sellauto_39` и выполнить:

```text
sql/01_schema_seed_queries.sql
```

Если база уже была создана раньше, дополнительно выполните:

```text
sql/02_update_cart_for_existing_database.sql
```

4. Скопировать `backend/.env.example` в `backend/.env` и при необходимости поменять подключение:

```text
PORT=4000
DATABASE_URL=postgres://postgres:postgres@localhost:5432/sellauto_39
JWT_SECRET=change_me_for_coursework
```

5. Запустить backend:

```bash
npm run backend
```

Также можно старой командой:

```bash
npm run server
```

6. В другом терминале запустить frontend:

```bash
npm run frontend
```

Также можно старой командой:

```bash
npm run dev
```

Frontend откроется на `http://localhost:5173`, API работает на `http://localhost:4000`.

## Демо-логины

- `director` / `director123`
- `admin` / `admin123`
- `seller` / `seller123`

## Обязательные запросы из задания

Они реализованы и в SQL-комментариях, и в API:

- `GET /api/reports/buyers-for-car/:carId`
- `GET /api/reports/buyers-by-model?model=Camry`
- `GET /api/reports/used-under-30000`
- `GET /api/reports/new-cars`
- `GET /api/reports/purchasing-power`
- `GET /api/reports/most-expensive`
- `GET /api/cart`
- `POST /api/cart`
- `DELETE /api/cart/:carId`
- `POST /api/buyers`
- `DELETE /api/buyers/:id`

## Как добавлять фото

В PostgreSQL не стоит хранить сами изображения для такого учебного приложения. Удобнее хранить файлы на сервере:

1. Пользователь выбирает фото в форме добавления автомобиля.
2. Express принимает файлы через `multer`.
3. Файлы сохраняются в `backend/uploads`.
4. В таблицу `cars.photo_urls` записываются пути вида `/uploads/filename.jpg`.

Так база остается легкой, а картинки можно спокойно показывать на frontend.
