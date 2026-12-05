<?php

namespace Filament\Tests\Fixtures\Inertia\Http;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Symfony\Component\HttpFoundation\Response;

/**
 * Pest Browser's HTTP server passes a request's raw body to Laravel without parsing multipart bodies (it has a
 * `@TODO files` there), so browser tests that upload files parse them here, as PHP would.
 */
class ParseMultipartBody
{
    public function handle(Request $request, Closure $next): Response
    {
        $contentType = (string) $request->headers->get('Content-Type');

        if (
            (! str_starts_with(strtolower($contentType), 'multipart/form-data')) ||
            count($request->files->all()) ||
            (! preg_match('/boundary=(?:"([^"]+)"|([^;]+))/i', $contentType, $matches))
        ) {
            return $next($request);
        }

        $boundary = $matches[1] ?: $matches[2];
        $parts = explode("--{$boundary}", (string) $request->getContent());

        foreach ($parts as $part) {
            if (! str_contains($part, "\r\n\r\n")) {
                continue;
            }

            [$rawHeaders, $body] = explode("\r\n\r\n", ltrim($part, "\r\n"), 2);
            $body = substr($body, 0, -2);

            if (! preg_match('/name="([^"]*)"/i', $rawHeaders, $nameMatch)) {
                continue;
            }

            if (preg_match('/filename="([^"]*)"/i', $rawHeaders, $fileMatch)) {
                preg_match('/Content-Type:\s*([^\r\n]+)/i', $rawHeaders, $typeMatch);

                $path = tempnam(sys_get_temp_dir(), 'pest-upload');
                file_put_contents($path, $body);

                $request->files->set($nameMatch[1], new UploadedFile($path, $fileMatch[1], $typeMatch[1] ?? null, test: true));

                continue;
            }

            $request->request->set($nameMatch[1], $body);
        }

        return $next($request);
    }
}
