# Filament on Inertia: plan

Port Filament 5.x from Livewire + Alpine + Blade to Inertia with a JavaScript front end (React first, Vue and Svelte later), keeping the PHP configuration API.

## Trying it

```bash
bin/setup-inertia-demo.sh                     # creates ../filament-inertia-demo
cd ../filament-inertia-demo && php artisan serve
```

The script creates a Laravel application next to the repository (or in the directory given as its argument), requires this checkout's packages through a Composer path repository, uses SQLite, writes a `->react()` panel with a `Task` resource (search, sort, filter and pagination; create and edit with a `live()` field and a `When` condition; delete with confirmation; a record action with a modal form; a bulk action), seeds a user and publishes the prebuilt assets with `php artisan filament:assets`, so no npm build runs in the application. It prints the URL (`http://127.0.0.1:8000/admin`) and the login (`demo@example.com` / `password`). Re-running it updates the packages, the demo files and the assets and keeps the data; `--fresh` starts over; `--without-livewire` installs `filament/filament` and `filament/inertia` only, so `livewire/livewire` is not in `vendor`; `--without-inertia` installs `filament/livewire` instead and serves the panel with Livewire. `bin/check-install-states.sh` builds the three install states with this script and runs HTTP-level checks in each (see "Composer split"). Extra Composer flags go in `DEMO_COMPOSER_FLAGS` (`--prefer-source` where GitHub's archive downloads are blocked).

## Principles

1. **The PHP fluent API stays.** Resources, schemas, forms, tables, actions, infolists and widgets are configured as they are today.
2. **Inertia-native, not a Livewire re-implementation.** No snapshot, no checksum, no generic "call a method on the component" protocol. Pages are visits, forms are form submissions, tables are GET visits with a query string.
3. **State lives in the browser.** The server is stateless between requests: it rebuilds the page from the route and record on each request.
4. **No build for built-in features.** Adding a field, column, filter or action in PHP never needs `npm run build`. Filament ships a prebuilt bundle, as it ships prebuilt Alpine components today. Only custom JavaScript components need the user's build.
5. **Same design language.** The front end emits the existing `fi-*` hook classes and markup structure and loads the existing compiled theme CSS, so the look and existing custom themes carry over.
6. **Alongside first, replace later.** The Inertia path is added next to the Livewire path and selected per panel with `->react()`. Livewire stays the default and its tests keep passing until the Inertia path reaches parity; removal is a later round. This keeps the fork rebasable on upstream.
7. **Driver-neutral core, two driver packages.** The core packages (`support`, `schemas`, `forms`, `tables`, `actions`, `notifications`, `panels`, …) depend on neither front end. `filament/livewire` is the only package that requires `livewire/livewire`, and `filament/inertia` the only one that requires `inertiajs/inertia-laravel`. The two never conflict in Composer: an application installs either or both. (Since round 2 the Composer split is real; the Livewire code itself still lives in the core packages, guarded so it is inert without Livewire; see "Composer split" in Findings.)
8. **No Livewire in the Inertia path.** A request to a `->react()` panel loads no `Livewire\` class when Livewire is not installed, and calls no Livewire API when it is.

## Decisions

### Selecting the front end

```php
$panel->react();   // later: ->vue(), ->svelte()
```

Stored as a `Filament\Enums\FrontendFramework` on the panel. Each framework names a driver (`livewire` or `inertia`); drivers are registered by their packages' service providers and implement `Filament\Drivers\Contracts\PanelDriver` (today: how a page route is registered). Three install states:

| Installed | Panel without a framework call | `->react()` |
| --- | --- | --- |
| Livewire only | Livewire | `LogicException`: the `inertia` driver is not installed, `composer require filament/inertia` |
| Inertia only | React | React |
| Both | Livewire | React |

A panel that explicitly needs a missing driver gets that exception when its routes are registered. `->vue()` and `->svelte()` exist and throw a clear "not supported yet" exception this round. Switching framework mid-project is a migration for the user's custom components and `RawJs` strings; built-in features are unaffected.

### Serialising PHP objects

Every renderable object (schema, schema component, field, action, table, column, filter, notification, navigation item) can produce a plain array:

```php
['type' => 'filament-forms::components.text-input', 'key' => ..., 'statePath' => ..., 'props' => [...], 'schemas' => [...]]
```

- `type` is the object's view name, the same name Blade uses: `getView()` when the object has a `$view`, otherwise the name its embedded HTML is overridden with (`$publishedViewOverrideCheckPath`, such as `filament-forms::components.text-input`), otherwise its class. The React registry is keyed by those names, so a class needs no PHP change to work with either driver; in a mixed install the same name is a Blade view in a Livewire panel and a registered component in a `->react()` panel. Pages render the Inertia component named after the page's `$view`.

- Closures are evaluated on the server at serialisation time, exactly as Blade rendering evaluates them today.
- Only what the client needs is sent. Nothing sensitive (queries, model attributes not shown, closures) is serialised.
- Icons are resolved on the server to SVG and sent as a de-duplicated map per response, so every Blade Icons set keeps working.
- Props are named after the PHP getters (`getLabel()` → `label`), so the front-end contract is predictable for custom components.

### The host object: `$inertia` next to `$livewire`

Schemas, tables and actions need a host (`HasSchemas`, `HasTable`, `HasActions`). In the Inertia path the host is still the user's page class, instantiated per request by an Inertia controller, outside the Livewire lifecycle: route parameters are assigned, `mount()` runs, form state is filled from the request body when there is one.

**Conditional base.** Filament's page hierarchy (`BasePage` and everything below it) extends `Filament\Support\Hosts\Host`, a name that is aliased once, before the first page class loads, by `HostResolver`:

- Livewire installed → `Filament\Support\Hosts\LivewireHost`, which extends `Livewire\Component`. Livewire panels work exactly as before.
- Livewire not installed → `Filament\Inertia\Hosts\PlainHost`, a plain object.
- `FILAMENT_HOST_BASE=livewire|plain` forces a base (the monorepo's Inertia-only test process uses `plain`).

Both bases use `Filament\Support\Hosts\Concerns\InteractsWithHostContext`, the neutral host contract the Inertia driver relies on: a `HostContext` per request holds the id, redirect, dispatched events, error bag and skip-render flag, and the Livewire method names Filament's traits call (`redirect()`, `dispatch()`, `validate()`, `addError()`, `getErrorBag()`, `skipRender()`, `getId()`, `__get()`…) map to it. On `LivewireHost` they only do so while a host context is set, so a Livewire request is untouched. The Livewire traits Filament uses (`WithPagination`, `WithFileUploads`) are aliased the same way under `Filament\Support\Hosts\Concerns`. `Filament\Inertia\Hosts\HostLifecycle` runs the same `boot`, `initialize`, `mount`, `booted` hooks, on the class and its traits, in Livewire's order. User classes (`class EditUser extends EditRecord`) are byte-identical in every install state.

- Closures may inject `$inertia`, mirroring `$livewire`: it is the host page while the Inertia driver drives it. `$livewire` keeps resolving to the same host object in both drivers this round (deprecated when the Inertia driver is driving), so closures shared by a Livewire panel and a `->react()` panel keep working during a transition.
- Public properties are not persisted between requests. Anything Livewire would have locked is re-derived from the URL and re-authorised.
- Livewire-only calls on a page (`dispatch()`, `js()`, `skipRender()`, `#[On]`, `wire:` attributes) have no Inertia equivalent. Each must either be mapped (redirects, notifications) or fail with a clear exception; never silently ignored.

**Milestone 0 validated this** (see Findings). The fallback, separate page hierarchies per driver sharing traits, was not needed.

### Requests

Routes are registered once per panel page, parameterised. Defining an action, field or filter in PHP never registers a route.

| Interaction | Request |
| --- | --- |
| Open a page | `GET` page URL → `Inertia::render()` with layout props (navigation, user, theme) and page props (heading, header actions, schemas, table) |
| Submit a form | Inertia `POST` to the page URL (`X-Filament-Endpoint: submit`, the default) with `_method_name` (must be the submit handler of a `Form` component in the page's content schema, or the page method of a visible, enabled action there, such as `action('createAnother')`) and `_state` (only properties that are schema state paths are filled). The response is the page as the method left it, or the redirect it asked for; validation errors are in Inertia's `errors` prop keyed by state path, without a redirect, so the form keeps what was typed |
| Table search, sort, filters, pagination, records per page | `GET` page URL with a query string (`search`, `sort=title:desc`, `filters[kind][value]=one`, `page`, `perPage`), as an Inertia partial reload of `table`, `filament` and `errors`. Properties with Livewire's `#[Url]` attribute are filled from the query string under the same names before `mount`. Record and bulk actions use the action requests below; the selected record keys are sent as `_selectedTableRecords` |
| Open an action modal | A read: Inertia partial reload (`GET`, `only: actions, filament, errors`) of the page URL with `X-Filament-Endpoint: action` and `_action` as JSON in the query string (`{"name": …, "context": {…}, "arguments": {…}, "parents": [{name, context, arguments, data}, …]}`), sent with `preserveUrl` and `replace`, so the address bar and history do not change. `_state` (JSON) is added only for a schema component's action, `_selectedTableRecords` (JSON) only for a bulk action. The parents are restored with their data, the action is mounted (mount hooks fill its form) but never run; the `actions` prop holds the open actions (name, arguments, context, data) and their modals. An action without a modal comes back with `actions.shouldRun`, and the browser runs it. Filament's URL defaults (`?action=…&actionArguments[…]`, `?tableAction=…&tableActionRecord=…`) open the modal on a plain page visit (deep links); the browser removes them from the URL once those modals close |
| Run an action | A write: Inertia `POST` to the page URL with `X-Filament-Endpoint: action`, `_action` (the same identity, with the modal's form data in `data` and the parents' form data in theirs), optional call arguments in `_arguments`, `_state` and `_selectedTableRecords`. An action with a modal is restored and run (`callMountedAction()`), one without is mounted, which runs it. The response is the redirect the action asked for, or the whole page with the actions still open afterwards (none after success; the same after `halt()` or a validation error, with errors keyed by state path such as `mountedActions.0.data.name`; up to the target of `cancelParentActions()`). Closing a modal never asks the server |
| Server refresh of a schema | Inertia `POST` to the page URL with `X-Filament-Endpoint: schema`, `_updated` (the live field's state path, which must belong to a schema, or be `mountedActions.{i}.data.…` of an open action, in which case the open actions are sent in `_action` and restored first), `_old` (its value before the change) and `_state`; `afterStateUpdated()` hooks run with `$old`, and the response is the page re-rendered with the state the hooks left. Edits made while the request is in flight are applied again on top of it |
| File uploads (later round) | Standard multipart in the form submission, stored with Laravel's `UploadedFile`; no temporary-upload step |
| Notifications | The shared Inertia prop `filament.notifications`, filled from the notification mailbox (see deviations) |
| Lazy / polling widgets (later round) | Deferred props, `usePoll` |

Every endpoint rebuilds the page and re-runs the same authorisation as the page visit, then resolves the action/field by name from the freshly built objects. An action that is hidden or disabled for the current user and record cannot be called.

### Reactivity: three tiers

In Livewire Filament the server holds state, so PHP closures are the default and `visibleJs()` / `hiddenJs()` / `afterStateUpdatedJs()` are escape hatches. With state in the browser that inverts.

1. **Static.** A closure that does not depend on other fields' state (`$record`, `$operation`, the user) is evaluated once when the page is serialised. Unchanged for users.
2. **Client.** A condition that depends on other fields is passed as data and evaluated in the browser with no request. Two forms, accepted by `visible()`, `hidden()`, `disabled()` and, where practical, the other boolean setters:
   ```php
   use Filament\Schemas\Expressions\When;
   use Filament\Support\RawJs;

   TextInput::make('company_name')->visible(When::field('type')->is('company'));
   TextInput::make('vat')->visible(RawJs::make('$get("type") === "company" && $get("country") !== "US"'));
   ```
   `When` is a small typed expression builder (`is`, `isNot`, `in`, `filled`, `blank`, `gt`/`lt`, `and`, `or`, `not`) serialised to JSON and portable across React, Vue and Svelte. `RawJs` is the escape hatch: a developer-authored string evaluated with `$get`, `$set` and `$state`, as today. The existing `visibleJs()` / `hiddenJs()` / `afterStateUpdatedJs()` methods keep working and map to `RawJs`.
3. **Server refresh.** A closure that injects `Get` or `$state` (for example dependent `options()` from the database) needs the server. `->live()` keeps its name (with `onBlur` and `debounce`): when a live field changes, the client posts the form state to the schema endpoint and renders the page it returns. `afterStateUpdated(fn (Set $set, $old) => …)` runs in that request.

   A component with a `When` condition is always sent to the browser, whatever the condition says on the server, so the browser can show it without a request; the server still evaluates the condition when validating and dehydrating, so a hidden field is neither validated nor saved.

### Front end

- All Inertia code is in `packages/inertia` (`filament/inertia`): PHP in `src/`, front-end source in `resources/js/`:
  - `core/` — framework-agnostic TypeScript: protocol types, form state store, expression evaluator (`When` and `RawJs`), action client.
  - `react/` — the Inertia app, layout, component registry and built-in components.
- Serialisation (`toFrontendArray()`) lives on the core classes, next to the Blade rendering it mirrors.
- Built with esbuild (the repository's `bin/build.js`) to `packages/inertia/dist/react/app.js`, committed like every other `dist`, and registered through Filament's asset system as a module, so `php artisan filament:assets` publishes it and applications need no build.
- **Behaviour** comes from UI SDK (`@ui-sdk/core`, `@ui-sdk/react`): dialogs, menus, selects, popovers, tabs, focus and keyboard handling. It is in beta; keep it behind our own components so it can be swapped. Read `node_modules/@ui-sdk/react/docs/llms.txt` before using it, and check the licence is compatible with MIT distribution. If it is not usable, stop and report; do not silently substitute another library.
- **Styling** is the existing Filament CSS: components emit the same `fi-*` classes and structure as the Blade views they replace. No Tailwind utilities in JSX, matching the repository rule for Blade.
- shadcn's part is the distribution model for overridable components (a registry users can pull component source from). Not in this round.

### Custom components

- **Existing 5.x contract first.** `JsComponent`, `JsField` and JS widgets (a module that default-exports a mount function returning `update` / `destroy`) are mounted by the React app unchanged. Users who already wrote React, Vue or Svelte renderers migrate nothing, and this path needs no shared React instance.
- **Native components** (a React component receiving the serialised props plus `useField()`-style hooks) are registered from the user's own Vite entry, which imports the Filament app and calls `registerComponents()`, under the same name the PHP class already uses for `$view` (`protected string $view = 'filament.forms.components.rating'`), and `registerPages()` for a page's `$view`. Design the registry for this now; the user-owned entry (`$panel->viteEntry(...)`) can land after the built-ins.
- A view name with no registered component is detected in the browser: a visible "not available in the React front end" placeholder naming the view, and a console error; never a blank. The build writes the names the prebuilt bundle registers to `dist/react/components.json`, and in tests the server throws `ViewNotAvailableException` for a view that is neither there nor registered with `Filament\Inertia\ComponentRegistry::registerComponents()` / `registerPages()` (`ComponentRegistry::checkViews(false)` turns the check off).

## Round 1: vertical slice

A panel with `->react()` serves one resource end to end, with no Livewire request in the path and no application build step.

**In scope**

- Panel shell: sidebar navigation, topbar with user menu, page header with heading, breadcrumbs and header actions; light and dark.
- Login (email and password) and logout.
- Resource pages: list, create, edit.
- Schema layout: `Section`, `Grid`, `Group`.
- Fields: `TextInput`, `Textarea`, `Select` (static options, single), `Checkbox`, `Toggle`, `DatePicker` (native input), with labels, helper text, required marker, validation errors and affixes on `TextInput`.
- Reactivity: all three tiers above.
- Table: `TextColumn` (with badge and date formatting as already supported server-side), `IconColumn`, search, sort, pagination, one `SelectFilter`, record actions, empty state.
- Actions: `CreateAction` (as link), `EditAction` (as link), `DeleteAction` with confirmation modal, a custom action with a modal form, one bulk action.
- Notifications from flash data.
- Custom components through the existing JS renderer contract.

**Out of scope this round**

File uploads, rich editor, repeater, builder, relation managers, infolists, widgets and dashboard, global search, tenancy, clusters, database notifications, MFA and the other auth pages, import/export actions, the Vue and Svelte adapters, the native custom-component registry's user Vite entry, and Livewire-style testing helpers (`livewire(...)->callAction()` equivalents).

**Milestones** — commit and push after each.

0. **Spike.** Add `inertiajs/inertia-laravel` and the front-end toolchain; `->react()`; an Inertia controller that instantiates one fixture page outside Livewire, serialises a two-field schema and renders it in React with the existing CSS. Confirms the host approach, the no-build asset delivery and UI SDK's usability. Report findings in this file under "Findings" before continuing.
1. **Schemas and forms.** Serialisation for the in-scope components; form state store; create and edit submission with validation errors; the three reactivity tiers.
2. **Actions and notifications.** The action endpoint, modals, confirmation, modal forms, flash notifications.
3. **Tables.** Serialisation, query-string state, partial reloads, filters, record and bulk actions.
4. **Panel shell and auth.** Layout, navigation, login, logout, resource page routing for `->react()` panels.
5. **Custom components** through the JS renderer contract, and the missing-component placeholder.

**Tests**

- Pest feature tests for the HTTP layer using Inertia's testing assertions: page props, form submission and validation errors, table query parameters, action authorisation (hidden / disabled actions cannot be called), schema refresh.
- Pest unit tests for serialisation of each in-scope component and for `When`.
- JavaScript unit tests (`node --test`, as the repository already does in `tests/js`) for the expression evaluator and the form state store.
- One Pest Browser test walking the slice: log in, list, search, create with a validation error then success, edit, delete through the confirmation modal.
- The existing Livewire test suite must still pass; run the affected directories after each milestone.

Follow `AGENTS.md` for naming, fluent API patterns, test naming and code style. Run `composer cs` on changed files.

## Later rounds

Uploads; repeater and builder; infolists; widgets and dashboard; relation managers; rich editor; remaining auth pages; tenancy and clusters; global search; database and broadcast notifications; native custom-component registry with the user Vite entry and a shadcn registry; Vue adapter; Svelte adapter; upgrade script that flags `Get`-injecting closures and Livewire-only calls; removing the Livewire path.

## Findings

### Milestone 0 (spike): the gate passes

**Host approach: feasible with the conditional base.** `tests/src/Fixtures/Inertia/Pages/SpikePage.php` is an ordinary `class SpikePage extends Page` with a `form()` (Section, TextInput, Select, Textarea with helper text, Toggle), a `content()` with a `Form` whose submit handler is `save()`, `mount()` filling the form, and `save()` calling `$this->form->getState()` and sending a notification. The same file is served:

- in the mixed install (`tests/src/Inertia`), where `Host` is `LivewireHost extends Livewire\Component` and the object is driven outside the Livewire lifecycle by `HostLifecycle` and `PageController`; and
- in the Inertia-only process (`phpunit.inertia-only.xml`, `tests/src/InertiaOnly`), where `Host` is the plain `PlainHost`, the Livewire service provider is not registered and `tests/inertia-only-bootstrap.php` wraps Composer's autoloader so no `Livewire\` class can load. Rendering, submitting and validating the page load no `Livewire\` class and do not even try to (the tests assert both).

Mixed-install guards (`tests/src/Inertia/MixedInstallTest.php`): the `react()` panel's route action is `PageController` with no `Livewire\` middleware, the panel queues no Livewire component, and a GET and a submit fire no Livewire lifecycle event (`mount`, `hydrate`, `call`, `render`, `dehydrate`, `request`, `response`) and emit no Livewire script or `wire:` attribute. Livewire panels in the same application are unaffected.

What it took in the core, beyond the new `packages/inertia`:

- `BasePage extends Host`; `InteractsWithTable` and `InteractsWithSchemas` use the aliased `WithPagination` / `WithFileUploads`.
- Service providers (`support`, `schemas`, `forms`, `actions`, `notifications`, `panels`) and `PublishNotifications` register Livewire hooks, components, testing mixins and persistent middleware only when `HostResolver::usesLivewireBase()`. Panels skip Livewire component registration and persistent middleware for `->react()` panels.
- `Livewire\Component & HasSchemas` type declarations in `schemas` (`getLivewire()`, and the `hiddenOn()` / `visibleOn()` / `disabledOn()` / singular-relationship closures) became `HasSchemas`, which every host already implements. This widens a public return type; subclasses that narrow it still work.
- `PlainHost` keeps `Livewire\Component`'s untyped method signatures, because Filament traits override some of them (for example `getPropertyValue()`).
- Views compiled in a process with Livewire contain calls to its Blade extensions, so the Inertia-only test process compiles views into its own directory. An application only ever has one install state, so this only matters in the monorepo.

Recommendation: keep the **conditional base**. It met every requirement here (byte-identical user classes in all three states, no Livewire class in an Inertia-only request), and the cost is concentrated in a few seams (`Host`, `HostContext`, the two aliased traits, provider guards). Separate page hierarchies per driver sharing traits would duplicate every page class (`Page`, `EditRecord`, `ListRecords`, …), and users would have to change `extends` when switching drivers; it remains the fallback if a later round finds a Livewire behaviour that cannot be mapped onto the host context.

**Asset delivery with no application build: works.** The React bundle (React, `@inertiajs/react`, UI SDK and Filament's components, about 420 KB minified, not yet split) is built by `bin/build.js` into `packages/inertia/dist/react/app.js`, registered as `Js::make('react', …)->module()->loadedOnRequest()` under `filament/inertia`, published by `php artisan filament:assets` to `public/js/filament/inertia/react.js` and loaded by the root view `filament-inertia::app` with the existing theme CSS (`@filamentStyles`, the panel theme, fonts, colour variables, dark mode script). The Pest Browser test publishes the assets, opens `/react/spike`, toggles the switch, submits, sees the notification, keeps the typed state, clears the name and sees the validation message; the screenshot shows the Section, inputs, select, toggle, helper text, error state and toast styled exactly as the Blade versions.

**UI SDK: usable, licence compatible.** `@ui-sdk/core` and `@ui-sdk/react` are Apache-2.0, which can be distributed in an MIT-licensed package provided the licence and notice are kept: the bundle starts with a banner naming them and the licence (UI SDK's files carry no licence comment of their own), and the full Apache-2.0 text should ship with the package before a release. They are unstyled, need React 19 (the repository already has it), have no providers or portals, and accept `className`, so Filament's `fi-*` classes and markup apply. The Toggle field uses UI SDK's `Switch` (role, keyboard, hidden native input) with Filament's classes and inner markup, verified in the browser. Caveats: the packages are beta, and the latest version (`0.1.0-beta.24`) was refused by the npm minimum-release-age policy, so `0.1.0-beta.18` is pinned exactly.

### Milestone 1 (schemas, forms, reactivity)

- **`When`** (`Filament\Schemas\Expressions\When`, `FieldCondition`) is accepted by `visible()`, `hidden()` and `disabled()`, as is `RawJs` by `visible()` and `hidden()` (it maps to `visibleJs()` / `hiddenJs()`). The server evaluates `When` with `$get()` semantics; the browser evaluates the same JSON (`core/expressions.ts`), with matching loose equality (enums by value, numbers and numeric strings equal, blank values equal). `disabled(When)` is sent as `disabledWhen` and applied in `SchemaComponent`.
- **Resource pages.** `CreateRecord` and `EditRecord` work unchanged in a `react()` panel (`tests/src/Fixtures/Inertia/Resources/Posts`): create with validation errors, create and redirect (303) to the edit page with the "Created" notification, "Create & create another", edit and save, 404 for a missing record. It needed `Action::toFrontendArray()` (button, link, icon button and badge views, with classes from the same colour maps as Blade), an `Actions` schema component in React, key bindings (`mod+s`), and `InteractsWithParentRecord` no longer asking Livewire whether the route is a Livewire route when the page is driven outside Livewire.
- **Action clicks without the action endpoint.** A URL opens, `submit()` submits the form, `action('method')` posts that method to the submit endpoint (allowed only for a visible, enabled action in the page's content schema), and `alpineClickHandler()` / `actionJs()` strings run as developer-authored JavaScript (the "Cancel" button's `history.back()`). Closure actions and modals are milestone 2.
- **`$old` and `afterStateUpdated()` outside Livewire.** `HasState` used `Livewire::isLivewireRequest()` and Livewire's `store()`; they now ask the host's `HostContext` first (`isUpdateRequest()`, a request store), and fall back to Livewire only for a Livewire host. `PageController` marks submits and schema refreshes as update requests.
- **`$inertia`** is injected into closures wherever `$livewire` is (schemas, components, actions, action groups, tables, columns, table layout components, filters, summarisers, groups), resolved by `HostResolver::resolveInertiaClosureDependency()`. While Livewire drives the host the name is left unresolved, so Filament's existing rule for an unresolvable closure dependency applies: the parameter's default value if it has one, `null` if it is optional or nullable, otherwise a `BindingResolutionException` ("… but [$inertia] was unresolvable"). `$livewire` keeps working in both drivers. (Milestone 1 named this injection `$page`; it was renamed and `$page` removed, since nothing was released.)
- **Inertia-only process** now also covers a schema refresh and a create, follow-redirect and save of a resource, with no `Livewire\` class loaded.

### Livewire coupling in the core (rough counts over `packages/*/src`, before this round)

| Package | Files referencing `Livewire\` | Livewire attributes (`#[On]`, `#[Locked]`, …) | `Livewire::` / `livewire()` calls | Classes extending `Livewire\Component` | `wire:` / `$wire` / `Livewire.` in `src` / `resources` |
| --- | --- | --- | --- | --- | --- |
| support | 6 | 1 | 2 | 0 | 179 / 166 |
| schemas | 17 | 5 | 6 | 1 | 39 / 17 |
| forms | 14 | 23 | 3 | 2 | 118 / 53 |
| tables | 22 | 7 | 2 | 1 | 121 / 47 |
| actions | 8 | 16 | 4 | 0 | 50 / 5 |
| notifications | 7 | 12 | 4 | 2 | 1 / 19 |
| widgets | 5 | 2 | 1 | 1 | 2 / 16 |
| panels | 45 | 46 | 15 | 6 | 8 / 43 |
| infolists | 3 | 1 | 0 | 0 | 6 / 6 |

Also: 55 files `use Livewire\Component`, mostly as a type; 21 `Livewire\Component & Has…` intersection types and 11 bare `Component $livewire` parameter types (the `schemas` ones are fixed; the `actions`, `forms` and `panels` ones raise a `TypeError` with `PlainHost` and are fixed as each milestone reaches them); every service provider registers Livewire components, hooks or testing mixins. The Blade views are the bulk of the `wire:` usage and are not touched by the Inertia path, which renders React instead. Physically moving this code into `filament/livewire` is a later round; this round guards it so it is inert without Livewire.

### Deviations from the plan, and why

- **Composer packages.** `filament/inertia` exists (`packages/inertia/composer.json`, wired into the root autoload and `require-dev`). Since round 2, `filament/livewire` exists too and is the only package requiring `livewire/livewire` (see "Composer split"); the Livewire source files have not moved out of the core packages, which keeps the fork rebasable on upstream.
- **Front-end source and bundle in `packages/inertia`**, not `packages/panels/resources/inertia` (coordinator decision).
- **esbuild, not Vite.** The repository builds every bundle with esbuild in `bin/build.js`; the React bundle is one more entry (`jsx: automatic`, ESM). Vite only matters for the later user-owned entry.
- **The view name is the front-end component name.** Milestone 1 named a component's front-end component separately (`$frontendComponent`, with `getDefaultFrontendComponent()` on each built-in and a server-side `missing` type). That was replaced by the view name, so classes need no second name. Built-in schema components and fields in 5.x have no `$view` (they render embedded HTML, and giving them one would switch Livewire to Blade rendering), so their name is the one their embedded HTML is overridden with, `$publishedViewOverrideCheckPath`; the few with neither (`EmbeddedSchema`, `EmbeddedTable`, `RenderHook`) are keyed by class. Findings has the cases this raised.
- **Serialised shape.** `['type' => …, 'key' => …, 'statePath' => …, 'props' => […], 'schemas' => ['default' => …, 'below_content' => …]]` instead of `component` / `children`: child schemas are named slots (`after_header`, `footer`, `below_content` for helper text…), as on the PHP side. Grid and colour classes are computed on the server with the same attribute-bag helpers as Blade, so the markup matches.
- **One route per page, endpoint chosen by header.** Instead of sibling routes (`{page}/actions`, `{page}/schema`), the page route accepts `GET`, `HEAD` and `POST`, and a `POST` picks its endpoint with `X-Filament-Endpoint` (`submit` today). Sibling paths could collide with resource routes and record keys, and one route guarantees the endpoint runs exactly the page's middleware and authorisation.
- **Submissions render instead of redirecting back.** A successful submit returns the page as the method left it (unless it redirects), and validation errors are rendered into the `errors` prop without a redirect. Redirecting back would mount the page again and lose the submitted state, which Livewire keeps.
- **Notifications** are a shared Inertia prop (`filament.notifications`) filled from the existing `NotificationMailbox`, rather than flash data, so notifications sent by `Notification::send()` work unchanged in both drivers.
- **Schema refresh is an Inertia visit, not `useHttp` with state patches.** The response is the whole page re-rendered (schema and state), applied by Inertia with `preserveState`; edits typed while the request is in flight are replayed on top. This reuses the submit path and its tests; state patches can replace it if payload size matters.
- **Form footer actions are rendered** as part of milestone 1, because create and edit pages cannot be submitted without their footer actions; the `fi-sc-actions` sticky behaviour is not implemented yet.
- **(Superseded in round 2, see "Actions, Inertia-native".) Actions reuse Livewire's mounted-action stack instead of a JSON modal endpoint.** The plan had `useHttp` returning the modal schema and a redirect back after running. The browser instead keeps `$mountedActions` (name, arguments, context, data) and sends it with each action request; the page restores it with the same methods a Livewire request uses (`updatedInteractsWithActions('mountedActions')`, `unmountUnavailableActions()`, `mountAction()`, `callMountedAction()`), so nested actions, `fillForm()`, `cancelParentActions()`, record resolution and authorisation all run the existing code. Opening a modal is a partial reload, running one renders the page (like submissions), and notifications stay a shared prop.
- **Table cells are data, rendered by a React component per column type.** A column sends its configuration once per table (`Column::toFrontendArray()`) and each cell its displayed data (`toFrontendCellArray()`: the cell's classes and the column's `getFrontendCellProps()`), evaluated as its embedded HTML evaluates it, with classes and colour styles from the same helpers (`Frontend::attributes()`), icons through the icon map, and HTML only for `Htmlable` text. `TextColumn` and `IconColumn` have React components (`components/table/columns.tsx`) that emit the same `fi-ta-*` markup; other column types (editable columns, `ImageColumn`, `ColorColumn`, `ViewColumn`) send no cell data, show the placeholder, and throw `ViewNotAvailableException` in tests until they get components. No Blade view renders during an Inertia request for a list page (the root view aside), and no column `toHtml()` is called.
- **Records per page live in the URL** (`perPage`) in the Inertia driver, so a partial reload has all of the table's state; Livewire keeps them in the component's state.
- **SSR** is not set up; the root view renders client-side only.
- **`@vitejs/plugin-react`** was not needed and is not installed.

### Environment notes

- `api.github.com` and `codeload.github.com` return 403 through this environment's proxy, so Composer installed from git sources (`--prefer-source`); `phpstan/phpstan` has no source in the lock and was cloned at the locked commit into Composer's cache.
- Pest Browser needs Playwright's Chromium 1255 (`playwright` 1.65 in `node_modules`), but the machine has 1243; browser tests ran with `PLAYWRIGHT_BROWSERS_PATH` pointing at a directory that links 1255 to 1243. `playwright install` was not run.
- Commands: `vendor/bin/pest tests/src/Inertia` (mixed install, part of the default run), `composer test:inertia-only` (Inertia-only process, also a step in `tests.yml`), `node --test tests/js/inertia-core.test.js` (part of `npm run test:js`), `node bin/build.js`. `inertia` is in the monorepo split matrix.
- `HasSchemas` now declares `getId()`, `dispatch()` and `redirect()`, which schemas already called on their host; every implementer (Livewire components and both host bases) has them.

### The view name as the component name (after milestone 1)

- **`view('name', $viewData)` / `viewData()`.** Plain data (scalars, `null`, arrays of them) is sent as the `viewData` prop. Anything else (models, objects, views) is left out and its keys are listed in `omittedViewData`, so no object is ever serialised by accident; a component that needs such data gets it through `getFrontendProps()` in its class.
- **Dynamic views.** Actions are keyed by the Blade component they render with (`filament::components.button.index`, `.link`, `.icon-button`, `.badge`), all registered to the same React `Action`, which also receives a `view` prop (`button`, `link`…). Action groups use the same view names, so action nodes carry `kind: 'action'` to tell them apart. A custom `->view()` on an action becomes its type, and shows the placeholder until registered. `Group` shares `Grid`'s override name (`filament-schemas::components.grid`), which renders the same. Components that pick their override name at runtime (`Repeater` simple / table, grouped `ToggleButtons`) get a different type per variant, which matches how they render; they are out of scope this round. Table column variants are handled in milestone 3.
- **Custom pages.** The Inertia component of a page is its `$view` (`filament-panels::pages.page` for `Page`), so a page with its own `protected string $view` maps to a React page registered under that name; until it is, the page renders as a standard Filament page with the placeholder in place of its content, and throws in tests.
- **`JsComponent` / `JsField`** keep their renderer contract and are registered by class (they have no view or override name) to the React components that mount the renderer (milestone 5).
- **The test check** walks the serialised page once (component nodes have `props` and `statePath`, actions have `kind`), so it costs one array walk per response and only runs when `ComponentRegistry::shouldCheckViews()`: by default when `app()->runningUnitTests()`. The monorepo's test environment is `self-testing`, so its Inertia test cases turn the check on explicitly.

### Milestone 2 (actions, modals, notifications)

- **Action endpoint** (replaced in round 2). `PageController::handleAction()` restores the stack sent as `_mountedActions` (only its shape is checked; every entry is resolved and authorised again by the page), then mounts or calls. `unmountUnavailableActions()` drops an entry whose action is missing, hidden, disabled or unauthorised, and `CanBeDisabled::isDisabled()` already counts hidden as disabled, so neither a hidden nor a disabled action can be opened or run (tested for both). Livewire-only steps in `InteractsWithActions` (partial rendering of the action's schema, `forceRender()`) are skipped when the host is driven outside Livewire, and the redirect check asks the host context instead of Livewire's `store()`.
- **What a click does** is sent with each action: `mount` (name, arguments, context, or `null` when the click does something else or the action is disabled), `opensModal` (a hint for asking only for the modal props), `callsMountedAction` (a modal's submit button without a form wrapper, `callParent()`), `closesModal` (the cancel button) and `arguments`. A modal with a form wrapper renders its window as a `<form>`, and its submit button (`submit: 'callMountedAction'`) submits it.
- **Modals** (`Action::toFrontendModalArray()`, React `Modal`) emit the `filament::components.modal` markup and classes (`fi-modal`, `fi-modal-close-overlay`, `fi-modal-window-ctn`, `fi-modal-window` with alignment and width, header with close button, icon, eyebrow, heading, description, content, footer actions), with the Blade component's defaults for width and alignments. Behaviour comes from UI SDK's `Dialog` (and `AlertDialog` for `requiresConfirmation()`): the `fi-modal` element is the dialog's content, in the top layer, with focus trapped and the page inert; Escape closes unless `closeModalByEscaping(false)`; clicking away closes from the window container's own click, as Blade's `x-on:click.self`, because the overlay is inside the dialog's content. Not done: enter and leave transitions, sticky header and footer behaviour beyond the classes, `modalContent()` given as a Blade view (shown as the "not available" placeholder; `Htmlable` content is sent as HTML), custom modal header and footer views.
- **Modal form state** lives in the page's form store under `mountedActions`, so fields bind to `mountedActions.{i}.data.*` like the Livewire state paths, and errors land on them unchanged. Field ids follow the schema key (`mountedActionSchema0.name`), as in Blade.
- **A response whose `actions` prop equals the previous one produced no React update** (seen when a modal opened again after being closed in the browser; Inertia appears to keep the previous prop object), so action responses are applied from the visit's `onSuccess` as well as from the prop.
- **Header actions and breadcrumbs** are part of `Page::toFrontendArray()` (visible `Action`s only; action groups wait for the dropdown in milestone 4), rendered with the `fi-header` / `fi-breadcrumbs` markup. Breadcrumbs made the fixture resource need an index page, as it would under Livewire, so `ListPosts` was added ahead of milestone 3.
- **`DeleteAction`** on the edit page works unchanged: confirmation modal, soft delete, redirect to the index.
- **Not supported yet** (round 1; `live()` fields in modals and action groups are supported since round 2): `live()` fields inside a modal (the schema endpoint fills only page state paths, so it refuses them), action groups, `->url()` actions that open in a modal, and actions on schema components other than the page header and form footers (milestone 3 adds table record and bulk actions).
- **Tests:** `tests/src/Inertia/ActionsTest.php` (header actions serialised, closure action with `$inertia`, confirmation, partial reload only when a modal opens, modal form validation and run, redirect, hidden and disabled actions refused, bad requests, `DeleteAction`, and a browser walk: closure action, modal form with a validation error, cancel, Escape, confirm). The Inertia-only process covers mounting, validating and running a modal action, a closure action and `DeleteAction`. In the browser, Playwright's key press does not return when the key removes the focused element, so the Escape step dispatches the key event from the page; and a toast covers the header actions until it is closed, as in Blade.

### Milestone 3 (tables)

- **`table` prop.** `ListRecords` works unchanged: its `EmbeddedTable` component is a React component that renders the page's separate `table` prop (`Table::toFrontendArray()`, `Filament\Tables\Table\Concerns\SerializesToFrontend`), so search, sort, filters and pagination reload only that prop. `RenderHook` sends its output as HTML. Column headers, cell classes and row classes come from the same attribute bags as Blade (`Column::getCellAttributeBag()` was split out of `getCellAttributesHtml()` for this), and the markup follows the Blade table (`fi-ta`, `fi-ta-header-toolbar`, `fi-ta-search-field`, `fi-ta-filters-dropdown`, `fi-ta-selection-indicator`, `fi-ta-table`, `fi-pagination`, `fi-ta-empty-state`).
- **Query string state.** `Filament\Inertia\Hosts\QueryStringState` fills public properties that carry Livewire's `#[Url]` attribute (read by name, so it works without Livewire installed) after the `initialize` hooks and before `mount`, as Livewire does, plus `tableRecordsPerPage` as `perPage`. A value is accepted only when it fits the property's type (arrays only for array properties; for untyped ones, only when the default is an array; records per page only as a positive whole number or `all`), so a crafted URL cannot raise an error. Changing the search (debounced as the table's `searchDebounce()`, or on blur), a sort header (ascending, descending, unsorted, as `sortTable()` cycles), the filters, the page or the records per page navigates with `preserveState` and `replace`, and every change except the page resets the page.
- **Filters.** The filters form is bound to the page's store at the filters form's state path (`tableDeferredFilters` when deferred, the default), seeded from the table prop. "Apply filters" sends the form's state as `filters[…]`, "Reset" removes it; both are handled in the browser, through an `onClick` override on the React `Action`. The dropdown is UI SDK's `Popover` with the `fi-dropdown` markup. Live (non-deferred) filters and the modal and above/below-content filter layouts are not done.
- **Record and bulk actions** use the milestone 2 action endpoint with the context the actions already carry (`recordKey` and `table`; `bulk` for bulk actions). The browser keeps the selected keys and sends them as `_selectedTableRecords`; the page uses them only to scope its own selection query, so a bulk action receives only selected records that the table's query (with its search and filters) returns. A record action resolves its record through `resolveTableRecord()`, which applies the table's query and filters (not the search, as under Livewire). The selection is cleared after an action runs. Bulk action groups are flattened, as action groups are not rendered yet. "Select all" across pages, grouping, reordering, summaries, column manager, toggleable columns, record click actions (as opposed to URLs) and stacked mobile layout are not done.
- **Inertia-only process.** `TablesServiceProvider` registers its Livewire testing mixins only when pages use the Livewire host base, as the actions and forms providers already did, so the Inertia-only test case can load it (translations and views) without a `Livewire\` class.
- **Tests:** `tests/src/Inertia/TablesTest.php` (the table prop and its columns, cells, actions, filters and pagination; search, sort, filters, page and records per page from the query string; values of the wrong type ignored; partial reload; empty state; record action through its confirmation modal; record action refused for a record outside the filtered query; bulk action limited to selected records the query returns; and a browser walk: paginate, sort, search, clear, filter, select two records, bulk delete, record delete to the empty state). The Inertia-only process covers search, a partial reload with a filter, a record action and a scoped bulk action. `tests/js/inertia-core.test.js` covers the query string builder and the pluralised selection label.


### Milestone 4 (panel shell and auth)

- **Layout.** A signed-in user's layout is the shared `filament.layout` prop (`Filament\Inertia\Serializers\LayoutSerializer`): home URL and brand, the panel's navigation groups and items (label, URL, icon or active icon, active state, badge with its colour classes, collapsible groups), the user's name and avatar, the user menu items (before and after the theme switcher, as the Blade user menu splits them by sort) and the theme switcher. React renders it with the Blade layout's markup (`fi-topbar`, `fi-sidebar`, `fi-sidebar-group`, `fi-sidebar-item`, `fi-user-menu`, `fi-theme-switcher`, `fi-main` with the panel's max content width) and sets the `fi-body-has-*` classes on `<body>` while mounted. Sidebar items and the logo are Inertia links. The user menu is UI SDK's `Popover`; signing out is an Inertia `POST` to the logout URL, which redirects to the login page. The theme is stored under the same `localStorage` key as Blade (`filament:theme:mode`) and applied by toggling `dark` on `<html>`; the root view already applied it before the first paint. The sidebar is open on desktop and closes on mobile after a visit; it is not collapsible on desktop yet, and its state is not remembered.
- **Simple pages.** `SimplePage` (`filament-panels::pages.simple`) is a React page that renders the simple layout (`fi-simple-layout`, `fi-simple-header` with logo, heading and subheading) with the page's content schema. `SimplePage::toFrontendArray()` adds `hasLogo` and the max width class.
- **Login.** The panel's login route is now registered through the panel's front-end driver when its action is a page class (the Livewire driver registers the same `GET` route as before), so the login page is served like every other page. `Login::authenticate()` runs unchanged through the submit endpoint; a `Responsable` or `Response` that a submit method returns (the `LoginResponse`) is now sent, with redirects as `303`. Rate limiting, the timebox, wrong credentials (a validation error on `data.email`), the intended URL after login, and `canAccessPanel()` all run the existing code. Multi-factor challenges, password reset, registration and email verification pages are out of scope this round.
- **Logout** goes through the existing `LogoutController`; nothing changed on the server.
- **Same-site action URLs** (such as `EditAction` and `CreateAction` links) are visited through Inertia instead of a full page load. A same-site URL that is not an Inertia page would show Inertia's non-Inertia response dialog; a later round can mark such URLs.
- **`originalRequest`** (used by navigation items to tell the active page) asked Livewire whether the route is a Livewire route; it now skips that when pages do not use the Livewire host base, so the Inertia-only process can render the navigation.
- **Empty tables** have no pagination footer, as in Blade (`hasRenderPagination()`).
- **Not done:** global search, database notifications, tenant menu, top navigation, collapsible sidebar on desktop, sidebar footer and render hooks of the layout, user menu items with actions (rather than URLs; done in round 2), the revealable password field's buttons.
- **Tests:** `tests/src/Inertia/PanelShellTest.php` (a guest is sent to the simple login page; wrong credentials, then sign-in to the intended URL; the layout prop; sign-out; and a browser walk: sign in with a wrong then right password, navigate from the sidebar, switch to the dark theme, sign out). The Inertia-only process covers login, the layout prop and logout.

### Milestone 5 (custom components and the placeholder)

- **`JsComponent` and `JsField`** are mounted by React (`components/js-renderer.tsx`) through the shared `createJsRenderer()` in `packages/support/resources/js/js-renderer.js`, the same module the Alpine components use, so a renderer written for 5.x (a mount function, or a module URL default-exporting one, returning `update()` and `destroy()`) runs unchanged. A renderer given as `RawJs` is sent as `{code}` and evaluated as an expression, as the Blade view inlines it into `x-data`; a string is sent as `{url}` and imported relative to the document. Their `getFrontendProps()` add the renderer, its configuration, and the loading and error labels; the markup is the `fi-async-component` wrapper of `HasLoadingPlaceholder` (loading status, content, `fi-async-component-error` alert). The renderer is mounted once per definition and gets later props through `update()`.
- **Props and utilities.** A JS field gets the same props as under Livewire (`id`, `ariaDescribedBy`, `isDisabled`, `isReadOnly`, `isRequired`, `isInvalid`, `isLive`, `isLiveOnBlur`, `value`, `configuration`, `onChange`, `onBlur`); a JS component gets `id` and `configuration`. `onChange()` writes the store and, for a live field, refreshes the schema with the same debounce and on-blur handling as other live fields, so a `rendererConfiguration()` closure that reads other state is evaluated again. The utilities are `$get()`, `$set()` (with `isAbsolute` and `isLive`), `$state` and `$statePath`, over the page's form store. **Deviation:** `$wire`, `$callSchemaComponentMethod()` and the exposed schema component methods are not provided; a renderer that calls the server needs an Inertia equivalent in a later round. The loading placeholder is an empty `fi-loading-placeholder-content`, not a custom `loadingPlaceholder()` view.
- **The placeholder** for a view with no registered React component (milestone 1) is now covered in the browser: a custom page view renders as a standard page with the "is not available in the React front end" note in place of its content, and the server throws `ViewNotAvailableException` in tests unless the check is turned off.
- **Tests:** `tests/src/Inertia/JsRendererTest.php` (field and component props; the configuration evaluated again after a live change; a browser walk: the RawJs field and the module-URL component render, typing updates the preview through the live refresh, saving sends the notification, clearing shows the required error; and the placeholder in the browser). The Inertia-only process covers rendering, refreshing and submitting the JS renderer page.

### Round 1 slice test

- `tests/src/Inertia/SliceTest.php` walks the slice in the browser: a guest visiting the list is sent to the login page, signs in and lands on the list, searches, opens the create page from `CreateAction`, submits it empty (required error on the title), creates the record (redirected to its edit page), renames it and saves, then deletes it with `DeleteAction` through its confirmation modal and is redirected to the list without it.

### Tables as data

- A column's front-end type follows the rule for other components, but columns have neither a `$view` nor an override path, so the type is the class that declares `toEmbeddedHtml()`: `BadgeColumn`, `BooleanColumn` and application subclasses use their parent's component, a subclass with its own embedded HTML needs its own, and `ViewColumn` uses its view.
- Lazy-loaded state (`->lazy()`) is evaluated when the cell is serialised; there is no deferred cell yet.
- Only the `class` and `style` of extra attributes are sent; other attributes (`data-*`, `x-*`) are dropped.
- `$paginator->render()` created the `pagination::tailwind` view for the page links; the links are now built with `UrlWindow`.
- Tooltips use UI SDK's `Tooltip` inside a `tippy-box` (`components/tooltip.tsx`), without the arrow. Action tooltips still use `title`.
- Copying matches `filamentCopyable`: inside a cell's link or button the message shows without waiting for the clipboard, so headless browsers that refuse clipboard writes still show it.
- Not yet rendered in the table: filter indicators, table render hooks, column actions given as a closure or a page method name, and record actions that are page methods.
- Server-rendered HTML elsewhere in the Inertia path: render hooks (`RenderHook::getFrontendProps()`), `Htmlable` text in `Frontend::text()` (a `View` given as text is rendered with Blade), modal content in actions (`Htmlable` modal content), and the root view.

## Round 2

### Demo application

- `bin/setup-inertia-demo.sh` was run against a fresh `laravel/laravel` skeleton (Laravel 13) outside the repository, and login, the list (pagination, search, sort, filter), create (the `live()` field and the `When` condition), edit, delete through the confirmation modal, the record action's modal form (validation error, then success) and the bulk action were driven in Chromium. The fresh install needed no change to the packages: everything the slice uses resolved from the published assets and the packages' own service providers. What it did show: Composer needs `minimum-stability: dev` (with `prefer-stable`) for the path repository's branch versions, and a toast covers the page's header actions until it is closed, as in Blade.

### Actions, Inertia-native

- **Opening is a read, running is a write.** See the request table. Real requests from the demo application: opening a record action in a group, `GET /admin/tasks?_action={"name":"postpone","context":{"recordKey":"1","table":true},"arguments":{},"data":{},"parents":[]}` (URL-encoded, with `X-Inertia-Partial-Data: actions,filament,errors` and `X-Filament-Endpoint: action`); running it, `POST /admin/tasks` with `{"_action":{"name":"postpone","context":{"recordKey":"1","table":true},"arguments":{},"data":{"days":"3"},"parents":[]},"_arguments":{},"_state":{…},"_selectedTableRecords":[]}`. The browser URL is kept with Inertia v3's `preserveUrl` (plus `replace`, so no history entry is added).
- **No stack between requests, no opaque stack from the browser.** Each level is a name, a context, arguments and form data. `Filament\Inertia\Http\ActionIdentity` refuses anything else with `400`: a level without a name, arguments, context or data that are not maps, context keys other than `recordKey` (string or integer), `table`, `bulk`, `userMenu` (booleans) and `schemaComponent` (string) — Filament's own `mountedFromUrl` is never accepted from a request — and more than 20 levels. The page then rebuilds Filament's `$mountedActions` from them and resolves and authorises every level again (`unmountUnavailableActions()`), so a hidden, disabled or unauthorised action or parent, a record the table query does not return, a schema component that does not exist and a nested action that does not belong to its parent are all refused (tested). Whether the target has a modal is decided on the server by resolving it on top of its parents (`probeMountedAction()`), never from the browser's hint.
- **What a nested action sends.** The parents' form data is always sent with a nested action, when opening and running it. Deviation from "only if its closures need it": which closures read it cannot be known reliably before they run (`$get` in a nested schema component's action reads the parent modal's state, `fillForm(fn (array $mountedActions) …)` and `getRawData()` read it, and a schema component action in a modal writes to it with `$set`), and the data is the user's own form input, validated by the parent's schema when the parent runs and never used to resolve or authorise an action. The fixture's nested `suggest` action fills its form from the parent's typed title.
- **Endpoint selection.** `X-Filament-Endpoint` was kept, with the same values for every request (`submit`, `schema`, `action`), because it works the same way for a `GET` and a `POST` and keeps payload fields per endpoint. A `GET` opens an action only when it also carries `_action`: a browser that follows a redirect sends the redirected request's headers again (this broke the redirect after signing in, found by the demo app), so the header alone shows the page.
- **Deep links.** On a full page visit, `mountDefaultActions()` runs when `shouldMountDefaultActions()` says so, which is Filament's own logic (an action without a modal is never run from a URL). `QueryStringState` now accepts arrays for untyped `#[Url]` properties documented as `@var mixed` (the default action arguments and context). The `actions` prop lists the parameter names (`defaultActionParameters`) and the browser removes them with a client-side `router.replace()` once the last modal closes, so reloading does not open the modal again.
- **`live()` fields in modals** work through the schema endpoint (above); the modals come back with the hooks' changes, and edits typed while the request is in flight are applied again on top (the browser keeps them until its next request starts, as a response can be applied twice: from the visit's `onSuccess` and from the prop).
- **Action groups** serialise through `ActionGroup::toFrontendArray()` (`Filament\Actions\Concerns\SerializesGroupToFrontend`): `kind: 'group'`, `type` the trigger's view (so a custom trigger view shows the placeholder), and the dropdown's trigger, placement, width, max height and lists as `toEmbeddedHtml()` splits them; button groups and groups without a dropdown are sent as their actions. Grouped actions use the `filament::components.dropdown.list.item` view (`view: 'grouped'`) with the dropdown item classes. React renders the dropdown with UI SDK's `Menu` (menu roles, keyboard, typeahead; nested dropdowns as submenus). Groups are rendered in header actions, record actions, empty state actions, modal footers and `Actions` schema components; bulk action groups are still flattened into the toolbar.
- **User menu items that are actions** are serialised as actions (dropdown item view) with the page as host and `userMenu: true` in their context; the page resolves an action with that context from the panel's visible user menu items only (`404` for any other name), never from its own actions, and a user menu item cannot be called without it. URL items keep working; signing out is a URL posted to (`shouldPostToUrl`, now part of every serialised action).
- **Cell actions** (a column's or record's action) do not know whether they open a modal, so the browser opens them first; one without a modal comes back with `shouldRun` and is then run.
- **Known limitations.** Notifications sent while a modal is open sit under the modal (the page is inert while a dialog is open, unlike Blade where the notifications live above modals); they can be read but not closed until the modal closes. A Pest Browser click on an element that the click removes (a menu item) returns normally, but closing a toast that another toast overlaps needs a selector naming the toast.
- **Tests:** `tests/src/Inertia/ActionsTest.php` (opening as a partial reload without running, `shouldRun`, validation keeping the modal and its input, halt and cancel, nested actions with parent data, refusal of hidden, disabled, unavailable parents and foreign nested actions, malformed and tampered identities, deep links, live modal fields, action groups, user menu actions, a schema component action with form state, and a browser walk through a group, a live modal field, a nested modal and a user menu action, checking the URL is unchanged, then a deep link closed back to a clean URL), `tests/src/Inertia/TablesTest.php` (record and bulk actions on the new requests, table deep links limited to the query's records, tampered table context), the Inertia-only process on the new requests, and the slice test unchanged. Screenshots: `inertia-action-group-open`, `inertia-nested-action-open`.

### Composer split

- **`packages/livewire` (`filament/livewire`)** requires `filament/filament`, `livewire/livewire` and `danharrin/livewire-rate-limiting`, and nothing else in the monorepo requires either (`filament/support` dropped both). It has no code: the Livewire driver is still switched on by Livewire's presence, through `HostResolver` (the single place that decides whether pages extend `LivewireHost`, whether providers register Livewire components, hooks, testing mixins and persistent middleware, and whether the `livewire` panel driver is registered). That was chosen over a service provider in the new package because the `Filament\Livewire\` namespace already belongs to `panels` (`Topbar`, `Sidebar`…), a provider would have nothing to do that the guards do not already do, and the decision has to be made before the first page class loads, which is earlier than providers boot. It is in the split matrix; the root `composer.json` needs no autoload entry for it, and now requires `danharrin/livewire-rate-limiting` itself, so the monorepo stays in the "both" state.
- **Rate limiting without the Livewire package.** Filament's pages and actions used `DanHarrin\LivewireRateLimiting\WithRateLimiting` and its exception. They now use `Filament\Support\Hosts\Concerns\WithRateLimiting` and `Filament\Support\Hosts\Exceptions\TooManyRequestsException`, aliases (like `WithPagination`) of that package's classes when it is installed, so application code catching its exception keeps working, and of Filament's own copies (`Filament\Support\RateLimiting\…`, same keys, methods and properties) when it is not.
- **What the fresh installs revealed.** `InfolistsServiceProvider` registered a Livewire testing mixin and `WidgetsServiceProvider` a Livewire hook unconditionally (neither was loaded by the monorepo's Inertia-only process); both are now guarded. A `GET` that follows a redirect carries the endpoint header of the request it answers (see "Actions, Inertia-native"). Outside the `local` environment a user must implement `FilamentUser` (the demo's user now does).
- **`->livewire()`** selects Livewire explicitly. Errors name the package: a `->react()` panel without the Inertia driver throws "The [id] panel needs the [inertia] front-end driver, which is not installed. Run `composer require filament/inertia`.", and a `->livewire()` panel without Livewire the same with `filament/livewire` (tested in the mixed process and the Inertia-only process). A panel with no framework call uses React when only `filament/inertia` is installed, as planned.
- **Proof: `bin/check-install-states.sh [inertia|livewire|both] [--directory=DIR] [--keep]`**, also a job (`install-states`) in `tests.yml`. For each state it builds a fresh Laravel application with `bin/setup-inertia-demo.sh` from path repositories, checks `vendor` and runs a feature test inside the application: `inertia` asserts no `vendor/livewire` and, over HTTP, signs in, lists (10 of 32), searches, sorts and filters, creates, edits, opens the delete modal with a partial reload and deletes, with no `Livewire\` class declared at the end; `livewire` asserts no `vendor/inertiajs` and that the login page and task list are Livewire pages (`wire:snapshot`) and `Inertia\Inertia` does not exist; `both` runs the React checks on `/admin` and the Livewire checks on a second panel at `/classic`. All three passed here. The Inertia-only application was also driven in Chromium (sign in, list, create with the live field and the `When` condition, edit, delete through the confirmation modal, a record action in a group with its modal form).
- **Still hard-depending on Livewire in the core** (inert without it, because nothing loads it, or guarded): the Livewire components (`TableComponent`, `Widget`, `RelationManager`, `FormsComponent`, `TableSelectLivewireComponent`, the notifications and database notifications components, `Topbar`, `Sidebar`, `SimpleUserMenu`, `GlobalSearch`, `LivewireHost`); the Livewire testing mixins (`Tests*` classes); `Livewire::` and `Livewire\store()` calls in `HasState`, `InteractsWithActions`, `HasRecords`, `HasBulkActions`, `HasQuery`, `CanUpdateState`, `InteractsWithPageTable`, `HasRelationManagers`, `EmbeddedTable`, `LivewireField`, `TableSelect`, `Page`, `ValidatePanelOrigin`, `PublishNotifications`, `HasComponents`, `HasMiddleware` and the partials hook (each either behind `HostResolver`/host-context checks or only reached from a Livewire request or a Livewire-only feature); the `make:livewire-*` commands; and every Blade view with `wire:` attributes. Relation managers and widgets in particular extend `Livewire\Component` directly, so they cannot be used in an Inertia-only application until they get a host like pages did.
