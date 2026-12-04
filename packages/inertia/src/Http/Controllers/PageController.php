<?php

namespace Filament\Inertia\Http\Controllers;

use Filament\Actions\Action;
use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Serializers\PageSerializer;
use Filament\Notifications\NotificationMailbox;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Schema;
use Filament\Support\Hosts\HostContext;
use Illuminate\Contracts\Support\Responsable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Inertia\Support\Header;
use Symfony\Component\HttpFoundation\Response;

/**
 * Serves every request to a page of a panel that uses the Inertia driver.
 *
 * The page object is rebuilt from the route on each request (`mount()` re-resolves the record and
 * re-authorises), so nothing is trusted from the browser except the submitted form state.
 */
class PageController
{
    public const PAGE_ROUTE_PARAMETER = 'filamentPage';

    public const ENDPOINT_HEADER = 'X-Filament-Endpoint';

    public function __invoke(Request $request): Response | InertiaResponse
    {
        $route = $request->route();

        /** @var class-string $pageClass */
        $pageClass = $route->defaults[static::PAGE_ROUTE_PARAMETER];

        $parameters = Arr::except($route->parameters(), [static::PAGE_ROUTE_PARAMETER]);

        $page = app(HostLifecycle::class)->mount($pageClass, $parameters);

        if ($response = $this->getResponseFromHost($page)) {
            return $response;
        }

        if ($request->isMethod('GET') || $request->isMethod('HEAD')) {
            return $this->render($page);
        }

        return match ($request->header(static::ENDPOINT_HEADER, 'submit')) {
            'submit' => $this->submit($page, $request),
            'schema' => $this->refreshSchema($page, $request),
            'action' => $this->handleAction($page, $request),
            default => abort(400, 'Unknown Filament endpoint.'),
        };
    }

    protected function render(object $page): InertiaResponse
    {
        return Inertia::render($page->getView(), [
            'page' => fn (): array => app(PageSerializer::class)->serialize($page),
            'actions' => fn (): array => app(PageSerializer::class)->serializeMountedActions($page),
            'table' => fn (): ?array => app(PageSerializer::class)->serializeTable($page),
        ]);
    }

    /**
     * Mounts an action (`_operation: mount`, with `_action` holding its name, arguments and context) or
     * runs the action on top of the mounted stack (`_operation: call`, with optional `_arguments`).
     *
     * The browser keeps the stack of open modals and sends it back as `_mountedActions`, as a Livewire
     * component's `$mountedActions` property is sent. Filament resolves every entry again from the freshly
     * built page, with the same checks as in a Livewire request: the action must exist, be visible,
     * enabled and authorised, and a table record must be one the table's query returns. An entry that
     * fails them is dropped, so a hidden or disabled action can be neither opened nor run.
     *
     * The response is the page with the modals that are open afterwards (the `actions` prop), the
     * redirect the action asked for, or validation errors keyed by state path
     * (`mountedActions.0.data.title`). When the browser expected a modal to open and asked only for the
     * `actions` prop, but the action ran instead, the whole page is sent.
     */
    protected function handleAction(object $page, Request $request): Response | InertiaResponse
    {
        abort_unless(method_exists($page, 'mountAction'), 400, 'The page has no actions.');

        $this->fillState($page, $request);
        $this->fillTableSelection($page, $request);
        $this->fillMountedActions($page, $request);

        $mountedActionsCount = count($page->mountedActions ?? []);

        try {
            match ($request->input('_operation')) {
                'mount' => $page->mountAction(
                    (string) $request->input('_action.name'),
                    $this->getArrayInput($request, '_action.arguments'),
                    $this->getArrayInput($request, '_action.context'),
                ),
                'call' => $mountedActionsCount
                    ? $page->callMountedAction($this->getArrayInput($request, '_arguments'))
                    : null,
                default => abort(400, 'Unknown action operation.'),
            };
        } catch (ValidationException $exception) {
            Inertia::share('errors', (object) array_map(
                fn (array $messages): string => $messages[0],
                $exception->errors(),
            ));

            return $this->render($page);
        }

        if ($response = $this->getResponseFromHost($page)) {
            return $response;
        }

        $hasOpenedModal = ($request->input('_operation') === 'mount') && (count($page->mountedActions ?? []) > $mountedActionsCount);

        if (! $hasOpenedModal) {
            // The action ran or was refused, which can change the page, so the whole page is sent.
            $request->headers->remove(Header::PARTIAL_COMPONENT);
            $request->headers->remove(Header::PARTIAL_ONLY);
            $request->headers->remove(Header::PARTIAL_EXCEPT);
        }

        return $this->render($page);
    }

    /**
     * Restores the stack of mounted actions sent by the browser. Only the shape is checked here: each entry
     * is resolved and authorised again by the page, as in a Livewire request.
     */
    protected function fillMountedActions(object $page, Request $request): void
    {
        $mountedActions = [];

        foreach (array_values($this->getArrayInput($request, '_mountedActions')) as $mountedAction) {
            if ((! is_array($mountedAction)) || (! is_string($mountedAction['name'] ?? null))) {
                abort(400, 'The mounted actions are invalid.');
            }

            $mountedActions[] = [
                'name' => $mountedAction['name'],
                'arguments' => is_array($mountedAction['arguments'] ?? null) ? $mountedAction['arguments'] : [],
                'context' => is_array($mountedAction['context'] ?? null) ? $mountedAction['context'] : [],
                'data' => is_array($mountedAction['data'] ?? null) ? $mountedAction['data'] : [],
            ];
        }

        $page->mountedActions = $mountedActions;
        $page->updatedInteractsWithActions('mountedActions');
        $page->unmountUnavailableActions();
    }

    /**
     * Restores the table records the browser has selected for a bulk action. The keys are only used to
     * scope the table's query, so a bulk action only receives records that the table's query returns.
     */
    protected function fillTableSelection(object $page, Request $request): void
    {
        if (! property_exists($page, 'selectedTableRecords')) {
            return;
        }

        $page->selectedTableRecords = array_values(array_filter(
            $this->getArrayInput($request, '_selectedTableRecords'),
            fn (mixed $key): bool => is_string($key) || is_int($key),
        ));
        $page->deselectedTableRecords = [];
        $page->isTrackingDeselectedTableRecords = false;
    }

    /**
     * @return array<mixed>
     */
    protected function getArrayInput(Request $request, string $key): array
    {
        $value = $request->input($key, []);

        return is_array($value) ? $value : [];
    }

    /**
     * Fills the form from the request and calls a page method, which must be the submit handler of a
     * `Form` component in the page's content schema, or the method of a visible, enabled action there
     * (`Action::make('createAnother')->action('createAnother')`). Any other method name is refused.
     *
     * Unless the page redirects, the response is the page as the method left it, rendered for the same
     * URL, so the form keeps its state as it does in a Livewire request. Validation errors are sent in
     * Inertia's `errors` prop, keyed by state path, without a redirect that would mount the page again.
     */
    protected function submit(object $page, Request $request): Response | InertiaResponse
    {
        $method = (string) $request->input('_method_name');

        abort_unless($this->isCallableMethod($page, $method), 403, 'The method cannot be called.');

        $this->fillState($page, $request);

        try {
            $result = $page->{$method}();
        } catch (ValidationException $exception) {
            Inertia::share('errors', (object) array_map(
                fn (array $messages): string => $messages[0],
                $exception->errors(),
            ));

            return $this->render($page);
        }

        return $this->getResponseFromHost($page)
            ?? $this->getResponseFromResult($result, $request)
            ?? $this->render($page);
    }

    /**
     * A response the method returned, such as the `LoginResponse` of the login page, which Livewire would
     * also send. A redirect is sent as `303 See Other`, so the browser follows it with a `GET`.
     */
    protected function getResponseFromResult(mixed $result, Request $request): ?Response
    {
        if ($result instanceof Responsable) {
            $result = $result->toResponse($request);
        }

        if (! $result instanceof Response) {
            return null;
        }

        app(NotificationMailbox::class)->flush();

        if ($result instanceof RedirectResponse) {
            $result->setStatusCode(303);
        }

        return $result;
    }

    /**
     * Runs the `afterStateUpdated()` hooks of a live field after the browser changed it, then renders the
     * page, so closures that depend on other fields' state are evaluated again. The old value is sent by
     * the browser, so hooks receive `$old` as they do in a Livewire request.
     */
    protected function refreshSchema(object $page, Request $request): Response | InertiaResponse
    {
        $statePath = (string) $request->input('_updated');

        abort_unless(
            filled($statePath) && $this->isFillableStateProperty($page, Str::before($statePath, '.')),
            403,
            'The state path cannot be updated.',
        );

        $this->fillState($page, $request);

        $state = data_get($page, $statePath);

        data_set($page, $statePath, $request->input('_old'));

        if (method_exists($page, 'updatingInteractsWithSchemas')) {
            $page->updatingInteractsWithSchemas($statePath);
        }

        data_set($page, $statePath, $state);

        if (method_exists($page, 'updatedInteractsWithSchemas')) {
            $page->updatedInteractsWithSchemas($statePath);
        }

        return $this->getResponseFromHost($page) ?? $this->render($page);
    }

    protected function fillState(object $page, Request $request): void
    {
        $page->getHostContext()?->markAsUpdateRequest();

        foreach ($request->input('_state', []) as $property => $state) {
            if (! $this->isFillableStateProperty($page, (string) $property)) {
                continue;
            }

            $page->{$property} = $state;
        }
    }

    protected function isCallableMethod(object $page, string $method): bool
    {
        if (blank($method) || (! method_exists($page, 'getSchema')) || (! method_exists($page, $method))) {
            return false;
        }

        $content = $page->getSchema('content');

        if (! $content instanceof Schema) {
            return false;
        }

        foreach ($content->getFlatComponents(withHidden: false) as $component) {
            if (($component instanceof Form) && ($component->getLivewireSubmitHandler() === $method)) {
                return true;
            }

            if (
                ($component instanceof Action) &&
                ($component->getFrontendMethod() === $method) &&
                $component->isVisible() &&
                (! $component->isDisabled())
            ) {
                return true;
            }
        }

        return false;
    }

    /**
     * Only properties that hold the state of one of the page's schemas can be filled from the request.
     */
    protected function isFillableStateProperty(object $page, string $property): bool
    {
        if (! method_exists($page, 'getCachedSchemas')) {
            return false;
        }

        foreach ($page->getCachedSchemas() as $schema) {
            if ($schema?->getStatePath() === $property) {
                return true;
            }
        }

        return false;
    }

    protected function getResponseFromHost(object $page): ?Response
    {
        /** @var ?HostContext $context */
        $context = $page->getHostContext();

        if (! $context?->hasRedirect()) {
            return null;
        }

        app(NotificationMailbox::class)->flush();

        return redirect()->to($context->getRedirectUrl(), 303);
    }
}
