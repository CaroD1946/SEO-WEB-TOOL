<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IndexCheck extends Model
{
    protected $fillable = [
        'website_id',
        'checked_url',
        'url_hash',
        'verdict',
        'coverage_state',
        'indexing_state',
        'robots_txt_state',
        'page_fetch_state',
        'http_status',
        'last_crawl_time',
        'issue_detail',
        'raw_payload',
        'checked_date',
    ];

    protected function casts(): array
    {
        return [
            'http_status' => 'integer',
            'last_crawl_time' => 'datetime',
            'raw_payload' => 'array',
            'checked_date' => 'date',
        ];
    }

    public function website(): BelongsTo
    {
        return $this->belongsTo(Website::class);
    }
}
