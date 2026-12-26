<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class SafeExternalUrl implements ValidationRule
{
    /** @var (callable(string): list<string>)|null */
    protected static $dnsResolver = null;

    public static function fakeDnsResolver(?callable $resolver): void
    {
        self::$dnsResolver = $resolver;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || trim($value) === '') {
            $fail("The {$attribute} must be a valid external URL.");

            return;
        }

        if (! filter_var($value, FILTER_VALIDATE_URL)) {
            $fail("The {$attribute} must be a valid URL.");

            return;
        }

        $parts = parse_url($value);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower(trim((string) ($parts['host'] ?? ''), '[]'));

        if (! in_array($scheme, ['http', 'https'], true)) {
            $fail("The {$attribute} must use http or https protocol.");

            return;
        }

        if ($host === '' || self::isForbiddenHostname($host)) {
            $fail("The {$attribute} points to a disallowed internal or local host.");

            return;
        }

        if (filter_var($host, FILTER_VALIDATE_IP)) {
            if (! self::isPublicIp($host)) {
                $fail("The {$attribute} must not resolve to a private or reserved IP address.");
            }

            return;
        }

        // Reject single-label hostnames (e.g. "redis", "postgres", "intranet")
        if (! str_contains($host, '.')) {
            $fail("The {$attribute} must use a fully qualified public domain name.");

            return;
        }

        $resolvedIps = self::resolveIps($host);
        if ($resolvedIps === []) {
            if (! app()->runningUnitTests() || self::$dnsResolver !== null) {
                $fail("The {$attribute} host could not be resolved safely.");
            }

            return;
        }

        foreach ($resolvedIps as $ip) {
            if (! self::isPublicIp($ip)) {
                $fail("The {$attribute} resolves to a private or reserved IP address (SSRF blocked).");

                return;
            }
        }
    }

    protected static function isForbiddenHostname(string $host): bool
    {
        if (in_array($host, ['localhost', 'localhost.localdomain', 'ip6-localhost'], true)) {
            return true;
        }

        foreach (['.localhost', '.local', '.internal', '.arpa', '.localdomain'] as $suffix) {
            if (str_ends_with($host, $suffix)) {
                return true;
            }
        }

        return false;
    }

    protected static function isPublicIp(string $ip): bool
    {
        return filter_var(
            $ip,
            FILTER_VALIDATE_IP,
            FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
        ) !== false;
    }

    /**
     * @return list<string>
     */
    protected static function resolveIps(string $host): array
    {
        if (self::$dnsResolver !== null) {
            return array_values(array_filter((self::$dnsResolver)($host), 'is_string'));
        }

        $ips = @gethostbynamel($host);

        return is_array($ips) ? array_values($ips) : [];
    }
}
