<?php

namespace Tests\Feature;

use App\Models\Keyword;
use App\Models\KeywordIdea;
use App\Models\User;
use App\Models\Website;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuditAndKeywordTest extends TestCase
{
    use RefreshDatabase;

    public function test_content_and_technical_audits_call_python_engine_with_secret(): void
    {
        config(['services.python_engine.secret' => 'test-secret-key']);

        $user = User::factory()->create();
        $website = Website::create([
            'user_id' => $user->id,
            'name' => 'Carod',
            'domain' => 'carodlibrary.id.vn',
            'base_url' => 'https://carodlibrary.id.vn',
            'status' => 'active',
        ]);

        Http::fake([
            '*/internal/content-audit' => Http::response([
                'title' => 'Carod SEO Guide',
                'meta_description' => 'Complete guide',
                'h1' => 'Carod SEO Guide',
                'word_count' => 850,
                'seo_score' => 88,
                'issues' => [['severity' => 'warning', 'message' => 'Short meta description']],
            ], 200),
            '*/internal/technical-audit' => Http::response([
                'summary' => ['seo_score' => 84],
                'pages' => [
                    [
                        'url' => 'https://carodlibrary.id.vn/',
                        'http_status' => 200,
                        'title' => 'Home',
                        'meta_description' => 'Home desc',
                        'h1' => 'Welcome',
                        'word_count' => 420,
                        'seo_score' => 84,
                        'issues_count' => 1,
                        'is_indexable' => true,
                    ],
                ],
                'broken_links' => [
                    [
                        'source_url' => 'https://carodlibrary.id.vn/',
                        'target_url' => 'https://carodlibrary.id.vn/missing',
                        'http_status' => 404,
                        'link_type' => 'internal',
                        'issue_type' => 'broken_link',
                        'severity' => 'critical',
                    ],
                ],
            ], 200),
        ]);

        Sanctum::actingAs($user);

        $this->postJson("/api/websites/{$website->id}/content-audit", [
            'input_type' => 'html',
            'html_content' => '<h1>Hello</h1><p>World</p>',
            'target_keyword' => 'seo',
        ])->assertStatus(202);

        $this->postJson("/api/websites/{$website->id}/technical-audit", [
            'max_pages' => 20,
        ])->assertStatus(202);

        Http::assertSent(fn ($request) => $request->hasHeader('X-Internal-Secret', 'test-secret-key'));

        $this->getJson("/api/websites/{$website->id}/technical-audit")
            ->assertOk()
            ->assertJsonPath('summary.broken_links_count', 1)
            ->assertJsonPath('summary.critical_issues', 1);
    }

    public function test_keywords_research_overview_and_reports_endpoints(): void
    {
        $user = User::factory()->create();
        $website = Website::create([
            'user_id' => $user->id,
            'name' => 'Carod',
            'domain' => 'carodlibrary.id.vn',
            'base_url' => 'https://carodlibrary.id.vn',
            'seo_score' => 85,
            'status' => 'active',
        ]);

        KeywordIdea::create([
            'website_id' => $website->id,
            'seed_keyword' => 'seo website',
            'suggested_keyword' => 'dich vu seo website',
            'country' => 'VN',
            'language' => 'vi',
            'search_volume' => 1900,
            'keyword_difficulty' => 45,
            'cpc' => 1.25,
            'competition' => 'high',
            'search_intent' => 'commercial',
            'source' => 'seed_database',
        ]);

        Sanctum::actingAs($user);

        $kw = $this->postJson("/api/websites/{$website->id}/keywords", [
            'keyword' => 'seo website',
            'country' => 'VN',
            'device' => 'desktop',
            'search_volume' => 1800,
            'keyword_difficulty' => 40,
            'current_position' => 7,
        ])->assertCreated();

        $keywordId = $kw->json('data.id');

        $this->getJson("/api/websites/{$website->id}/keywords")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->getJson("/api/keywords/{$keywordId}/rankings")
            ->assertOk()
            ->assertJsonCount(1, 'rankings');

        $this->getJson("/api/websites/{$website->id}/keyword-research?seed=seo+website&country=VN&language=vi")
            ->assertOk()
            ->assertJsonPath('has_data', true)
            ->assertJsonCount(1, 'data');

        $this->getJson("/api/websites/{$website->id}/keyword-research?seed=unknown+kw&country=VN&language=vi")
            ->assertOk()
            ->assertJsonPath('has_data', false)
            ->assertJsonCount(0, 'data');

        $this->getJson("/api/websites/{$website->id}/overview?range=30d")
            ->assertOk()
            ->assertJsonPath('kpis.total_keywords', 1)
            ->assertJsonPath('kpis.average_position', 7);

        $this->getJson("/api/websites/{$website->id}/reports?type=overview")
            ->assertOk()
            ->assertJsonPath('report_type', 'overview')
            ->assertJsonPath('data.keywords_count', 1);

        $this->deleteJson("/api/keywords/{$keywordId}")->assertOk();
    }

    public function test_database_seeder_populates_keyword_ideas_idempotently(): void
    {
        $this->seed();
        $this->seed();

        $this->assertDatabaseHas('keyword_ideas', [
            'seed_keyword' => 'seo',
            'suggested_keyword' => 'dich vu seo website',
            'source' => 'seed_database',
        ]);
        $this->assertDatabaseCount('keyword_ideas', 7);
    }

    public function test_laravel_jobs_normalize_python_seo_engine_response_shapes(): void
    {
        config(['services.python_engine.secret' => 'test-secret-key']);

        $user = User::factory()->create();
        $website = Website::create([
            'user_id' => $user->id,
            'name' => 'Carod',
            'domain' => 'carodlibrary.id.vn',
            'base_url' => 'https://carodlibrary.id.vn',
            'status' => 'active',
        ]);

        Http::fake([
            '*/internal/content-audit' => Http::response([
                'url' => 'https://carodlibrary.id.vn/guide',
                'seo_score' => 86,
                'title' => ['text' => 'Python Nested Title', 'length' => 19],
                'meta_description' => ['text' => 'Python nested meta description.', 'length' => 31],
                'headings' => ['h1' => ['Main Heading H1'], 'h2' => []],
                'canonical' => 'https://carodlibrary.id.vn/guide',
                'word_count' => 620,
                'issues' => [['code' => 'IMG_ALT', 'severity' => 'warning', 'message' => 'Missing alt']],
            ], 200),
            '*/internal/technical-audit' => Http::response([
                'pages' => [
                    [
                        'url' => 'https://carodlibrary.id.vn/',
                        'status_code' => 200,
                        'title' => 'Carod Home',
                        'canonical' => 'https://carodlibrary.id.vn/',
                        'meta_robots' => 'index,follow',
                    ],
                ],
                'broken_links' => [
                    [
                        'url' => 'https://carodlibrary.id.vn/dead',
                        'status_code' => 404,
                        'reason' => 'HTTP 404',
                        'depth' => 1,
                    ],
                ],
                'technical_checks' => ['https' => true],
            ], 200),
        ]);

        Sanctum::actingAs($user);

        $contentJob = $this->postJson("/api/websites/{$website->id}/content-audit", [
            'input_type' => 'url',
            'target_url' => 'https://carodlibrary.id.vn/guide',
        ])->assertStatus(202)->json('job_id');

        $this->getJson("/api/jobs/{$contentJob}")
            ->assertOk()
            ->assertJsonPath('status', 'completed');

        $this->assertDatabaseHas('crawled_pages', [
            'website_id' => $website->id,
            'url' => 'https://carodlibrary.id.vn/guide',
            'title' => 'Python Nested Title',
            'h1' => 'Main Heading H1',
        ]);

        $techJob = $this->postJson("/api/websites/{$website->id}/technical-audit", [
            'max_pages' => 10,
        ])->assertStatus(202)->json('job_id');

        $this->getJson("/api/jobs/{$techJob}")
            ->assertOk()
            ->assertJsonPath('status', 'completed');

        $this->assertDatabaseHas('broken_links', [
            'website_id' => $website->id,
            'target_url' => 'https://carodlibrary.id.vn/dead',
            'http_status' => 404,
            'issue_type' => 'HTTP 404',
        ]);
    }

    public function test_public_seo_check_suggest_and_live_serp_rank_check(): void
    {
        config([
            'services.serp.api_key' => 'serper-secret',
            'services.serp.api_url' => 'https://google.serper.dev/search',
        ]);

        Http::fake([
            'https://www.googleapis.com/pagespeedonline/v5/runPagespeed*' => Http::response([
                'lighthouseResult' => [
                    'lighthouseVersion' => '12.0.0',
                    'finalUrl' => 'https://carodlibrary.id.vn/',
                    'categories' => [
                        'performance' => ['score' => 0.91],
                        'accessibility' => ['score' => 0.95],
                        'best-practices' => ['score' => 0.92],
                        'seo' => [
                            'score' => 0.92,
                            'auditRefs' => [
                                ['id' => 'document-title'],
                                ['id' => 'meta-description'],
                            ],
                        ],
                    ],
                    'audits' => [
                        'document-title' => ['title' => 'Document has a <title> element', 'score' => 1],
                        'meta-description' => ['title' => 'Document has a meta description', 'score' => 0],
                        'largest-contentful-paint' => ['numericValue' => 1850],
                        'cumulative-layout-shift' => ['numericValue' => 0.02],
                        'first-contentful-paint' => ['numericValue' => 920],
                        'server-response-time' => ['numericValue' => 180],
                    ],
                ],
            ], 200),
            '*/internal/public-seo-check' => Http::response([
                'onpage' => ['seo_score' => 90, 'word_count' => 540, 'issues' => []],
                'technical' => ['https' => true, 'robots_txt' => ['exists' => true, 'allows_target' => true]],
            ], 200),
            'https://suggestqueries.google.com/complete/search*' => Http::response([
                'seo',
                ['seo website', 'dich vu seo'],
            ], 200),
            'https://google.serper.dev/search' => Http::response([
                'organic' => [
                    ['position' => 1, 'title' => 'Other', 'link' => 'https://other.example/a', 'snippet' => 's'],
                    ['position' => 3, 'title' => 'Carod', 'link' => 'https://www.carodlibrary.id.vn/seo', 'snippet' => 'match'],
                ],
                'relatedSearches' => [['query' => 'seo google']],
            ], 200),
        ]);

        // Public endpoints require no login
        $this->postJson('/api/public/seo-check', [
            'url' => 'http://127.0.0.1/secret',
        ])->assertStatus(422);

        $this->postJson('/api/public/seo-check', [
            'url' => 'https://carodlibrary.id.vn',
            'target_keyword' => 'seo',
        ])
            ->assertOk()
            ->assertJsonPath('rating', 'Optimized')
            ->assertJsonPath('onpage_available', true)
            ->assertJsonPath('lighthouse.diagnostics.seo_audits.0.status', 'pass')
            ->assertJsonPath('lighthouse.diagnostics.seo_audits.1.status', 'fail');

        $this->postJson('/api/public/keyword-suggest', [
            'seed' => 'seo',
            'country' => 'VN',
            'language' => 'vi',
        ])
            ->assertOk()
            ->assertJsonPath('source', 'google_suggest')
            ->assertJsonPath('metrics_available', false);

        $this->postJson('/api/public/serp-check', [
            'keyword' => 'seo website',
            'domain' => 'carodlibrary.id.vn',
        ])
            ->assertOk()
            ->assertJsonPath('position', 3)
            ->assertJsonPath('in_top_100', true);

        $this->postJson('/api/public/competitor-compare', [
            'your_url' => 'https://carodlibrary.id.vn',
            'competitor_url' => 'https://other.example',
            'keyword' => 'seo website',
            'strategy' => 'mobile',
        ])
            ->assertOk()
            ->assertJsonPath('your_lighthouse.seo_score', 92)
            ->assertJsonPath('serp_comparison.your_position', 3)
            ->assertJsonPath('serp_comparison.competitor_position', 1);

        // Authenticated tracked keyword live rank check saves history
        $user = User::factory()->create();
        $website = Website::create([
            'user_id' => $user->id,
            'name' => 'Carod',
            'domain' => 'carodlibrary.id.vn',
            'base_url' => 'https://carodlibrary.id.vn',
            'status' => 'active',
        ]);
        $kw = Keyword::create([
            'website_id' => $website->id,
            'keyword' => 'seo website',
            'country' => 'VN',
            'language' => 'vi',
            'device' => 'desktop',
            'search_intent' => 'commercial',
            'current_position' => 8,
        ]);

        Sanctum::actingAs($user);
        $this->postJson("/api/keywords/{$kw->id}/check-rank")
            ->assertOk()
            ->assertJsonPath('data.current_position', 3)
            ->assertJsonPath('data.previous_position', 8);

        $this->assertDatabaseHas('keyword_rankings', [
            'keyword_id' => $kw->id,
            'position' => 3,
            'previous_position' => 8,
        ]);

        // Missing SERP_API_KEY must return 503 cleanly
        config(['services.serp.api_key' => '']);
        $this->postJson('/api/public/serp-check', [
            'keyword' => 'seo website',
            'domain' => 'carodlibrary.id.vn',
        ])->assertStatus(503)->assertJsonPath('serp_configured', false);
    }
}
