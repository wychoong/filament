<?php

namespace Filament\Tests\Inertia;

use Filament\Inertia\Http\Controllers\PageController;
use Illuminate\Testing\TestResponse;

/**
 * The requests the React front end sends to open and run actions, for tests.
 */
class ActionRequests
{
    /**
     * Opens an action's modal as the browser does: an Inertia partial reload (`GET`) of the `actions`,
     * `filament` and `errors` props, with the action identified by `_action` as JSON in the query string.
     *
     * @param  array<string, mixed>  $action
     * @param  array<string, mixed>  $query  other fields, such as `_selectedTableRecords`, sent as JSON
     */
    public static function open(string $url, array $action, array $query = [], string $component = 'filament-panels::pages.page'): TestResponse
    {
        $parameters = array_map(
            fn (mixed $value): string => json_encode($value),
            ['_action' => $action, ...$query],
        );

        return test()->get($url . (str_contains($url, '?') ? '&' : '?') . http_build_query($parameters), [
            PageController::ENDPOINT_HEADER => 'action',
            'X-Inertia' => 'true',
            'X-Inertia-Partial-Component' => $component,
            'X-Inertia-Partial-Data' => 'actions,filament,errors',
        ]);
    }

    /**
     * Runs an action as the browser does: an Inertia `POST` to the page URL with the action identified by
     * `_action`, including its modal's form data.
     *
     * @param  array<string, mixed>  $action
     * @param  array<string, mixed>  $data  other fields, such as `_state`, `_arguments` or `_selectedTableRecords`
     */
    public static function run(string $url, array $action, array $data = []): TestResponse
    {
        return test()->post($url, [
            '_state' => [],
            '_action' => $action,
            ...$data,
        ], [PageController::ENDPOINT_HEADER => 'action']);
    }
}
