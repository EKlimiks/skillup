<?php

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web-маршруты
|--------------------------------------------------------------------------
|
| SkillUp — это PWA, которую отдаёт nginx. Laravel отвечает только за API,
| поэтому здесь остаются служебные страницы: справка и health-check.
|
*/

Route::get('/', function () {
    return response()->json([
        'app' => 'SkillUp API',
        'description' => 'API приложения SkillUp: уроки, карточки и прогресс',
        'version' => '1.0.0',
    ]);
});

Route::get('/health', function () {
    $database = 'ok';

    try {
        DB::selectOne('SELECT 1');
    } catch (\Throwable $e) {
        $database = 'error';
    }

    return response()->json([
        'status' => $database === 'ok' ? 'ok' : 'error',
        'app' => config('app.name', 'SkillUp'),
        'environment' => app()->environment(),
        'php' => PHP_VERSION,
        'laravel' => app()->version(),
        'database' => $database,
        'time' => now()->toIso8601String(),
    ], $database === 'ok' ? 200 : 503);
});

Route::get('/api/health', function () {
    $database = 'ok';

    try {
        DB::selectOne('SELECT 1');
    } catch (\Throwable $e) {
        $database = 'error';
    }

    return response()->json([
        'status' => $database === 'ok' ? 'ok' : 'error',
        'database' => $database,
        'time' => now()->toIso8601String(),
    ], $database === 'ok' ? 200 : 503);
});
