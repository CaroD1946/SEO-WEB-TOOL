<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('index_checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('website_id')->constrained('websites')->cascadeOnDelete();
            $table->text('checked_url');
            $table->string('url_hash', 64);
            $table->string('verdict', 64);
            $table->string('coverage_state', 255)->nullable();
            $table->string('indexing_state', 128)->nullable();
            $table->string('robots_txt_state', 128)->nullable();
            $table->string('page_fetch_state', 128)->nullable();
            $table->unsignedSmallInteger('http_status')->nullable();
            $table->timestamp('last_crawl_time')->nullable();
            $table->text('issue_detail')->nullable();
            $table->jsonb('raw_payload')->nullable();
            $table->date('checked_date');
            $table->timestamps();

            $table->index(['website_id', 'checked_date']);
            $table->index(['website_id', 'url_hash']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('index_checks');
    }
};
