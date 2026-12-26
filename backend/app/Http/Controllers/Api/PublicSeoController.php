<?php

namespace App\Http\Controllers\Api;

use App\Rules\SafeExternalUrl;
use App\Services\KeywordIntelService;
use App\Services\PageSpeedService;
use App\Services\PythonEngineClient;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Throwable;

class PublicSeoController extends ApiController
{
    public function capabilities(KeywordIntelService $intel): JsonResponse
    {
        return response()->json([
            'pagespeed_ready' => trim((string) config('services.google_psi.api_key', '')) !== '',
            'google_suggest_ready' => true,
            'serp_rank_ready' => $intel->isSerpConfigured(),
            'python_engine_configured' => ! str_contains(
                (string) config('services.python_engine.url', ''),
                '127.0.0.1'
            ) || app()->environment('local', 'testing'),
        ]);
    }

    /**
     * Public instant Google SEO Checker (similar to seoreviewtools.com/google-seo-checker).
     */
    public function seoCheck(
        Request $request,
        PageSpeedService $psi,
        PythonEngineClient $pythonEngine
    ): JsonResponse {
        $validated = $request->validate([
            'url' => ['required', 'string', 'max:512', new SafeExternalUrl()],
            'target_keyword' => ['nullable', 'string', 'max:120'],
            'strategy' => ['sometimes', 'in:mobile,desktop'],
            'force_refresh' => ['sometimes', 'boolean'],
        ]);

        $url = trim($validated['url']);
        $strategy = (string) ($validated['strategy'] ?? 'mobile');
        $targetKeyword = isset($validated['target_keyword']) ? trim((string) $validated['target_keyword']) : null;

        try {
            $lighthouse = $psi->analyze($url, $strategy, (bool) ($validated['force_refresh'] ?? false));
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 502);
        }

        $onpage = null;
        $technical = null;
        $onpageNotice = null;

        try {
            $pyData = $pythonEngine->publicSeoCheck([
                'url' => $url,
                'target_keyword' => $targetKeyword ?: null,
            ]);
            $onpage = $pyData['onpage'] ?? null;
            $technical = $pyData['technical'] ?? null;
        } catch (Throwable $e) {
            $onpageNotice = 'Python SEO Engine hiện chưa bật trên server — đang hiển thị điểm và audit thật từ Google Lighthouse (PageSpeed Insights API v5).';
        }

        $lhSeoScore = (int) ($lighthouse['seo_score'] ?? 0);
        $pySeoScore = is_array($onpage) && isset($onpage['seo_score']) ? (int) $onpage['seo_score'] : null;
        $overallScore = $pySeoScore !== null
            ? (int) round(($lhSeoScore * 0.55) + ($pySeoScore * 0.45))
            : $lhSeoScore;

        $rating = $overallScore >= 90 ? 'Optimized' : ($overallScore >= 50 ? 'Needs Work' : 'Not Optimized');

        return response()->json([
            'url' => $url,
            'target_keyword' => $targetKeyword,
            'strategy' => $strategy,
            'overall_score' => $overallScore,
            'rating' => $rating,
            'lighthouse' => $lighthouse,
            'onpage' => $onpage,
            'technical' => $technical,
            'onpage_available' => $onpage !== null,
            'onpage_notice' => $onpageNotice,
            'checked_at' => now()->toIso8601String(),
        ]);
    }

    /**
     * Public real-time Google Autocomplete keyword suggest endpoint.
     */
    public function keywordSuggest(Request $request, KeywordIntelService $intel): JsonResponse
    {
        $validated = $request->validate([
            'seed' => ['required', 'string', 'min:2', 'max:120'],
            'country' => ['sometimes', 'string', 'max:8'],
            'language' => ['sometimes', 'string', 'max:8'],
            'limit' => ['sometimes', 'integer', 'min:5', 'max:50'],
        ]);

        try {
            $result = $intel->googleSuggest(
                $validated['seed'],
                (string) ($validated['country'] ?? 'VN'),
                (string) ($validated['language'] ?? 'vi'),
                (int) ($validated['limit'] ?? 25)
            );

            return response()->json($result);
        } catch (Throwable $e) {
            return response()->json([
                'message' => 'Không thể lấy dữ liệu Google Suggest: '.$e->getMessage(),
            ], 502);
        }
    }

    /**
     * Public real Google SERP rank check (powered by Serper.dev).
     */
    public function serpCheck(Request $request, KeywordIntelService $intel): JsonResponse
    {
        $validated = $request->validate([
            'keyword' => ['required', 'string', 'min:2', 'max:120'],
            'domain' => ['required', 'string', 'min:3', 'max:255'],
            'country' => ['sometimes', 'string', 'max:8'],
            'language' => ['sometimes', 'string', 'max:8'],
        ]);

        try {
            $result = $intel->checkSerpRank(
                $validated['keyword'],
                $validated['domain'],
                (string) ($validated['country'] ?? 'VN'),
                (string) ($validated['language'] ?? 'vi')
            );

            return response()->json($result);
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
    }

    /**
     * Public URL indexability & Google SERP `site:` check.
     */
    public function indexCheck(
        Request $request,
        KeywordIntelService $intel,
        PythonEngineClient $pythonEngine
    ): JsonResponse {
        $validated = $request->validate([
            'url' => ['required', 'string', 'max:512', new SafeExternalUrl()],
        ]);

        $url = trim($validated['url']);
        $technical = null;
        $httpCheck = null;

        try {
            $pyData = $pythonEngine->publicSeoCheck(['url' => $url]);
            $onpage = $pyData['onpage'] ?? [];
            $technical = [
                'http_status' => $onpage['http_status'] ?? null,
                'meta_robots' => $onpage['meta_robots'] ?? null,
                'canonical' => $onpage['canonical'] ?? null,
                'robots_txt' => $pyData['technical']['robots_txt'] ?? null,
                'sitemap_xml' => $pyData['technical']['sitemap_xml'] ?? null,
                'https' => $pyData['technical']['https'] ?? str_starts_with(strtolower($url), 'https://'),
                'source' => 'python_engine',
            ];
        } catch (Throwable) {
            // Lightweight SSRF-safe HTTP header + meta robots check when Python engine is offline.
            try {
                $resp = Http::withoutRedirecting()
                    ->timeout(10)
                    ->withHeaders(['User-Agent' => 'SEO-Web-Tool-Bot/1.0'])
                    ->get($url);

                $body = substr($resp->body(), 0, 20000);
                preg_match('/<meta[^>]+name=["\']robots["\'][^>]+content=["\']([^"\']*)["\']/i', $body, $mRobots);
                preg_match('/<link[^>]+rel=["\']canonical["\'][^>]+href=["\']([^"\']*)["\']/i', $body, $mCanon);

                $httpCheck = [
                    'http_status' => $resp->status(),
                    'x_robots_tag' => $resp->header('X-Robots-Tag') ?: null,
                    'meta_robots' => isset($mRobots[1]) ? strtolower(trim($mRobots[1])) : null,
                    'canonical' => isset($mCanon[1]) ? trim($mCanon[1]) : null,
                    'https' => str_starts_with(strtolower($url), 'https://'),
                    'source' => 'laravel_http',
                ];
            } catch (Throwable $e) {
                $httpCheck = [
                    'error' => $e->getMessage(),
                ];
            }
        }

        $googleSerp = $intel->checkPublicGoogleIndex($url);

        $indexabilitySignals = $technical ?? $httpCheck ?? [];
        $metaRobots = strtolower((string) ($indexabilitySignals['meta_robots'] ?? ''));
        $xRobots = strtolower((string) ($indexabilitySignals['x_robots_tag'] ?? ''));
        $robotsBlocked = ($technical['robots_txt']['allows_target'] ?? true) === false;
        $hasNoindex = str_contains($metaRobots, 'noindex') || str_contains($xRobots, 'noindex');
        $status = (int) ($indexabilitySignals['http_status'] ?? 0);

        $isIndexable = $status >= 200 && $status < 300 && ! $robotsBlocked && ! $hasNoindex;

        return response()->json([
            'url' => $url,
            'is_indexable' => $isIndexable,
            'blocked_reason' => $robotsBlocked
                ? 'Blocked by robots.txt'
                : ($hasNoindex ? 'Noindex directive found' : ($status >= 400 ? "HTTP {$status}" : null)),
            'signals' => $indexabilitySignals,
            'google_serp' => $googleSerp,
            'checked_at' => now()->toIso8601String(),
        ]);
    }

    /**
     * Real head-to-head competitor comparison powered by Google PSI v5 & Serper.dev.
     */
    public function competitorCompare(
        Request $request,
        PageSpeedService $psi,
        KeywordIntelService $intel
    ): JsonResponse {
        $validated = $request->validate([
            'your_url' => ['required', 'string', 'max:512', new SafeExternalUrl()],
            'competitor_url' => ['required', 'string', 'max:512', new SafeExternalUrl()],
            'keyword' => ['nullable', 'string', 'max:120'],
            'country' => ['sometimes', 'string', 'max:8'],
            'strategy' => ['sometimes', 'in:mobile,desktop'],
        ]);

        $yourUrl = trim($validated['your_url']);
        $competitorUrl = trim($validated['competitor_url']);
        $strategy = (string) ($validated['strategy'] ?? 'mobile');
        $keyword = isset($validated['keyword']) ? trim((string) $validated['keyword']) : '';
        $country = strtoupper((string) ($validated['country'] ?? 'VN'));
        $language = $country === 'VN' ? 'vi' : 'en';

        try {
            $yourPsi = $psi->analyze($yourUrl, $strategy);
            $compPsi = $psi->analyze($competitorUrl, $strategy);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 502);
        }

        $serpComparison = null;
        if ($keyword !== '' && $intel->isSerpConfigured()) {
            try {
                $yourHost = (string) (parse_url($yourUrl, PHP_URL_HOST) ?? $yourUrl);
                $compHost = (string) (parse_url($competitorUrl, PHP_URL_HOST) ?? $competitorUrl);

                $yourSerp = $intel->checkSerpRank($keyword, $yourHost, $country, $language);
                $compSerp = $intel->checkSerpRank($keyword, $compHost, $country, $language);

                $serpComparison = [
                    'keyword' => $keyword,
                    'country' => $country,
                    'your_position' => $yourSerp['position'],
                    'your_matched_url' => $yourSerp['matched_url'],
                    'competitor_position' => $compSerp['position'],
                    'competitor_matched_url' => $compSerp['matched_url'],
                    'top_results' => $yourSerp['top_results'],
                    'related_searches' => $yourSerp['related_searches'],
                ];
            } catch (Throwable $e) {
                $serpComparison = [
                    'keyword' => $keyword,
                    'error' => $e->getMessage(),
                    'top_results' => [],
                ];
            }
        }

        return response()->json([
            'strategy' => $strategy,
            'your_url' => $yourUrl,
            'competitor_url' => $competitorUrl,
            'your_lighthouse' => $yourPsi,
            'competitor_lighthouse' => $compPsi,
            'serp_comparison' => $serpComparison,
            'checked_at' => now()->toIso8601String(),
        ]);
    }
}
