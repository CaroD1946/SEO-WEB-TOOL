<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditJob;
use App\Models\BrokenLink;
use App\Models\CrawledPage;
use App\Models\IndexCheck;
use App\Models\Keyword;
use App\Models\OAuthConnection;
use App\Models\PageSpeedReport;
use App\Services\GscInspectionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class OverviewController extends ApiController
{
    public function show(Request $request, int $id, GscInspectionService $gscService): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);
        $range = $request->query('range', '30d');

        $days = match ($range) {
            '7d' => 7,
            '90d' => 90,
            '12m' => 365,
            default => 30,
        };
        $since = now()->subDays($days);

        $keywords = Keyword::query()->where('website_id', $website->id)->get();
        $positioned = $keywords->whereNotNull('current_position');
        $avgPosition = $positioned->isNotEmpty()
            ? round((float) $positioned->avg('current_position'), 1)
            : null;

        $indexedCount = IndexCheck::query()
            ->where('website_id', $website->id)
            ->where('verdict', 'Indexed')
            ->distinct('url_hash')
            ->count('url_hash');

        $crawledPages = CrawledPage::query()->where('website_id', $website->id)->get();
        $brokenLinks = BrokenLink::query()->where('website_id', $website->id)->get();
        $latestPageSpeed = PageSpeedReport::query()
            ->where('website_id', $website->id)
            ->latest('measured_at')
            ->first();

        $recentJobs = AuditJob::query()
            ->where('website_id', $website->id)
            ->where('created_at', '>=', $since)
            ->latest('created_at')
            ->limit(10)
            ->get(['id', 'job_type', 'status', 'progress_pct', 'started_at', 'finished_at', 'created_at']);

        $gscAnalytics = null;
        $gscConn = OAuthConnection::query()
            ->where('user_id', $request->user()->id)
            ->where('provider', 'google_search_console')
            ->first();

        if ($gscConn) {
            try {
                $gscAnalytics = $gscService->fetchSearchAnalytics($website, $gscConn, $days);
            } catch (Throwable $e) {
                $gscAnalytics = [
                    'connected' => true,
                    'has_data' => false,
                    'error' => $e->getMessage(),
                    'timeseries' => [],
                    'top_queries' => [],
                ];
            }
        }

        return response()->json([
            'website' => $website,
            'range' => $range,
            'kpis' => [
                'seo_health_score' => $website->seo_score,
                'average_position' => $avgPosition ?? ($gscAnalytics['avg_position'] ?? null),
                'total_keywords' => $keywords->count(),
                'indexed_pages' => $indexedCount ?: $website->indexed_pages,
                'total_crawled_urls' => $crawledPages->count() ?: $website->total_pages,
                'organic_clicks' => $gscAnalytics['clicks_total'] ?? null,
                'organic_impressions' => $gscAnalytics['impressions_total'] ?? null,
            ],
            'issues_summary' => [
                'critical' => $brokenLinks->where('severity', 'critical')->count()
                    + $crawledPages->where('http_status', '>=', 400)->count(),
                'warnings' => $brokenLinks->where('severity', 'warning')->count()
                    + $crawledPages->filter(fn (CrawledPage $p): bool => empty($p->meta_description) || empty($p->title))->count(),
            ],
            'latest_pagespeed' => $latestPageSpeed,
            'gsc_analytics' => $gscAnalytics,
            'top_keywords' => $keywords->take(10)->values(),
            'recent_jobs' => $recentJobs,
        ]);
    }
}
