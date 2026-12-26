<?php

namespace Database\Seeders;

use App\Models\KeywordIdea;
use Illuminate\Database\Seeder;

class KeywordIdeaSeeder extends Seeder
{
    public function run(): void
    {
        $seeds = [
            [
                'seed_keyword' => 'seo',
                'suggested_keyword' => 'dich vu seo website',
                'country' => 'VN',
                'language' => 'vi',
                'search_volume' => 2900,
                'keyword_difficulty' => 58,
                'cpc' => 1.85,
                'competition' => 'high',
                'search_intent' => 'commercial',
            ],
            [
                'seed_keyword' => 'seo',
                'suggested_keyword' => 'kiem tra seo website online',
                'country' => 'VN',
                'language' => 'vi',
                'search_volume' => 1600,
                'keyword_difficulty' => 34,
                'cpc' => 0.75,
                'competition' => 'medium',
                'search_intent' => 'transactional',
            ],
            [
                'seed_keyword' => 'seo',
                'suggested_keyword' => 'huong dan toi uu seo onpage',
                'country' => 'VN',
                'language' => 'vi',
                'search_volume' => 2400,
                'keyword_difficulty' => 41,
                'cpc' => 0.45,
                'competition' => 'low',
                'search_intent' => 'informational',
            ],
            [
                'seed_keyword' => 'seo website',
                'suggested_keyword' => 'cong cu kiem tra thu hang tu khoa',
                'country' => 'VN',
                'language' => 'vi',
                'search_volume' => 1800,
                'keyword_difficulty' => 39,
                'cpc' => 0.90,
                'competition' => 'medium',
                'search_intent' => 'commercial',
            ],
            [
                'seed_keyword' => 'seo website',
                'suggested_keyword' => 'kiem tra index website google',
                'country' => 'VN',
                'language' => 'vi',
                'search_volume' => 1300,
                'keyword_difficulty' => 28,
                'cpc' => 0.40,
                'competition' => 'low',
                'search_intent' => 'informational',
            ],
            [
                'seed_keyword' => 'web development',
                'suggested_keyword' => 'laravel react fullstack tutorial',
                'country' => 'US',
                'language' => 'en',
                'search_volume' => 3200,
                'keyword_difficulty' => 46,
                'cpc' => 2.10,
                'competition' => 'medium',
                'search_intent' => 'informational',
            ],
            [
                'seed_keyword' => 'web development',
                'suggested_keyword' => 'technical seo checklist for react',
                'country' => 'US',
                'language' => 'en',
                'search_volume' => 1400,
                'keyword_difficulty' => 37,
                'cpc' => 1.65,
                'competition' => 'medium',
                'search_intent' => 'informational',
            ],
        ];

        foreach ($seeds as $item) {
            KeywordIdea::updateOrCreate(
                [
                    'seed_keyword' => $item['seed_keyword'],
                    'suggested_keyword' => $item['suggested_keyword'],
                    'country' => $item['country'],
                    'language' => $item['language'],
                ],
                array_merge($item, [
                    'website_id' => null,
                    'source' => 'seed_database',
                ])
            );
        }
    }
}
