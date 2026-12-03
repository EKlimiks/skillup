# SkillUp API

API SkillUp для регистрации, входа, хранения прогресса,
синхронизации между устройствами и недельной лиги.

Стек — **Laravel 12, Sanctum и MySQL/MariaDB**. Для локального запуска
и тестов можно использовать SQLite.

## Запуск

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve --port=8000
```

## Маршруты

```
POST   /api/auth/register      регистрация (name, email, password, password_confirmation)
POST   /api/auth/login         вход (email, password)
GET    /api/auth/me            текущий пользователь
POST   /api/auth/logout        выход
GET    /api/health            доступность API и базы данных

GET    /api/skillup/progress   вернуть прогресс
PUT    /api/skillup/progress   сохранить прогресс
POST   /api/skillup/merge      объединить локальный и серверный прогресс
GET    /api/skillup/league     недельная лига
DELETE /api/skillup/account    удалить аккаунт и все данные
```

## Устройство

- `users` — аккаунты (Sanctum-токены).
- `skillup_progress` — один JSON-объект прогресса на пользователя
  (`cards`, `lessons`, `xp`, `gems`, `streak`, `achievements`, `settings` и т.д.).
- `app/Services/SkillupMerger.php` — правила объединения: то, что растёт
  (опыт и счётчики), берётся по максимуму. Сохраняются уроки, карточки
  и достижения обоих устройств. Баланс, сердечки и настройки берутся
  из более свежего снимка.

Передайте `base_revision` из последнего чтения в теле `PUT /api/skillup/progress`
или `POST /api/skillup/merge`. Если версия изменилась, API возвращает `409` и
текущий номер версии. Затем можно перечитать запись и объединить изменения.
Старые клиенты могут по-прежнему отправлять запрос без `base_revision`.

## Проверка

Запустите тест с изолированной локальной базой. Он регистрирует и удаляет
временный аккаунт и проверяет изменение его прогресса.

```bash
node tests/skillup-api-test.mjs
```
