<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ContentAuditController;
use App\Http\Controllers\Api\GscAuthController;
use App\Http\Controllers\Api\IndexCheckController;
use App\Http\Controllers\Api\JobController;
use App\Http\Controllers\Api\KeywordController;
use App\Http\Controllers\Api\OverviewController;
use App\Http\Controllers\Api\PageSpeedController;
use App\Http\Controllers\Api\PublicSeoController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\TechnicalAuditController;
use App\Http\Controllers\Api\WebsiteController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'seo-platform-api']));

Route::prefix('public')->group(function () {
    Route::get('/capabilities', [PublicSeoController::class, 'capabilities']);
    Route::post('/seo-check', [PublicSeoController::class, 'seoCheck'])->middleware('throttle:20,1');
    Route::post('/keyword-suggest', [PublicSeoController::class, 'keywordSuggest'])->middleware('throttle:30,1');
    Route::post('/serp-check', [PublicSeoController::class, 'serpCheck'])->middleware('throttle:20,1');
    Route::post('/index-check', [PublicSeoController::class, 'indexCheck'])->middleware('throttle:20,1');
    Route::post('/competitor-compare', [PublicSeoController::class, 'competitorCompare'])->middleware('throttle:15,1');
});

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::get('/gsc/callback', [GscAuthController::class, 'callback']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/gsc/redirect', [GscAuthController::class, 'redirect']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::apiResource('websites', WebsiteController::class);

    Route::get('/jobs/{jobId}', [JobController::class, 'show']);

    Route::prefix('websites/{id}')->group(function () {
        Route::post('/pagespeed', [PageSpeedController::class, 'analyze']);
        Route::get('/pagespeed', [PageSpeedController::class, 'show']);

        Route::post('/content-audit', [ContentAuditController::class, 'analyze']);
        Route::get('/content-audit', [ContentAuditController::class, 'index']);

        Route::post('/technical-audit', [TechnicalAuditController::class, 'start']);
        Route::get('/technical-audit', [TechnicalAuditController::class, 'index']);

        Route::post('/index-checks', [IndexCheckController::class, 'store']);
        Route::get('/index-checks', [IndexCheckController::class, 'index']);

        Route::get('/keywords', [KeywordController::class, 'index']);
        Route::post('/keywords', [KeywordController::class, 'store']);
        Route::get('/keyword-research', [KeywordController::class, 'research']);

        Route::get('/overview', [OverviewController::class, 'show']);
        Route::get('/reports', [ReportController::class, 'show']);
    });

    Route::delete('/keywords/{keywordId}', [KeywordController::class, 'destroy']);
    Route::get('/keywords/{keywordId}/rankings', [KeywordController::class, 'rankings']);
    Route::post('/keywords/{keywordId}/check-rank', [KeywordController::class, 'checkRank']);
});
