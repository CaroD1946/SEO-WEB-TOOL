<?php

namespace App\Http\Controllers\Api;

use App\Models\IndexCheck;
use App\Models\OAuthConnection;
use App\Rules\SafeExternalUrl;
use App\Services\GscInspectionService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class IndexCheckController extends ApiController
{
    public function store(Request $request, int $id, GscInspectionService $gscService): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $validated = $request->validate([
            'urls' => ['required', 'array', 'min:1', 'max:50'],
            'urls.*' => ['required', 'string', 'max:512', new SafeExternalUrl()],
            'site_url' => ['nullable', 'string', 'max:512'],
        ]);

        $connection = OAuthConnection::query()
            ->where('user_id', $request->user()->id)
            ->where('provider', 'google_search_console')
            ->first();

        if (! $connection) {
            return response()->json([
                'message' => 'Google Search Console is not connected for this account.',
            ], 422);
        }

        try {
            $result = $gscService->inspectUrls(
                $website,
                $connection,
                array_values($validated['urls']),
                $validated['site_url'] ?? null,
            );

            return response()->json($result);
        } catch (DomainException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'daily_quota_remaining' => $gscService->remainingDailyQuota($website),
                'daily_limit' => GscInspectionService::DAILY_SITE_QUOTA,
            ], 429);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 502);
        }
    }

    public function index(Request $request, int $id, GscInspectionService $gscService): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $verdict = $request->query('verdict');
        $search = $request->query('q');

        $query = IndexCheck::query()
            ->where('website_id', $website->id)
            ->when($verdict, fn ($q) => $q->where('verdict', $verdict))
            ->when($search, fn ($q) => $q->where('checked_url', 'like', "%{$search}%"))
            ->latest('id');

        $checks = $query->limit(100)->get();

        $allForSummary = IndexCheck::query()->where('website_id', $website->id)->get();

        return response()->json([
            'summary' => [
                'total_urls' => $allForSummary->count(),
                'indexed' => $allForSummary->where('verdict', 'Indexed')->count(),
                'not_indexed' => $allForSummary->whereNotIn('verdict', ['Indexed', 'Error', 'Unknown'])->count(),
                'errors' => $allForSummary->where('verdict', 'Error')->count(),
                'unknown' => $allForSummary->where('verdict', 'Unknown')->count(),
                'daily_quota_remaining' => $gscService->remainingDailyQuota($website),
                'daily_limit' => GscInspectionService::DAILY_SITE_QUOTA,
            ],
            'data' => $checks,
        ]);
    }
}
