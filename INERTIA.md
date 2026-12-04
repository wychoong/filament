# Filament on Inertia: plan

Port Filament 5.x from Livewire + Alpine + Blade to Inertia with a JavaScript front end (React first, Vue and Svelte later), keeping the PHP configuration API.

## Principles

1. **The PHP fluent API stays.** Resources, schemas, forms, tables, actions, infolists and widgets are configured as they are today.
2. **Inertia-native, not a Livewire re-implementation.** No snapshot, no checksum, no generic "call a method on the component" protocol. Pages are visits, forms are form submissions, tables are GET visits with a query string.
3. **State lives in the browser.** The server is stateless between requests: it rebuilds the page from the route and record on each request.
4. **No build for built-in features.** Adding a field, column, filter or action in PHP never needs `npm run build`. Filament ships a prebuilt bundle, as it ships prebuilt Alpine components today. Only custom JavaScript components need the user's build.
5. **Same design language.** The front end emits the existing `fi-*` hook classes and markup structure and loads the existing compiled theme CSS, so the look and existing custom themes carry over.
6. **Alongside first, replace later.** The Inertia path is added next to the Livewire path and selected per panel with `->react()`. Livewire stays the default and its tests keep passing until the Inertia path reaches parity; removal is a later round. This keeps the fork rebasable on upstream.

## Decisions

### Selecting the front end

```php
$panel->react();   // later: ->vue(), ->svelte()
```

Stored as a `Filament\Enums\FrontendFramework` on the panel (`Livewire` by default). `->vue()` and `->svelte()` exist and throw a clear "not yet supported" exception this round. Switching framework mid-project is a migration for the user's custom components and `RawJs` strings; built-in features are unaffected.

### Serialising PHP objects

Every renderable object (schema, schema component, field, action, table, column, filter, notification, navigation item) can produce a plain array:

```php
['component' => 'forms.text-input', 'key' => ..., 'statePath' => ..., 'props' => [...], 'children' => [...]]
```

- Closures are evaluated on the server at serialisation time, exactly as Blade rendering evaluates them today.
- Only what the client needs is sent. Nothing sensitive (queries, model attributes not shown, closures) is serialised.
- Icons are resolved on the server to SVG and sent as a de-duplicated map per response, so every Blade Icons set keeps working.
- Props are named after the PHP getters (`getLabel()` → `label`), so the front-end contract is predictable for custom components.

### The host object: `$page` replaces `$livewire`

Schemas, tables and actions need a host (`HasSchemas`, `HasTable`, `HasActions`). In the Inertia path the host is still the user's page class, instantiated per request by an Inertia controller, outside the Livewire lifecycle: route parameters are assigned, `mount()` runs, form state is filled from the request body when there is one.

- Closures may inject `$page`. `$livewire` keeps working as a deprecated alias this round.
- Public properties are not persisted between requests. Anything Livewire would have locked is re-derived from the URL and re-authorised.
- Livewire-only calls on a page (`dispatch()`, `js()`, `skipRender()`, `#[On]`, `wire:` attributes) have no Inertia equivalent. Each must either be mapped (redirects, notifications) or fail with a clear exception; never silently ignored.

**Milestone 0 validates this.** If a `Livewire\Component` subclass cannot be driven cleanly outside its lifecycle, stop and report the options (for example a host contract with separate base page classes) before going further.

### Requests

Routes are registered once per panel page, parameterised. Defining an action, field or filter in PHP never registers a route.

| Interaction | Request |
| --- | --- |
| Open a page | `GET` page URL → `Inertia::render()` with layout props (navigation, user, theme) and page props (heading, header actions, schemas, table) |
| Submit a create / edit form | Inertia form `POST` / `PUT` to the page URL; validation errors in Inertia's error bag keyed by state path; success → redirect with a flash notification |
| Table search, sort, filters, pagination, tab | `GET` page URL with a query string, partial reload of the `table` prop |
| Open an action modal | One generic endpoint per page (`POST {page}/actions`), action identified in the body by name and context (table record key, schema component key, parent action, arguments); returns the modal's serialised schema as JSON (`useHttp`) |
| Run an action | Same endpoint with form data; returns an Inertia redirect back with flash data (notification), or validation errors |
| Server refresh of a schema | `POST {page}/schema` with current form state (`useHttp`); returns the re-serialised schema and state patches |
| File uploads (later round) | Standard multipart in the form submission, stored with Laravel's `UploadedFile`; no temporary-upload step |
| Notifications | Inertia flash data |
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
3. **Server refresh.** A closure that injects `Get` or `$state` (for example dependent `options()` from the database) needs the server. `->live()` keeps its name: when a live field changes, the client posts the form state to the schema endpoint and applies the returned schema and state patches. `afterStateUpdated(fn (Set $set) => …)` runs in that request.

### Front end

- Source in `packages/panels/resources/inertia/`:
  - `core/` — framework-agnostic TypeScript: protocol types, form state store, expression evaluator (`When` and `RawJs`), action client.
  - `react/` — the Inertia app, layout, component registry and built-in components.
- Built with Vite to `packages/panels/dist/inertia/react/` and registered through Filament's asset system, so `php artisan filament:assets` publishes it and applications need no build.
- **Behaviour** comes from UI SDK (`@ui-sdk/core`, `@ui-sdk/react`): dialogs, menus, selects, popovers, tabs, focus and keyboard handling. It is in beta; keep it behind our own components so it can be swapped. Read `node_modules/@ui-sdk/react/docs/llms.txt` before using it, and check the licence is compatible with MIT distribution. If it is not usable, stop and report; do not silently substitute another library.
- **Styling** is the existing Filament CSS: components emit the same `fi-*` classes and structure as the Blade views they replace. No Tailwind utilities in JSX, matching the repository rule for Blade.
- shadcn's part is the distribution model for overridable components (a registry users can pull component source from). Not in this round.

### Custom components

- **Existing 5.x contract first.** `JsComponent`, `JsField` and JS widgets (a module that default-exports a mount function returning `update` / `destroy`) are mounted by the React app unchanged. Users who already wrote React, Vue or Svelte renderers migrate nothing, and this path needs no shared React instance.
- **Native components** (a React component receiving the serialised props plus `useField()`-style hooks) are registered by name from the user's own Vite entry, which imports the Filament app and calls `registerComponents()`. PHP side: `protected string $component = 'fields.rating'` in place of `$view`. Design the registry for this now; the user-owned entry (`$panel->viteEntry(...)`) can land after the built-ins.
- A component with only a Blade `$view` and no JS counterpart renders a visible "not available in the React front end" placeholder in development and throws in tests; never a blank.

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

_Filled in during milestone 0._
