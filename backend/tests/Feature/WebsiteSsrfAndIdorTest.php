<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Website;
use App\Rules\SafeExternalUrl;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WebsiteSsrfAndIdorTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        SafeExternalUrl::fakeDnsResolver(null);
        parent::tearDown();
    }

    public function test_user_can_crud_owned_website(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $create = $this->postJson('/api/websites', [
            'name' => 'Carod Library',
            'base_url' => 'https://carodlibrary.id.vn/',
            'description' => 'Primary project',
        ]);

        $create->assertCreated()
            ->assertJsonPath('data.domain', 'carodlibrary.id.vn')
            ->assertJsonPath('data.base_url', 'https://carodlibrary.id.vn');

        $websiteId = $create->json('data.id');

        $this->getJson('/api/websites')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->putJson("/api/websites/{$websiteId}", [
            'name' => 'Carod SEO',
            'status' => 'paused',
        ])->assertOk()->assertJsonPath('data.name', 'Carod SEO');

        $this->deleteJson("/api/websites/{$websiteId}")->assertOk();
        $this->assertDatabaseMissing('websites', ['id' => $websiteId]);
    }

    public function test_ssrf_urls_and_private_dns_resolutions_are_blocked(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $blockedUrls = [
            'http://127.0.0.1:8000',
            'http://localhost/admin',
            'http://169.254.169.254/latest/meta-data',
            'http://10.0.0.5',
            'http://192.168.1.10',
            'http://redis:6379',
            'ftp://example.com/file.txt',
        ];

        foreach ($blockedUrls as $url) {
            $this->postJson('/api/websites', [
                'name' => 'Evil Target',
                'base_url' => $url,
            ])->assertStatus(422);
        }

        SafeExternalUrl::fakeDnsResolver(fn (string $host): array => ['127.0.0.1']);

        $this->postJson('/api/websites', [
            'name' => 'DNS Rebind Target',
            'base_url' => 'https://rebind.example.com',
        ])->assertStatus(422);
    }

    public function test_idor_access_to_another_users_website_returns_403(): void
    {
        $owner = User::factory()->create();
        $attacker = User::factory()->create();

        $website = Website::create([
            'user_id' => $owner->id,
            'name' => 'Owner Site',
            'domain' => 'owner.example.com',
            'base_url' => 'https://owner.example.com',
            'status' => 'active',
        ]);

        Sanctum::actingAs($attacker);

        $this->getJson("/api/websites/{$website->id}")->assertForbidden();
        $this->putJson("/api/websites/{$website->id}", ['name' => 'Hijacked'])->assertForbidden();
        $this->deleteJson("/api/websites/{$website->id}")->assertForbidden();
    }
}
