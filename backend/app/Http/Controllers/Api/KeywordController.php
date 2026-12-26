<?php

namespace App\Http\Controllers\Api;

use App\Models\Keyword;
use App\Models\KeywordIdea;
use App\Models\KeywordRanking;
use App\Services\KeywordIntelService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class KeywordController extends ApiController
{
    public function index(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $keywords = Keyword::query()
            ->where('website_id', $website->id)
            ->when($request->query('q'), fn ($q, $search) => $q->where('keyword', 'like', "%{$search}%"))
            ->when($request->query('intent'), fn ($q, $intent) => $q->where('search_intent', $intent))
            ->when($request->query('device'), fn ($q, $device) => $q->where('device', $device))
            ->latest('id')
            ->get();

        return response()->json([
            'data' => $keywords,
        ]);
    }

    public function store(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $validated = $request->validate([
            'keyword' => ['required', 'string', 'max:255'],
            'country' => ['sometimes', 'string', 'max:8'],
            'language' => ['sometimes', 'string', 'max:16'],
            'device' => ['sometimes', 'in:desktop,mobile'],
            'search_intent' => ['sometimes', 'in:informational,navigational,commercial,transactional'],
            'search_volume' => ['sometimes', 'integer', 'min:0'],
            'keyword_difficulty' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'cpc' => ['sometimes', 'numeric', 'min:0'],
            'target_url' => ['nullable', 'string', 'max:512'],
            'current_position' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $country = strtoupper((string) ($validated['country'] ?? 'VN'));
        $device = (string) ($validated['device'] ?? 'desktop');

        $exists = Keyword::query()
            ->where('website_id', $website->id)
            ->where('keyword', $validated['keyword'])
            ->where('country', $country)
            ->where('device', $device)
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => 'Keyword already tracked for this website, country, and device.',
            ], 422);
        }

        $keyword = Keyword::create([
            'website_id' => $website->id,
            'keyword' => $validated['keyword'],
            'country' => $country,
            'language' => strtolower((string) ($validated['language'] ?? 'vi')),
            'device' => $device,
            'search_intent' => $validated['search_intent'] ?? 'informational',
            'search_volume' => (int) ($validated['search_volume'] ?? 0),
            'keyword_difficulty' => (int) ($validated['keyword_difficulty'] ?? 0),
            'cpc' => (float) ($validated['cpc'] ?? 0),
            'target_url' => $validated['target_url'] ?? null,
            'current_position' => $validated['current_position'] ?? null,
            'last_checked_at' => isset($validated['current_position']) ? now() : null,
        ]);

        if (isset($validated['current_position'])) {
            KeywordRanking::create([
                'keyword_id' => $keyword->id,
                'position' => $validated['current_position'],
                'previous_position' => null,
                'ranking_url' => $validated['target_url'] ?? $website->base_url,
                'checked_at' => now(),
            ]);
        }

        return response()->json([
            'data' => $keyword,
        ], 201);
    }

    public function destroy(Request $request, int $keywordId): JsonResponse
    {
        $keyword = Keyword::with('website')->findOrFail($keywordId);
        abort_unless($keyword->website && $keyword->website->user_id === $request->user()->id, 403, 'You do not own this keyword.');

        $keyword->delete();

        return response()->json([
            'message' => 'Keyword deleted successfully.',
        ]);
    }

    public function rankings(Request $request, int $keywordId): JsonResponse
    {
        $keyword = Keyword::with('website')->findOrFail($keywordId);
        abort_unless($keyword->website && $keyword->website->user_id === $request->user()->id, 403, 'You do not own this keyword.');

        $rankings = KeywordRanking::query()
            ->where('keyword_id', $keyword->id)
            ->orderBy('checked_at')
            ->get();

        return response()->json([
            'keyword' => $keyword->makeHidden('website'),
            'rankings' => $rankings,
        ]);
    }

    public function research(Request $request, int $id, KeywordIntelService $intel): JsonResponse
    {
        $this->ownedWebsite($request, $id);

        $validated = $request->validate([
            'seed' => ['required', 'string', 'max:255'],
            'country' => ['sometimes', 'string', 'max:8'],
            'language' => ['sometimes', 'string', 'max:16'],
            'live' => ['sometimes', 'boolean'],
        ]);

        $seed = strtolower(trim($validated['seed']));
        $country = strtoupper((string) ($validated['country'] ?? 'VN'));
        $language = strtolower((string) ($validated['language'] ?? 'vi'));

        if ($request->boolean('live')) {
            try {
                $liveResult = $intel->googleSuggest($validated['seed'], $country, $language, 25);

                return response()->json($liveResult);
            } catch (Throwable $e) {
                return response()->json([
                    'message' => 'Không thể truy vấn Google Suggest: '.$e->getMessage(),
                ], 502);
            }
        }

        $ideas = KeywordIdea::query()
            ->whereRaw('LOWER(seed_keyword) = ?', [$seed])
            ->where('country', $country)
            ->where('language', $language)
            ->orderByDesc('search_volume')
            ->get();

        return response()->json([
            'seed' => $validated['seed'],
            'country' => $country,
            'language' => $language,
            'source' => 'seed_database',
            'metrics_available' => true,
            'has_data' => $ideas->isNotEmpty(),
            'data' => $ideas,
        ]);
    }

    /**
     * Check live Google SERP rank for a tracked keyword via Serper.dev and persist history.
     */
    public function checkRank(Request $request, int $keywordId, KeywordIntelService $intel): JsonResponse
    {
        $keyword = Keyword::with('website')->findOrFail($keywordId);
        abort_unless(
            $keyword->website && $keyword->website->user_id === $request->user()->id,
            403,
            'You do not own this keyword.'
        );

        try {
            $serp = $intel->checkSerpRank(
                $keyword->keyword,
                $keyword->website->domain,
                $keyword->country,
                $keyword->language
            );
        } catch (DomainException $e) {
            return response()->json([
                'serp_configured' => false,
                'message' => $e->getMessage(),
            ], 503);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 502);
        }

        $previous = $keyword->current_position;
        $newPosition = is_int($serp['position'] ?? null) ? (int) $serp['position'] : null;

        $keyword->update([
            'previous_position' => $previous,
            'current_position' => $newPosition,
            'target_url' => $serp['matched_url'] ?? $keyword->target_url,
            'last_checked_at' => now(),
        ]);

        KeywordRanking::create([
            'keyword_id' => $keyword->id,
            'position' => $newPosition,
            'previous_position' => $previous,
            'ranking_url' => $serp['matched_url'] ?? $keyword->website->base_url,
            'checked_at' => now(),
        ]);

        return response()->json([
            'data' => $keyword->fresh(),
            'serp' => $serp,
        ]);
    }
}
