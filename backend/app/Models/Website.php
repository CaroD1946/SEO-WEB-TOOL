<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Website extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'name',
        'domain',
        'base_url',
        'description',
        'seo_score',
        'total_pages',
        'indexed_pages',
        'last_audit_at',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'seo_score' => 'integer',
            'total_pages' => 'integer',
            'indexed_pages' => 'integer',
            'last_audit_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function auditJobs(): HasMany
    {
        return $this->hasMany(AuditJob::class);
    }

    public function crawledPages(): HasMany
    {
        return $this->hasMany(CrawledPage::class);
    }

    public function brokenLinks(): HasMany
    {
        return $this->hasMany(BrokenLink::class);
    }

    public function pageSpeedReports(): HasMany
    {
        return $this->hasMany(PageSpeedReport::class);
    }

    public function indexChecks(): HasMany
    {
        return $this->hasMany(IndexCheck::class);
    }

    public function keywords(): HasMany
    {
        return $this->hasMany(Keyword::class);
    }

    public function auditSchedules(): HasMany
    {
        return $this->hasMany(AuditSchedule::class);
    }
}
