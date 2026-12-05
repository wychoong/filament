<?php

namespace Filament\Livewire\Notifications;

use Filament\Notifications\NotificationMailbox;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Livewire\Livewire;
use Symfony\Component\HttpFoundation\Response;

/**
 * Publishes the notifications sent during a Livewire update request as a batch named in the response, so the
 * notifications component on the page pulls them after the update is applied.
 */
class PublishesLivewireNotifications
{
    public function __invoke(Request $request, Response $response, NotificationMailbox $mailbox): bool
    {
        if (! Livewire::isLivewireRequest()) {
            return false;
        }

        $payload = ($response instanceof JsonResponse) ? $response->getData() : json_decode($response->getContent() ?: '');
        $isLivewireResponse = is_object($payload) && is_array($payload->components ?? null);

        if (! $isLivewireResponse) {
            return false;
        }

        $batch = $mailbox->hasPendingNotifications() ? bin2hex(random_bytes(20)) : null;

        if ($batch !== null) {
            // Publish before releasing redirects, using the final session scope.
            $mailbox->flush($batch);

            $payload->filamentNotificationBatch = $batch;

            // Streaming may have already sent headers, so retain it in JSON too.
            $response->headers->set('X-Filament-Notifications', $batch);

            if (collect($payload->components)->contains(static fn (object $component): bool => filled($component->effects->redirect ?? null))) {
                $response->headers->set('X-Filament-Notifications-Redirect', 'true');
            }
        }

        if (($batch !== null) || $mailbox->hasPublishedNotifications()) {
            $payload->filamentNotifications = true;

            if ($response instanceof JsonResponse) {
                $response->setData($payload);
            } else {
                $response->setContent(json_encode($payload));
            }
        }

        return true;
    }
}
