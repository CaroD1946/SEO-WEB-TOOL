<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KeywordIdea extends Model
{
    protected $fillable = [
        'website_id',
        'seed_keyword',
        'suggested_keyword',
        'country',
        'language',
        'search_volume',
        'keyword_difficulty',
        'cpc',
        'competition',
        'search_intent',
        'source',
    ];

    protected function casts(): array
    {
        return [
            'search_volume' => 'integer',
            'keyword_difficulty' => 'integer',
            'cpc' => 'float',
        ];
    }

    public function website(): BelongsTo
    {
        return $this->belongsTo(Website::class);
    }
}
