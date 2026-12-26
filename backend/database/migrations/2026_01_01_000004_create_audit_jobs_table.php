<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_jobs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('website_id')->constrained('websites')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('job_type', 64);
            $table->string('status', 32)->default('queued');
            $table->unsignedTinyInteger('progress_pct')->default(0);
            $table->jsonb('payload')->nullable();
            $table->jsonb('result_summary')->nullable();
            $table->text('error_log')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('finished_at')->nullable();
            $table->timestamps();

            $table->index(['website_id', 'job_type', 'status']);
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_jobs');
    }
};
