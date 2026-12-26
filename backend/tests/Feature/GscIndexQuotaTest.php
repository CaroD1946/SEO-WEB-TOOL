<?php

namespace Tests\Feature;

use App\Models\IndexCheck;
use App\Models\OAuthConnection;
use App\Models\User;
use App\Models\Website;
use App\Services\GscInspectionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GscIndexQuotaTest extends TestCase
{
    use RefreshDatabase;

    public function test_gsc_oauth_flow_and_url_inspection_persists_results(): void
    {
        $user = User::factory()->create();
        $website = Website::create([
            'user_id' => $user->id,
            'name' => 'Carod',
            'domain' => 'carodlibrary.id.vn',
            'base_url' => 'https://carodlibrary.id.vn',
            'status' => 'active',
        ]);

        Sanctum::actingAs($user);

        $redirectRes = $this->getJson('/api/auth/gsc/redirect')->assertOk();
        $authUrl = $redirectRes->json('auth_url');
        parse_str((string) parse_url($authUrl, PHP_URL_QUERY), $query);

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'ya29.fake-access-token',
                'refresh_token' => '1//fake-refresh-token',
                'expires_in' => 3600,
                'scope' => 'https://www.googleapis.com/auth/webmasters.readonly',
            ], 200),
            'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect' => Http::response([
                'inspectionResult' => [
                    'indexStatusResult' => [
                        'verdict' => 'PASS',
                        'coverageState' => 'Submitted and indexed',
                        'indexingState' => 'INDEXING_ALLOWED',
                        'robotsTxtState' => 'ALLOWED',
                        'pageFetchState' => 'SUCCESSFUL',
                        'lastCrawlTime' => '2026-12-25T10:00:00Z',
                    ],
                ],
            ], 200),
        ]);

        $this->getJson('/api/auth/gsc/callback?code=auth-code-123&state='.$query['state'])
            ->assertOk()
            ->assertJsonPath('provider', 'google_search_console');

        $this->postJson("/api/websites/{$website->id}/index-checks", [
            'urls' => ['https://carodlibrary.id.vn/'],
        ])
            ->assertOk()
            ->assertJsonPath('results.0.verdict', 'Indexed')
            ->assertJsonPath('daily_quota_remaining', 1999);

        $this->getJson("/api/websites/{$website->id}/index-checks")
            ->assertOk()
            ->assertJsonPath('summary.indexed', 1)
            ->assertJsonPath('summary.daily_quota_remaining', 1999);
    }

    public function test_gsc_daily_quota_guard_returns_429_when_exceeded(): void
    {
        $user = User::factory()->create();
        $website = Website::create([
            'user_id' => $user->id,
            'name' => 'Quota Site',
            'domain' => 'quota.example.com',
            'base_url' => 'https://quota.example.com',
            'status' => 'active',
        ]);

        OAuthConnection::create([
            'user_id' => $user->id,
            'provider' => 'google_search_console',
            'access_token' => 'ya29.valid',
            'refresh_token' => '1//refresh',
            'expires_at' => now()->addHour(),
        ]);

        $rows = [];
        $today = now()->toDateString();
        for ($i = 0; $i < GscInspectionService::DAILY_SITE_QUOTA; $i++) {
            $rows[] = [
                'website_id' => $website->id,
                'checked_url' => "https://quota.example.com/page-{$i}",
                'url_hash' => hash('sha256', "https://quota.example.com/page-{$i}"),
                'verdict' => 'Indexed',
                'checked_date' => $today,
                'created_at' => now(),
                'updated_at' => now(),
            ];
        }
        foreach (array_chunk($rows, 500) as $chunk) {
            IndexCheck::insert($chunk);
        }

        Sanctum::actingAs($user);

        $this->postJson("/api/websites/{$website->id}/index-checks", [
            'urls' => ['https://quota.example.com/overflow'],
        ])
            ->assertStatus(429)
            ->assertJsonPath('daily_quota_remaining', 0)
            ->assertJsonPath('daily_limit', GscInspectionService::DAILY_SITE_QUOTA);
    }
}
