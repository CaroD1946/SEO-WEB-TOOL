<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CrawledPage extends Model
{
    protected $fillable = [
        'website_id',
        'audit_job_id',
        'url',
        'url_hash',
        'http_status',
        'title',
        'meta_description',
        'h1',
        'canonical_url',
        'word_count',
        'seo_score',
        'issues_count',
        'is_indexable',
        'load_time_ms',
        'audit_data',
        'crawled_at',
    ];

    protected function casts(): array
    {
        return [
            'http_status' => 'integer',
            'word_count' => 'integer',
            'seo_score' => 'integer',
            'issues_count' => 'integer',
            'is_indexable' => 'boolean',
            'load_time_ms' => 'integer',
            'audit_data' => 'array',
            'crawled_at' => 'datetime',
        ];
    }

    public function website(): BelongsTo
    {
        return $this->belongsTo(Website::class);
    }

    public function auditJob(): BelongsTo
    {
        return $this->belongsTo(AuditJob::class);
    }
}
