<?php

namespace Filament\Inertia\Http\Controllers;

use ArgumentCountError;
use Filament\Actions\Action;
use Filament\Actions\Exceptions\ActionNotResolvableException;
use Filament\Facades\Filament;
use Filament\Forms\Components\BaseFileUpload;
use Filament\Inertia\Embedded\RelationManagers;
use Filament\Inertia\Embedded\Widgets;
use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Http\ActionIdentity;
use Filament\Inertia\Http\ReorderRoutes;
use Filament\Inertia\Serializers\DatabaseNotificationsSerializer;
use Filament\Inertia\Serializers\GlobalSearchSerializer;
use Filament\Inertia\Serializers\PageSerializer;
use Filament\Inertia\Uploads\TemporaryUploads;
use Filament\Notifications\NotificationMailbox;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Exposed;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Hosts\HostContext;
use Filament\Tables\Columns\Column;
use Filament\Tables\Columns\Contracts\Editable;
use Illuminate\Contracts\Support\Responsable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Inertia\Support\Header;
use ReflectionAttribute;
use ReflectionMethod;
use ReflectionParameter;
use Symfony\Component\HttpFoundation\Response;
use TypeError;

/**
 * Serves every request to a page of a panel that uses the Inertia driver.
 *
 * The page object is rebuilt from the route on each request (`mount()` re-resolves the record and
 * re-authorises), so nothing is trusted from the browser except the submitted form state.
 */
class PageController
{
    public const PAGE_ROUTE_PARAMETER = 'filamentPage';

    /**
     * The route default naming the endpoint a route serves, for endpoints that are routes of their own (a resource's
     * reorder routes, see `ReorderRoutes`) rather than a header on the page URL.
     */
    public const ENDPOINT_ROUTE_PARAMETER = 'filamentEndpoint';

    public const ENDPOINT_HEADER = 'X-Filament-Endpoint';

    public function __invoke(Request $request): Response | InertiaResponse
    {
        $route = $request->route();

        /** @var class-string $pageClass */
        $pageClass = $route->defaults[static::PAGE_ROUTE_PARAMETER];

        $parameters = Arr::except($route->parameters(), [static::PAGE_ROUTE_PARAMETER, static::ENDPOINT_ROUTE_PARAMETER, ReorderRoutes::RELATION_MANAGER_ROUTE_PARAMETER]);

        $page = app(HostLifecycle::class)->mount($pageClass, $parameters);

        if ($response = $this->getResponseFromHost($page)) {
            return $response;
        }

        // A route of its own: the page is mounted (and its record resolved and authorised) as for a visit.
        if (($route->defaults[static::ENDPOINT_ROUTE_PARAMETER] ?? null) === 'reorder') {
            $relationManager = $route->parameter(ReorderRoutes::RELATION_MANAGER_ROUTE_PARAMETER);

            return $this->reorderRecords($page, $request, filled($relationManager) ? ['relationManager' => (string) $relationManager] : []);
        }

        $endpoint = $request->header(static::ENDPOINT_HEADER);

        if ($request->isMethod('GET') || $request->isMethod('HEAD')) {
            // A browser following a redirect sends the headers of the request that was redirected, so the
            // endpoint header alone does not make a `GET` open an action: it must also name one.
            if (($endpoint === 'action') && ActionIdentity::hasIdentity($request)) {
                return $this->openAction($page, $request);
            }

            // Data endpoints answer with JSON, and only to a request that names them with the header and asks for JSON.
            if (($endpoint === 'global-search') && $request->expectsJson() && $request->has('_globalSearch')) {
                return $this->globalSearch($request);
            }

            if (($endpoint === 'database-notifications') && $request->expectsJson()) {
                return $this->databaseNotifications($request);
            }

            return $this->show($page, $request);
        }

        return match ($endpoint ?? 'submit') {
            'submit' => $this->submit($page, $request),
            'schema' => $this->refreshSchema($page, $request),
            'action' => $this->runAction($page, $request),
            'component' => $this->callComponentMethod($page, $request),
            'upload' => $this->upload($page, $request),
            'column' => $this->updateColumnState($page, $request),
            'column-method' => $this->callColumnMethod($page, $request),
            'column-manager' => $this->applyColumnManager($page, $request),
            'reorder' => $this->reorderRecordsThroughHeader($page, $request),
            'database-notifications' => $this->databaseNotifications($request),
            default => abort(400, 'Unknown Filament endpoint.'),
        };
    }

    /**
     * The results of a global search, as data, for the panel's global search field. The page has been mounted and
     * authorised as for a visit, and the panel's search provider applies its own resource authorisation.
     */
    protected function globalSearch(Request $request): JsonResponse
    {
        abort_unless(Filament::isGlobalSearchEnabled(), 404);

        $search = $request->query('_globalSearch');

        return response()->json(app(GlobalSearchSerializer::class)->search(is_string($search) ? $search : ''));
    }

    /**
     * Calls a method of a schema component that the component exposes to the front end (`#[Exposed]`, such as a
     * select's `getSearchResultsForJs()`), and answers its result as JSON. The component is resolved by its key from
     * the page's schemas, rebuilt with the posted `_state` (only schema state is filled), or from an open action's
     * modal when the open actions are sent in `_action`, which are restored and authorised first. Nothing but a
     * method marked `#[Exposed]` on a visible component can be called (`callSchemaComponentMethod()`).
     */
    protected function callComponentMethod(object $page, Request $request): JsonResponse
    {
        $componentKey = $request->input('_component');
        $method = $request->input('_componentMethod');

        abort_unless(is_string($componentKey) && filled($componentKey) && is_string($method) && filled($method), 400, 'The component method cannot be called.');

        $this->fillState($page, $request);

        $host = $page;

        if (ActionIdentity::hasIdentity($request)) {
            abort_unless(method_exists($page, 'mountAction'), 403, 'The component method cannot be called.');

            $identity = ActionIdentity::fromRequest($request);
            $host = $this->resolveActionHost($page, $identity);

            $this->prepareUserMenuAction($host, $identity);

            abort_unless($this->restoreMountedActions($host, $identity->getLevels()), 403, 'The component method cannot be called.');
        }

        abort_unless(method_exists($host, 'callSchemaComponentMethod') && method_exists($host, 'getSchemaComponent'), 404);

        // A component is looked up in the schemas the host has built. Livewire keeps the names of the schemas it built
        // between requests; this request has built only what it touched (such as `form`), so the schema the key names
        // (`content` for `content.rating`) is built first.
        if (method_exists($host, 'getSchema')) {
            $host->getSchema(Str::before($componentKey, '.'));
        }

        $component = $host->getSchemaComponent($componentKey);

        abort_unless($component !== null, 404, 'The component was not found.');
        abort_unless(
            method_exists($component, $method) && filled((new ReflectionMethod($component, $method))->getAttributes(Exposed::class, ReflectionAttribute::IS_INSTANCEOF)),
            403,
            'The component method cannot be called.',
        );

        try {
            $result = $host->callSchemaComponentMethod($componentKey, $method, $this->getArrayInput($request, '_arguments'));
        } catch (ValidationException $exception) {
            return response()->json(['errors' => $exception->errors()], 422);
        }

        /** @var ?HostContext $context */
        $context = $host->getHostContext();

        // Events the method dispatched, such as a wizard's `next-wizard-step`, for the component that called it.
        return response()->json([
            'result' => Frontend::value($result),
            'events' => array_map(fn ($event): array => $event->toArray(), $context?->getDispatchedEvents() ?? []),
        ]);
    }

    /**
     * Applies the column manager of a table (which columns are shown): JSON `{_columns, _table?}` to apply the state
     * the browser edited, or `{_reset: true, _table?}` to restore the defaults. The state is reduced to its known
     * shape (each item's type, name, toggle and, for a group, its columns) and handed to the host's
     * `applyTableColumnManager()`, which reconciles it with the table's own columns (unknown names are dropped, a
     * column that is not toggleable stays shown) and keeps it in the session, as a Livewire table does. The browser
     * then reloads the table.
     */
    protected function applyColumnManager(object $page, Request $request): JsonResponse
    {
        $host = $this->resolveTableHost($page, $this->getArrayInput($request, '_table'));

        abort_unless(method_exists($host, 'applyTableColumnManager') && $host->getTable()->hasColumnManager(), 404, 'The table has no column manager.');

        if ($request->boolean('_reset')) {
            $host->resetTableColumnManager();

            return response()->json(['state' => $host->tableColumns]);
        }

        $sanitize = function (mixed $item, bool $allowsGroups) use (&$sanitize): ?array {
            if ((! is_array($item)) || (! is_string($item['name'] ?? null)) || (! in_array($item['type'] ?? null, $allowsGroups ? ['column', 'group'] : ['column'], true))) {
                return null;
            }

            $sanitized = [
                'type' => $item['type'],
                'name' => $item['name'],
                'label' => '',
                'isHidden' => false,
                'isToggled' => (bool) ($item['isToggled'] ?? true),
                'isToggleable' => true,
                'isToggledHiddenByDefault' => is_bool($item['isToggledHiddenByDefault'] ?? null) ? $item['isToggledHiddenByDefault'] : null,
            ];

            if ($item['type'] === 'group') {
                $sanitized['columns'] = array_values(array_filter(array_map(
                    fn (mixed $column): ?array => $sanitize($column, false),
                    is_array($item['columns'] ?? null) ? $item['columns'] : [],
                )));
            }

            return $sanitized;
        };

        $state = array_values(array_filter(array_map(
            fn (mixed $item): ?array => $sanitize($item, true),
            $this->getArrayInput($request, '_columns'),
        )));

        abort_if(blank($state), 400, 'The column manager state is invalid.');

        $host->applyTableColumnManager($state);

        return response()->json(['state' => $host->tableColumns]);
    }

    /**
     * The host of a table named in a request that is not an action: the page, or the relation manager or table
     * widget of the page named in `{relationManager: key}` / `{widget: key}`, built again for the page.
     *
     * @param  array<mixed>  $table
     */
    protected function resolveTableHost(object $page, array $table): object
    {
        $host = match (true) {
            is_string($table['widget'] ?? null) => app(Widgets::class)->resolve($page, $table['widget']),
            is_string($table['relationManager'] ?? null) => app(RelationManagers::class)->resolve($page, $table['relationManager']),
            default => $page,
        };

        abort_unless(($host !== null) && method_exists($host, 'getTable') && method_exists($host, 'getTableRecords'), 404, 'The table was not found.');

        return $host;
    }

    /**
     * Saves the state of an editable column's cell (`TextInputColumn`, `SelectColumn`, `ToggleColumn`,
     * `CheckboxColumn`): JSON `{_column, _record, _value, _table?}`, where `_table` may name the relation manager
     * or table widget whose table it is (`{relationManager: key}` or `{widget: key}`), as actions name them.
     *
     * The host is rebuilt for the request (the page, or the relation manager or widget built again for it), the
     * column is looked up by name among the table's columns and must be editable, the record is resolved through
     * the table's own query and filters (a key outside it is not found), and the column must be visible and
     * enabled for that record (which includes its `authorize()`). The value is then validated with the column's
     * rules and saved by the same `updateTableColumnState()` a Livewire table calls. The answer is `{error: null}`,
     * after which the browser reloads the table, or `422` with the column's error for the cell.
     */
    protected function updateColumnState(object $page, Request $request): JsonResponse
    {
        $columnName = $request->input('_column');
        $recordKey = $request->input('_record');

        abort_unless(
            is_string($columnName) && filled($columnName) && (is_string($recordKey) || is_int($recordKey)) && filled($recordKey),
            400,
            'The column cannot be updated.',
        );

        $host = $this->resolveTableHost($page, $this->getArrayInput($request, '_table'));

        abort_unless(method_exists($host, 'updateTableColumnState'), 404, 'The table was not found.');

        $column = $host->getTable()->getColumn($columnName);

        abort_unless(($column instanceof Column) && ($column instanceof Editable), 404, 'The column was not found.');

        $record = $host->getTableRecord((string) $recordKey);

        abort_unless($record !== null, 404, 'The record was not found.');

        $column->record($record);

        abort_if($column->isHidden() || $column->isDisabled(), 403, 'The column cannot be updated.');

        $response = $host->updateTableColumnState($columnName, (string) $recordKey, $request->input('_value'));

        if (is_array($response) && array_key_exists('error', $response)) {
            return response()->json(['error' => $response['error']], 422);
        }

        return response()->json(['error' => null]);
    }

    /**
     * Saves a new order of a reorderable table's records: JSON `{_order: [key, …], _dragged?: key}`, posted to a
     * resource's reorder route (`ReorderRoutes`, which names the relation manager in the URL), or for a table without
     * one (a table widget, a custom page's table) to the page URL with the `reorder` endpoint header and `_table?`
     * naming the widget, as for the `column` endpoint.
     *
     * The host is rebuilt for the request and its table must be reorderable for the current user (`isReorderable()`:
     * a reorder column, not read-only, `reorderable()`'s condition and `authorizeReorder()`), as a Livewire table
     * checks before reordering. The order must be a list of distinct keys, each of them the key of a record that the
     * table's own query returns while reordering (with its filters, search and scopes), so no other record can be
     * moved. The order is then saved by the same `reorderTable()` a Livewire table calls (the before and after hooks,
     * relationships and pivot columns included), and the browser reloads the table.
     */
    protected function reorderRecordsThroughHeader(object $page, Request $request): JsonResponse
    {
        $table = $this->getArrayInput($request, '_table');

        // A resource's tables are reordered through the resource's reorder routes only, so each table has one way in.
        abort_if(filled(app(ReorderRoutes::class)->getRouteName($page, $table)), 404, 'The table is reordered through its resource\'s reorder route.');

        return $this->reorderRecords($page, $request, $table);
    }

    /**
     * @param  array<string, mixed>  $table
     */
    protected function reorderRecords(object $page, Request $request, array $table): JsonResponse
    {
        $order = $request->input('_order');
        $draggedRecordKey = $request->input('_dragged');

        abort_unless(
            is_array($order) && filled($order) && array_is_list($order) &&
            collect($order)->every(fn (mixed $key): bool => (is_string($key) || is_int($key)) && filled($key)) &&
            (($draggedRecordKey === null) || is_string($draggedRecordKey) || is_int($draggedRecordKey)),
            400,
            'The records cannot be reordered.',
        );

        $order = array_map(strval(...), $order);

        abort_unless(count($order) === count(array_unique($order)), 400, 'The records cannot be reordered.');

        $host = $this->resolveTableHost($page, $table);

        abort_unless(method_exists($host, 'reorderTable') && property_exists($host, 'isTableReordering'), 404, 'The table cannot be reordered.');
        abort_unless($host->getTable()->isReorderable(), 403, 'The table cannot be reordered.');

        // The records the table shows while reordering: every record its query returns, in the reorder column's order.
        $host->isTableReordering = true;

        $recordKeys = collect($host->getTableRecords()->all())
            ->map(fn (mixed $record): string => (string) $host->getTableRecordKey($record))
            ->all();

        abort_unless(blank(array_diff($order, $recordKeys)), 403, 'The records cannot be reordered.');
        abort_if(filled($draggedRecordKey) && (! in_array((string) $draggedRecordKey, $order, true)), 400, 'The records cannot be reordered.');

        $host->reorderTable($order, filled($draggedRecordKey) ? (string) $draggedRecordKey : null);

        return response()->json(['order' => $order]);
    }

    /**
     * Calls a method a table column exposes to the front end (`#[Exposed]`, such as a searchable `SelectColumn`'s
     * `getOptionsSearchResultsForJs()`) for one record, and answers its result: JSON `{_column, _record,
     * _columnMethod, _arguments?, _table?}`. The host is rebuilt as for the `column` endpoint; the column must exist
     * and the method must be exposed, the record is resolved through the table's own query, and a column hidden for
     * that record cannot be called, which is what the shared `callTableColumnMethod()` a Livewire table calls checks.
     * The arguments must be named after the method's parameters.
     */
    protected function callColumnMethod(object $page, Request $request): JsonResponse
    {
        $columnName = $request->input('_column');
        $recordKey = $request->input('_record');
        $method = $request->input('_columnMethod');
        $arguments = $this->getArrayInput($request, '_arguments');

        abort_unless(
            is_string($columnName) && filled($columnName) && (is_string($recordKey) || is_int($recordKey)) && filled($recordKey) && is_string($method) && filled($method),
            400,
            'The column method cannot be called.',
        );

        $host = $this->resolveTableHost($page, $this->getArrayInput($request, '_table'));

        abort_unless(method_exists($host, 'callTableColumnMethod'), 404, 'The table was not found.');

        $column = $host->getTable()->getColumn($columnName);

        abort_unless($column instanceof Column, 404, 'The column was not found.');
        abort_unless(method_exists($column, $method), 403, 'The column method cannot be called.');

        $methodReflection = new ReflectionMethod($column, $method);

        abort_unless(filled($methodReflection->getAttributes(Exposed::class, ReflectionAttribute::IS_INSTANCEOF)), 403, 'The column method cannot be called.');

        $parameterNames = array_map(fn (ReflectionParameter $parameter): string => $parameter->getName(), $methodReflection->getParameters());

        abort_unless(blank(array_diff(array_keys($arguments), $parameterNames)), 400, 'The column method cannot be called.');

        $record = $host->getTableRecord((string) $recordKey);

        abort_unless($record !== null, 404, 'The record was not found.');

        $column->record($record);

        abort_if($column->isHidden(), 403, 'The column method cannot be called.');

        try {
            $result = $host->callTableColumnMethod($columnName, (string) $recordKey, $method, $arguments);
        } catch (ArgumentCountError | TypeError) {
            abort(400, 'The column method cannot be called.');
        }

        return response()->json(['result' => Frontend::value($result)]);
    }

    /**
     * Receives a file chosen in a file upload field (multipart `file`, with `_component` naming the field, and `_state`
     * and `_action` as JSON, as for the component endpoint). The field is resolved from the rebuilt page, or from an
     * open action's modal, and must be a visible, enabled file upload; the file is validated with the field's own file
     * rules (`getUploadedFileValidationRules()`: accepted types, sizes, aspect ratios, custom rules), resolved on the
     * server, then stored temporarily. The answer is the file's reference, which the browser puts in the field's state;
     * saving the form moves the file to the field's disk and directory.
     */
    protected function upload(object $page, Request $request): JsonResponse
    {
        $componentKey = $request->input('_component');

        abort_unless(is_string($componentKey) && filled($componentKey) && ($request->file('file') instanceof UploadedFile), 400, 'The file cannot be uploaded.');

        foreach (['_state', '_action'] as $jsonInput) {
            if (is_string($request->input($jsonInput))) {
                $request->merge([$jsonInput => json_decode($request->input($jsonInput), associative: true) ?? []]);
            }
        }

        $this->fillState($page, $request);

        $host = $page;

        if (ActionIdentity::hasIdentity($request)) {
            abort_unless(method_exists($page, 'mountAction'), 403, 'The file cannot be uploaded.');

            $identity = ActionIdentity::fromRequest($request);
            $host = $this->resolveActionHost($page, $identity);

            $this->prepareUserMenuAction($host, $identity);

            abort_unless($this->restoreMountedActions($host, $identity->getLevels()), 403, 'The file cannot be uploaded.');
        }

        abort_unless(method_exists($host, 'getSchemaComponent'), 404);

        $component = $host->getSchemaComponent($componentKey);

        abort_unless($component instanceof BaseFileUpload, 404, 'The file upload field was not found.');
        abort_if($component->isDisabled(), 403, 'The file upload field is disabled.');

        $file = $request->file('file');

        $validator = Validator::make(
            ['file' => $file],
            ['file' => $component->getUploadedFileValidationRules()],
            $component->getValidationMessages() ? ['file' => $component->getValidationMessages()] : [],
            ['file' => $component->getValidationAttribute()],
        );

        if ($validator->fails()) {
            return response()->json(['errors' => [$component->getStatePath() => $validator->errors()->get('file')]], 422);
        }

        $temporaryFile = app(TemporaryUploads::class)->store($file, $componentKey);

        return response()->json([
            'reference' => $temporaryFile->getReference(),
            'name' => $temporaryFile->getClientOriginalName(),
            'size' => $temporaryFile->getSize(),
            'type' => $temporaryFile->getMimeType(),
        ]);
    }

    /**
     * The signed-in user's database notifications, as data: a `GET` reads them (or only the unread count), a `POST`
     * runs an operation on them first.
     */
    protected function databaseNotifications(Request $request): JsonResponse
    {
        abort_unless(Filament::hasDatabaseNotifications(), 404);

        return response()->json(app(DatabaseNotificationsSerializer::class)->respond($request));
    }

    /**
     * A visit to the page. When the URL carries Filament's default action parameters (`?action=…`,
     * `?tableAction=…&tableActionRecord=…`), the action is opened as Livewire opens it after the page
     * loads, so these URLs keep working as deep links to a modal. An action without a modal is never run
     * from the URL (`mountedFromUrl`).
     */
    protected function show(object $page, Request $request): Response | InertiaResponse
    {
        $isPartialReload = filled($request->header(Header::PARTIAL_COMPONENT));

        if ((! $isPartialReload) && method_exists($page, 'shouldMountDefaultActions') && $page->shouldMountDefaultActions()) {
            try {
                $page->mountDefaultActions();
            } catch (ValidationException $exception) {
                $this->shareValidationErrors($exception);
            }

            if ($response = $this->getResponseFromHost($page)) {
                return $response;
            }
        }

        return $this->render($page);
    }

    /**
     * @param  bool  $shouldRunAction  whether the browser should run the action it tried to open, because it has no modal
     */
    /**
     * @param  ?object  $actionHost  the host whose open actions are sent: the page, or a relation manager on it
     */
    protected function render(object $page, bool $shouldRunAction = false, ?object $actionHost = null): InertiaResponse
    {
        return Inertia::render($page->getView(), [
            'page' => fn (): array => app(PageSerializer::class)->serialize($page),
            'actions' => fn (): array => [
                ...app(PageSerializer::class)->serializeMountedActions($actionHost ?? $page),
                'shouldRun' => $shouldRunAction,
            ],
            'table' => fn (): ?array => app(PageSerializer::class)->serializeTable($page, reorderUrl: fn (): ?string => app(ReorderRoutes::class)->getUrl($page)),
            // Each widget's content, deferred for a lazy widget, so one widget can be loaded or polled alone.
            'widgets' => app(Widgets::class)->getProps($page),
        ]);
    }

    /**
     * Opens an action's modal: a read, sent by the browser as an Inertia partial reload (`GET`) of the
     * `actions` prop, with the action identified by `_action` (see `ActionIdentity`).
     *
     * The parent actions of a nested action are restored with the data the browser sent, and must all
     * still resolve and be available. The action is then mounted as Filament mounts it (its mount hooks
     * fill its form), but never run: an action that turns out to have no modal is left for the browser to
     * run with a `POST`, which the response asks for with `actions.shouldRun`. A hidden, disabled or
     * unauthorised action is refused, with the authorisation notification if it has one.
     */
    protected function openAction(object $page, Request $request): Response | InertiaResponse
    {
        abort_unless(method_exists($page, 'mountAction'), 400, 'The page has no actions.');

        $identity = ActionIdentity::fromRequest($request);
        $host = $this->resolveActionHost($page, $identity);

        $this->fillState($page, $request);
        $this->fillTableSelection($host, $request);
        $this->prepareUserMenuAction($host, $identity);

        if (! $this->restoreMountedActions($host, $identity->getParents())) {
            return $this->render($page, actionHost: $host);
        }

        $action = $identity->getAction();

        if ($this->probeMountedAction($host, $action) === false) {
            return $this->render($page, shouldRunAction: true, actionHost: $host);
        }

        try {
            $host->mountAction($action['name'], $action['arguments'], [
                ...$action['context'],
                'mountedFromUrl' => true,
            ]);
        } catch (ValidationException $exception) {
            $this->shareValidationErrors($exception);
        }

        return $this->getResponseFromHost($host) ?? $this->getResponseFromHost($page) ?? $this->render($page, actionHost: $host);
    }

    /**
     * Runs an action: a write, sent by the browser as an Inertia `POST` to the page URL with the action
     * identified by `_action` (see `ActionIdentity`), including its modal's form data, and optional call
     * arguments in `_arguments` (such as those of a "create another" button).
     *
     * The parents are restored first, then the action: one with a modal is restored with its form data
     * and run as Livewire runs it (`callMountedAction()`), one without a modal is mounted, which runs it.
     * Every level is resolved again from the freshly built page and must be visible, enabled and
     * authorised, and a table record must be one the table's query returns.
     *
     * The response is the page with the modals still open afterwards (the `actions` prop: none after a
     * successful run, the same ones after `halt()` or a validation error), the redirect the action asked
     * for, or validation errors keyed by state path (`mountedActions.0.data.title`).
     */
    protected function runAction(object $page, Request $request): Response | InertiaResponse
    {
        abort_unless(method_exists($page, 'mountAction'), 400, 'The page has no actions.');

        $identity = ActionIdentity::fromRequest($request);
        $host = $this->resolveActionHost($page, $identity);

        $this->fillState($page, $request);
        $this->fillTableSelection($host, $request);
        $this->prepareUserMenuAction($host, $identity);

        if (! $this->restoreMountedActions($host, $identity->getParents())) {
            return $this->render($page, actionHost: $host);
        }

        $action = $identity->getAction();

        try {
            if ($this->probeMountedAction($host, $action) === true) {
                if ($this->restoreMountedActions($host, $identity->getLevels())) {
                    $host->callMountedAction($this->getArrayInput($request, '_arguments'));
                }
            } else {
                $host->mountAction($action['name'], $action['arguments'], $action['context']);
            }
        } catch (ValidationException $exception) {
            $this->shareValidationErrors($exception);

            return $this->render($page, actionHost: $host);
        }

        return $this->getResponseFromHost($host) ?? $this->getResponseFromHost($page) ?? $this->render($page, actionHost: $host);
    }

    /**
     * Whether the action would open a modal on top of the mounted ones: `true` or `false`, or `null` when
     * it does not resolve or is not available (hidden, disabled, unauthorised). The page's stack is left
     * as it was.
     *
     * @param  array{name: string, arguments: array<string, mixed>, context: array<string, mixed>, data: array<string, mixed>}  $action
     */
    protected function probeMountedAction(object $page, array $action): ?bool
    {
        $parents = $page->mountedActions;

        $page->mountedActions = [...$parents, $action];
        $page->updatedInteractsWithActions('mountedActions');

        try {
            $mountedAction = $page->getMountedAction();

            return $mountedAction ? $page->mountedActionShouldOpenModal($mountedAction) : null;
        } catch (ActionNotResolvableException) {
            return null;
        } finally {
            $page->mountedActions = $parents;
            $page->updatedInteractsWithActions('mountedActions');
        }
    }

    /**
     * Restores mounted actions from the levels the browser sent, as a Livewire request restores
     * `$mountedActions`, and checks that every one of them still resolves and is available. Nothing
     * from the browser decides which action is mounted beyond its name, context and arguments.
     *
     * @param  array<array{name: string, arguments: array<string, mixed>, context: array<string, mixed>, data: array<string, mixed>}>  $levels
     */
    protected function restoreMountedActions(object $page, array $levels): bool
    {
        // Modal forms can hold uploaded files too (references, turned back into the files they name).
        $page->mountedActions = app(TemporaryUploads::class)->hydrate($levels);
        $page->updatedInteractsWithActions('mountedActions');

        if (blank($levels)) {
            return true;
        }

        $page->unmountUnavailableActions();

        return count($page->getMountedActions()) === count($levels);
    }

    /**
     * The panel's user menu items are actions of the topbar in a Livewire panel. In a `->react()` panel
     * the page hosts them: an action whose root level has the `userMenu` context is resolved from the
     * panel's visible user menu items, never from the page's own actions.
     */
    /**
     * The host of the action: the page, or, when the action names a relation manager (`relationManager` in its
     * context), that relation manager, built on the server for the page's record. A relation manager the page
     * does not have, or that the user cannot view for the record, is refused.
     */
    protected function resolveActionHost(object $page, ActionIdentity $identity): object
    {
        if (filled($key = $identity->getWidget())) {
            $host = app(Widgets::class)->resolve($page, $key);

            abort_unless($host !== null, 404, 'The widget does not exist.');

            return $host;
        }

        if (blank($key = $identity->getRelationManager())) {
            return $page;
        }

        $host = app(RelationManagers::class)->resolve($page, $key);

        abort_unless($host !== null, 404, 'The relation manager does not exist.');

        return $host;
    }

    protected function prepareUserMenuAction(object $page, ActionIdentity $identity): void
    {
        if (! $identity->isUserMenuAction()) {
            return;
        }

        $name = $identity->getLevels()[0]['name'];

        $action = collect(Filament::getCurrentOrDefaultPanel()->getUserMenuItems())
            ->first(fn (Action $action): bool => $action->getName() === $name);

        abort_unless($action instanceof Action, 404, 'The user menu item does not exist.');

        $action->defaultView($action::GROUPED_VIEW);

        $page->cacheAction($action);
    }

    protected function shareValidationErrors(ValidationException $exception): void
    {
        Inertia::share('errors', (object) array_map(
            fn (array $messages): string => $messages[0],
            $exception->errors(),
        ));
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
        $value = ActionIdentity::decode($request->input($key, []));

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
            $this->shareValidationErrors($exception);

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
     *
     * A live field in an action's modal (`mountedActions.0.data.title`) is sent with the open actions in
     * `_action`, as for running the top one; they are restored, and must all be available, before the
     * field's hooks run, and the response carries the modals as the hooks left them.
     */
    protected function refreshSchema(object $page, Request $request): Response | InertiaResponse
    {
        $statePath = (string) $request->input('_updated');

        abort_unless(filled($statePath), 403, 'The state path cannot be updated.');

        $this->fillState($page, $request);

        // The host whose state changed: the page, or, for a live field in the modal of a relation manager's or a
        // widget's action, that relation manager or widget, built again for the page (`resolveActionHost()`).
        $host = $page;

        if (str_starts_with($statePath, 'mountedActions.')) {
            abort_unless(method_exists($page, 'mountAction') && ActionIdentity::hasIdentity($request), 403, 'The state path cannot be updated.');

            $identity = ActionIdentity::fromRequest($request);
            $host = $this->resolveActionHost($page, $identity);

            $this->prepareUserMenuAction($host, $identity);

            abort_unless(
                $this->restoreMountedActions($host, $identity->getLevels()) &&
                preg_match('/^mountedActions\.(\d+)\.data\./', $statePath, $matches) &&
                ((int) $matches[1] < count($identity->getLevels())),
                403,
                'The state path cannot be updated.',
            );
        } else {
            abort_unless($this->isFillableStateProperty($page, Str::before($statePath, '.')), 403, 'The state path cannot be updated.');
        }

        $state = data_get($host, $statePath);

        data_set($host, $statePath, $request->input('_old'));

        if (method_exists($host, 'updatingInteractsWithSchemas')) {
            $host->updatingInteractsWithSchemas($statePath);
        }

        data_set($host, $statePath, $state);

        if (method_exists($host, 'updatedInteractsWithSchemas')) {
            $host->updatedInteractsWithSchemas($statePath);
        }

        return $this->getResponseFromHost($host) ?? $this->getResponseFromHost($page) ?? $this->render($page, actionHost: $host);
    }

    /**
     * Fills the page's schema state from `_state`. A `GET` that opens an action sends it, as JSON, only
     * when the action belongs to a schema component, whose closures can read the form's state.
     */
    protected function fillState(object $page, Request $request): void
    {
        if ($request->isMethod('GET') && (! $request->has('_state'))) {
            return;
        }

        $page->getHostContext()?->markAsUpdateRequest();

        $temporaryUploads = app(TemporaryUploads::class);

        foreach ($this->getArrayInput($request, '_state') as $property => $state) {
            if (! $this->isFillableStateProperty($page, (string) $property)) {
                continue;
            }

            // References to files uploaded to the upload endpoint become those files again; others are dropped.
            $page->{$property} = is_array($state) ? $temporaryUploads->hydrate($state) : $state;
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
