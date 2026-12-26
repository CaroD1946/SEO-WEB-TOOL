<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Keyword extends Model
{
    protected $fillable = [
        'website_id',
        'keyword',
        'country',
        'language',
        'device',
        'search_intent',
        'search_volume',
        'keyword_difficulty',
        'cpc',
        'target_url',
        'current_position',
        'previous_position',
        'last_checked_at',
    ];

    protected function casts(): array
    {
        return [
            'search_volume' => 'integer',
            'keyword_difficulty' => 'integer',
            'cpc' => 'float',
            'current_position' => 'integer',
            'previous_position' => 'integer',
            'last_checked_at' => 'datetime',
        ];
    }

    public function website(): BelongsTo
    {
        return $this->belongsTo(Website::class);
    }

    public function rankings(): HasMany
    {
        return $this->hasMany(KeywordRanking::class);
    }
}
