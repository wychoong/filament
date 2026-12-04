<?php

namespace Filament\Inertia\Http\Controllers;

use Filament\Actions\Action;
use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Serializers\PageSerializer;
use Filament\Notifications\NotificationMailbox;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Schema;
use Filament\Support\Hosts\HostContext;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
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
            default => abort(400, 'Unknown Filament endpoint.'),
        };
    }

    protected function render(object $page): InertiaResponse
    {
        return Inertia::render($page->getView(), [
            'page' => fn (): array => app(PageSerializer::class)->serialize($page),
        ]);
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
            $page->{$method}();
        } catch (ValidationException $exception) {
            Inertia::share('errors', (object) array_map(
                fn (array $messages): string => $messages[0],
                $exception->errors(),
            ));

            return $this->render($page);
        }

        return $this->getResponseFromHost($page) ?? $this->render($page);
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
