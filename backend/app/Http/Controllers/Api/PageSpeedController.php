<?php

namespace App\Http\Controllers\Api;

use App\Jobs\RunPageSpeedJob;
use App\Models\AuditJob;
use App\Models\PageSpeedReport;
use App\Rules\SafeExternalUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PageSpeedController extends ApiController
{
    public function analyze(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $validated = $request->validate([
            'url' => ['nullable', 'string', 'max:512', new SafeExternalUrl()],
            'strategy' => ['sometimes', 'in:mobile,desktop'],
            'force_refresh' => ['sometimes', 'boolean'],
        ]);

        $targetUrl = $validated['url'] ?? $website->base_url;
        $strategy = $validated['strategy'] ?? 'mobile';
        $forceRefresh = (bool) ($validated['force_refresh'] ?? false);

        $job = AuditJob::create([
            'website_id' => $website->id,
            'user_id' => $request->user()->id,
            'job_type' => 'pagespeed',
            'status' => 'queued',
            'progress_pct' => 0,
            'payload' => [
                'url' => $targetUrl,
                'strategy' => $strategy,
                'force_refresh' => $forceRefresh,
            ],
        ]);

        RunPageSpeedJob::dispatch($job->id, $targetUrl, $strategy, $forceRefresh);

        $job->refresh();

        return response()->json([
            'job_id' => $job->id,
            'status' => $job->status,
        ], 202);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);
        $strategy = $request->query('strategy');

        $query = PageSpeedReport::query()
            ->where('website_id', $website->id)
            ->when(in_array($strategy, ['mobile', 'desktop'], true), fn ($q) => $q->where('strategy', $strategy))
            ->latest('measured_at');

        $latest = $query->first();
        $history = PageSpeedReport::query()
            ->where('website_id', $website->id)
            ->when(in_array($strategy, ['mobile', 'desktop'], true), fn ($q) => $q->where('strategy', $strategy))
            ->latest('measured_at')
            ->limit(20)
            ->get();

        return response()->json([
            'latest' => $latest,
            'history' => $history,
        ]);
    }
}
