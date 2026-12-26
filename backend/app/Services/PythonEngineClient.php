<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class PythonEngineClient
{
    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function analyzeContent(array $payload): array
    {
        return $this->post('/internal/content-audit', $payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function crawlTechnical(array $payload): array
    {
        return $this->post('/internal/technical-audit', $payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function publicSeoCheck(array $payload): array
    {
        return $this->post('/internal/public-seo-check', $payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    protected function post(string $path, array $payload): array
    {
        $baseUrl = (string) config('services.python_engine.url');
        $secret = (string) config('services.python_engine.secret');
        $timeout = (int) config('services.python_engine.timeout', 60);

        $headers = ['Accept' => 'application/json'];
        if ($secret !== '') {
            $headers['X-Internal-Secret'] = $secret;
        }

        $response = Http::withHeaders($headers)
            ->timeout($timeout)
            ->post("{$baseUrl}{$path}", $payload);

        if ($response->failed()) {
            throw new RuntimeException("Python SEO Engine error ({$response->status()}): ".$response->body());
        }

        return $response->json() ?? [];
    }
}
