<?php

namespace App\Http\Controllers\Api;

use App\Jobs\RunTechnicalAuditJob;
use App\Models\AuditJob;
use App\Models\BrokenLink;
use App\Models\CrawledPage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TechnicalAuditController extends ApiController
{
    public function start(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $validated = $request->validate([
            'max_pages' => ['sometimes', 'integer', 'min:1', 'max:200'],
            'use_js_render' => ['sometimes', 'boolean'],
        ]);

        $payload = [
            'website_id' => $website->id,
            'base_url' => $website->base_url,
            'max_pages' => (int) ($validated['max_pages'] ?? 50),
            'use_js_render' => (bool) ($validated['use_js_render'] ?? false),
        ];

        $job = AuditJob::create([
            'website_id' => $website->id,
            'user_id' => $request->user()->id,
            'job_type' => 'technical_audit',
            'status' => 'queued',
            'progress_pct' => 0,
            'payload' => $payload,
        ]);

        RunTechnicalAuditJob::dispatch($job->id, $payload);
        $job->refresh();

        return response()->json([
            'job_id' => $job->id,
            'status' => $job->status,
        ], 202);
    }

    public function index(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $pages = CrawledPage::query()
            ->where('website_id', $website->id)
            ->latest('crawled_at')
            ->limit(100)
            ->get();

        $brokenLinks = BrokenLink::query()
            ->where('website_id', $website->id)
            ->latest('id')
            ->limit(100)
            ->get();

        $criticalIssues = $brokenLinks->where('severity', 'critical')->count()
            + $pages->where('http_status', '>=', 400)->count();

        $warnings = $brokenLinks->where('severity', 'warning')->count()
            + $pages->filter(fn (CrawledPage $p): bool => empty($p->meta_description) || empty($p->title))->count();

        return response()->json([
            'summary' => [
                'total_urls' => $pages->count(),
                'issues_found' => $criticalIssues + $warnings,
                'critical_issues' => $criticalIssues,
                'warnings' => $warnings,
                'broken_links_count' => $brokenLinks->count(),
            ],
            'crawled_pages' => $pages,
            'broken_links' => $brokenLinks,
        ]);
    }
}
