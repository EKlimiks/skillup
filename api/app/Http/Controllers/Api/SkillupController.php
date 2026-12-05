<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveSkillupProgressRequest;
use App\Models\SkillupProgress;
use App\Models\User;
use App\Services\SkillupMerger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

/**
 * Синхронизация прогресса приложения SkillUp.
 *
 * Приложение работает офлайн и хранит прогресс в телефоне. Аккаунт нужен
 * для двух вещей: чтобы прогресс не потерялся при смене устройства и чтобы
 * заниматься с нескольких устройств по очереди.
 *
 * Прогресс лежит одной JSON-строкой на пользователя. Разложить его по
 * таблицам нельзя: приложение всегда читает и пишет объект целиком, а
 * схема внутри может меняться от версии к версии.
 *
 * Все маршруты — под auth:sanctum, поэтому в каждом методе есть
 * авторизованный пользователь.
 */
class SkillupController extends Controller
{
    private const PROMO_DIGEST = '645dac6550a94f62908ce3097d3e88ae2ede1eb068a899eb5218444531449189';
    private const PROMO_GEMS = 9999;
    private const COLLECTION_PRICES = ['aurora' => 18, 'solar' => 45, 'prism' => 90];

    /**
     * Поля-словари, которые обязаны быть объектами даже пустыми.
     *
     * В PHP пустой массив превращается в JSON-массив `[]`, а не в объект `{}`.
     * Для фронтенда это ловушка: если приложение получит `cards: []` и сделает
     * `progress.cards['en-1#0'] = {...}`, то при следующем JSON.stringify этот
     * ключ пропадёт — у массива сохраняются только числовые индексы, и карточка
     * потеряется молча. Поэтому всегда отдаём объект.
     */
    private const MAP_FIELDS = ['cards', 'lessons', 'days', 'quests', 'achievements',
        'xpDays', 'minutes', 'perfectDays', 'touchDays', 'chestDays'];

    /**
     * Привести прогресс к виду, безопасному для клиента.
     *
     * @param array<string, mixed>|null $progress
     * @return array<string, mixed>|null
     */
    private function present(mixed $progress): ?array
    {
        if (! is_array($progress)) {
            return null;
        }
        foreach (self::MAP_FIELDS as $key) {
            $progress[$key] = (object) ($progress[$key] ?? []);
        }
        return $progress;
    }

    /**
     * GET /api/skillup/progress
     *
     * Вернуть прогресс текущего пользователя. Если его ещё нет — null,
     * а не 404: для клиента «пусто» и «не найдено» это одно и то же,
     * и лишний код ошибки только усложнил бы синхронизацию.
     */
    public function show(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $row = SkillupProgress::query()->where('user_id', $user->id)->first();

        return response()->json([
            'progress' => $this->present($row?->progress),
            'revision' => $row?->revision ?? 0,
            'updated_at' => $row?->updated_at?->toIso8601String(),
            'client_updated_at' => $row?->client_updated_at?->toIso8601String(),
            'server_time' => now()->toIso8601String(),
        ]);
    }

    /**
     * PUT /api/skillup/progress
     *
     * Сохранить снимок прогресса. Если клиент указал версию, на которой
     * основаны правки, отказываем в записи при расхождении версий.
     */
    public function update(SaveSkillupProgressRequest $request): JsonResponse
    {
        return $this->saveProgress($request, merge: false);
    }

    /**
     * POST /api/skillup/merge
     *
     * Объединить прогресс устройства с тем, что лежит на сервере.
     *
     * Ни одна сторона не должна потерять достигнутое: опыт и счётчики
     * берутся максимумом, достижения, уроки и навыки — объединением,
     * карточки — по более выученной. Что именно изменилось, видно в
     * поле merged: приложение показывает это пользователю.
     */
    public function merge(SaveSkillupProgressRequest $request): JsonResponse
    {
        return $this->saveProgress($request, merge: true);
    }

    private function saveProgress(SaveSkillupProgressRequest $request, bool $merge): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $data = $request->validated();
        $local = $merge ? $data['progress'] : SkillupMerger::normalize($data['progress']);
        $clientAt = isset($data['client_updated_at'])
            ? Carbon::parse($data['client_updated_at'])->setTimezone(config('app.timezone'))
            : null;

        return DB::transaction(function () use ($user, $data, $local, $clientAt, $merge) {
            // Блокируем существующую строку пользователя даже при первой записи прогресса.
            User::query()->lockForUpdate()->findOrFail($user->id);
            $row = SkillupProgress::query()->where('user_id', $user->id)->first();
            $revision = $row?->revision ?? 0;
            if (isset($data['base_revision']) && (int) $data['base_revision'] !== $revision) {
                return response()->json([
                    'message' => 'Прогресс обновился на другом устройстве. Загрузите новую версию.',
                    'revision' => $revision,
                ], 409);
            }

            $created = $row === null;
            $server = is_array($row?->progress) ? $row->progress : [];
            $serverAt = $row?->client_updated_at;
            $newerOnServer = $clientAt && $serverAt && $serverAt->greaterThan($clientAt);
            $owned = $server['collections'] ?? [];
            $redeemed = $server['promoRedeemed'] ?? false;
            if ($merge && isset($local['gems']) && is_numeric($local['gems'])) {
                // Учтём покупки, о которых устройство ещё не знало, в его снимке баланса.
                if ($redeemed && ($local['promoRedeemed'] ?? false) !== true) {
                    $local['gems'] = (int) $local['gems'] + self::PROMO_GEMS;
                }
                $known = $local['collections'] ?? [];
                foreach ($owned as $id) {
                    if (! is_array($known) || ! in_array($id, $known, true)) {
                        $local['gems'] = max(0, (int) $local['gems'] - self::COLLECTION_PRICES[$id]);
                    }
                }
            }
            $progress = $merge
                ? SkillupMerger::merge($local, $server, $clientAt && $serverAt ? ! $newerOnServer : null)
                : $local;
            $purchase = $data['purchase_collection'] ?? null;
            if ($purchase !== null) {
                $progress = $server;
                if (! in_array($purchase, $owned, true)) {
                    $price = self::COLLECTION_PRICES[$purchase];
                    if (($server['gems'] ?? 0) < $price) {
                        return response()->json(['message' => 'На эту коллекцию пока не хватает гемов.'], 422);
                    }
                    $progress['gems'] -= $price;
                    $owned[] = $purchase;
                }
            }
            if (isset($data['promo_code'])) {
                if (! hash_equals(self::PROMO_DIGEST, hash('sha256', strtoupper(trim($data['promo_code']))))) {
                    return response()->json(['message' => 'Промокод не найден. Проверьте написание.'], 422);
                }
                if ($redeemed) {
                    return response()->json(['message' => 'Этот аккаунт уже получил гемы по промокоду.'], 422);
                }
                $progress = $server;
                $progress['gems'] = ($server['gems'] ?? 0) + self::PROMO_GEMS;
                $redeemed = true;
            }
            $progress['promoRedeemed'] = $redeemed;
            $progress['collections'] = $owned;
            $row ??= new SkillupProgress(['user_id' => $user->id]);
            $row->revision = $revision + 1;
            $row->progress = $progress;
            $row->client_updated_at = $merge && $newerOnServer ? $serverAt : ($clientAt ?? now());
            $row->save();

            $result = [
                'message' => $created ? 'Прогресс сохранён впервые.' : 'Прогресс сохранён.',
                'progress' => $this->present($row->progress),
                'revision' => $row->revision,
                'updated_at' => $row->updated_at?->toIso8601String(),
                'client_updated_at' => $row->client_updated_at?->toIso8601String(),
            ];

            if ($merge) {
                $result['message'] = 'Прогресс объединён.';
                $result['server_time'] = now()->toIso8601String();
                $result['merged'] = $this->mergeSummary($server, $progress);
            } else {
                $result['created'] = $created;
                $result['conflict'] = $newerOnServer;
                $result['conflict_hint'] = $newerOnServer
                    ? 'По времени на сервере была более свежая запись. Проверьте часы на устройствах.'
                    : null;
            }

            return response()->json($result);
        }, 3);
    }

    private function mergeSummary(array $server, array $merged): array
    {
        $server = $server === [] ? [] : SkillupMerger::normalize($server);
        $before = [
            'xp' => $server['xp'] ?? 0,
            'cards' => count($server['cards'] ?? []),
            'achievements' => count($server['achievements'] ?? []),
            'lessons' => count($server['lessons'] ?? []),
        ];

        return [
            'had_server_progress' => $server !== [],
            'xp_before' => $before['xp'],
            'xp_after' => $merged['xp'],
            'xp_gained' => max(0, $merged['xp'] - $before['xp']),
            'cards_total' => count($merged['cards']),
            'cards_added' => max(0, count($merged['cards']) - $before['cards']),
            'achievements_total' => count($merged['achievements']),
            'achievements_added' => max(0, count($merged['achievements']) - $before['achievements']),
            'lessons_total' => count($merged['lessons']),
            'lessons_added' => max(0, count($merged['lessons']) - $before['lessons']),
        ];
    }

    /**
     * DELETE /api/skillup/account
     *
     * Удалить аккаунт вместе со всеми данными.
     *
     * Удаление требует подтверждения и недоступно для сотрудника.
     * Если указан пароль, проверяем его перед удалением.
     */
    public function destroyAccount(Request $request): JsonResponse
    {
        $id = $request->user()->id;
        $data = $request->validate([
            'password' => ['nullable', 'string'],
            'confirm' => ['required', 'accepted'],
        ], [
            'confirm.required' => 'Подтвердите удаление аккаунта.',
            'confirm.accepted' => 'Подтвердите удаление аккаунта.',
        ]);

        $removed = DB::transaction(function () use ($id, $data) {
            $user = User::query()->lockForUpdate()->findOrFail($id);
            if ($user->isStaff()) {
                throw ValidationException::withMessages([
                    'account' => ['Аккаунт сотрудника нельзя удалить из приложения. Обратитесь к администратору.'],
                ]);
            }
            if (isset($data['password']) && ! Hash::check($data['password'], $user->password)) {
                throw ValidationException::withMessages(['password' => ['Неверный пароль.']]);
            }

            $removed['skillup_progress'] = SkillupProgress::query()->where('user_id', $id)->delete();
            $removed += $this->deleteLegacyStoreData($id);
            $removed['tokens'] = $user->tokens()->delete();
            $removed['sessions'] = DB::table('sessions')->where('user_id', $id)->delete();
            if (Schema::hasTable('password_reset_tokens')) {
                DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            }

            $user->delete();
            return $removed;
        }, 3);

        return response()->json([
            'message' => 'Аккаунт и все связанные данные удалены.',
            'deleted' => $removed,
        ]);
    }

    /**
     * В установке с магазином сохраняем прежнее удаление связанных данных.
     * Отдельная установка SkillUp не содержит таблиц магазина.
     */
    private function deleteLegacyStoreData(int $userId): array
    {
        $removed = [];
        foreach (['favorites', 'bookings'] as $table) {
            $removed[$table] = Schema::hasTable($table)
                ? DB::table($table)->where('user_id', $userId)->delete()
                : 0;
        }

        $removed['orders'] = 0;
        if (Schema::hasTable('orders')) {
            $orders = DB::table('orders')->where('user_id', $userId);
            $orderIds = $orders->pluck('id');
            if ($orderIds->isNotEmpty() && Schema::hasTable('order_items')) {
                DB::table('order_items')->whereIn('order_id', $orderIds)->delete();
            }
            $removed['orders'] = $orders->delete();
        }

        foreach (['repairs_anonymized' => 'repair_requests', 'trade_ins_anonymized' => 'trade_ins', 'reviews_anonymized' => 'reviews'] as $key => $table) {
            $removed[$key] = Schema::hasTable($table)
                ? DB::table($table)->where('user_id', $userId)->update(['user_id' => null])
                : 0;
        }
        return $removed;
    }

    /** Старые клиенты могут обращаться к снятому с публикации рейтингу. */
    public function league(): JsonResponse
    {
        return response()->json(['message' => 'Недельная лига закрыта.'], 410);
    }
}
