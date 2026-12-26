<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('keywords', function (Blueprint $table) {
            $table->id();
            $table->foreignId('website_id')->constrained('websites')->cascadeOnDelete();
            $table->string('keyword', 255);
            $table->string('country', 8)->default('VN');
            $table->string('language', 16)->default('vi');
            $table->string('device', 16)->default('desktop');
            $table->string('search_intent', 32)->default('informational');
            $table->unsignedInteger('search_volume')->default(0);
            $table->unsignedTinyInteger('keyword_difficulty')->default(0);
            $table->decimal('cpc', 8, 2)->default(0);
            $table->string('target_url', 512)->nullable();
            $table->unsignedSmallInteger('current_position')->nullable();
            $table->unsignedSmallInteger('previous_position')->nullable();
            $table->timestamp('last_checked_at')->nullable();
            $table->timestamps();

            $table->unique(['website_id', 'keyword', 'country', 'device']);
            $table->index(['website_id', 'search_intent']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('keywords');
    }
};
