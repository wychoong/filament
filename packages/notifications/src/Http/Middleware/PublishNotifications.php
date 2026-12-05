<?php

namespace Filament\Notifications\Http\Middleware;

use Closure;
use Filament\Notifications\NotificationMailbox;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PublishNotifications
{
    /**
     * Front-end drivers whose responses carry notifications in their own way (such as a Livewire update response),
     * keyed by driver name. Each is called with the request, the response and the mailbox, and returns `true` when
     * it published the mailbox's pending notifications itself.
     *
     * @var array<string, callable(Request, Response, NotificationMailbox): bool>
     */
    protected static array $publishers = [];

    /**
     * @param  ?callable(Request, Response, NotificationMailbox): bool  $publisher
     */
    public static function publishUsing(string $driver, ?callable $publisher): void
    {
        if ($publisher === null) {
            unset(static::$publishers[$driver]);

            return;
        }

        static::$publishers[$driver] = $publisher;
    }

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $mailbox = app(NotificationMailbox::class);

        foreach (static::$publishers as $publisher) {
            if ($publisher($request, $response, $mailbox)) {
                return $response;
            }
        }

        if ($mailbox->hasPendingNotifications()) {
            // Publish before releasing redirects, using the final session scope.
            $mailbox->flush();
        }

        return $response;
    }
}
