<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('keyword_ideas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('website_id')->nullable()->constrained('websites')->cascadeOnDelete();
            $table->string('seed_keyword', 255);
            $table->string('suggested_keyword', 255);
            $table->string('country', 8)->default('VN');
            $table->string('language', 16)->default('vi');
            $table->unsignedInteger('search_volume')->default(0);
            $table->unsignedTinyInteger('keyword_difficulty')->default(0);
            $table->decimal('cpc', 8, 2)->default(0);
            $table->string('competition', 32)->default('medium');
            $table->string('search_intent', 32)->default('informational');
            $table->string('source', 32)->default('seed_database');
            $table->timestamps();

            $table->index(['seed_keyword', 'country', 'language']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('keyword_ideas');
    }
};
