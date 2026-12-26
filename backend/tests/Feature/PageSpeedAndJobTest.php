<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Website;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PageSpeedAndJobTest extends TestCase
{
    use RefreshDatabase;

    public function test_pagespeed_job_runs_normalizes_cwv_and_uses_cache(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $website = Website::create([
            'user_id' => $user->id,
            'name' => 'Carod',
            'domain' => 'carodlibrary.id.vn',
            'base_url' => 'https://carodlibrary.id.vn',
            'status' => 'active',
        ]);

        Http::fake([
            'https://www.googleapis.com/pagespeedonline/v5/runPagespeed*' => Http::response([
                'lighthouseResult' => [
                    'lighthouseVersion' => '12.0.0',
                    'fetchTime' => '2026-12-26T03:00:00.000Z',
                    'finalUrl' => 'https://carodlibrary.id.vn/',
                    'categories' => [
                        'performance' => ['score' => 0.91],
                        'accessibility' => ['score' => 0.96],
                        'best-practices' => ['score' => 0.92],
                        'seo' => ['score' => 0.98],
                    ],
                    'audits' => [
                        'largest-contentful-paint' => ['numericValue' => 1850.5],
                        'interaction-to-next-paint' => ['numericValue' => 110.0],
                        'cumulative-layout-shift' => ['numericValue' => 0.032],
                        'first-contentful-paint' => ['numericValue' => 920.0],
                        'server-response-time' => ['numericValue' => 240.0],
                        'unused-javascript' => [
                            'title' => 'Reduce unused JavaScript',
                            'description' => 'Remove dead code.',
                            'score' => 0.5,
                            'details' => [
                                'type' => 'opportunity',
                                'overallSavingsMs' => 450,
                                'overallSavingsBytes' => 84000,
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        Sanctum::actingAs($user);

        $dispatch = $this->postJson("/api/websites/{$website->id}/pagespeed", [
            'strategy' => 'mobile',
        ]);

        $dispatch->assertStatus(202)->assertJsonStructure(['job_id', 'status']);
        $jobId = $dispatch->json('job_id');

        $this->getJson("/api/jobs/{$jobId}")
            ->assertOk()
            ->assertJsonPath('status', 'completed')
            ->assertJsonPath('progress_pct', 100)
            ->assertJsonPath('result_summary.performance_score', 91);

        $this->getJson("/api/websites/{$website->id}/pagespeed?strategy=mobile")
            ->assertOk()
            ->assertJsonPath('latest.performance_score', 91)
            ->assertJsonPath('latest.seo_score', 98)
            ->assertJsonPath('latest.lcp_ms', 1850.5)
            ->assertJsonPath('latest.opportunities.0.id', 'unused-javascript');

        // Second request without force_refresh hits cache (total HTTP calls stay 1)
        $this->postJson("/api/websites/{$website->id}/pagespeed", [
            'strategy' => 'mobile',
        ])->assertStatus(202);

        Http::assertSentCount(1);

        // Other user cannot inspect this job
        Sanctum::actingAs($otherUser);
        $this->getJson("/api/jobs/{$jobId}")->assertForbidden();
    }
}
