<?php

namespace Filament\Inertia\Commands;

use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Str;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputOption;

use function Laravel\Prompts\select;
use function Laravel\Prompts\text;

/**
 * Scaffolds a component an application builds itself for an Inertia panel (round 10): the PHP class (a field, table
 * column, infolist entry, page or widget whose `$view` names the component), the React (`.tsx`) or Vue (`.vue`)
 * component in `resources/js/filament/`, and the lines that register the built module and build it.
 */
#[AsCommand(name: 'make:filament-inertia-component')]
class MakeComponentCommand extends Command
{
    protected $description = 'Create a field, column, entry, page or widget rendered by your own React or Vue component in an Inertia panel';

    protected $name = 'make:filament-inertia-component';

    /**
     * The kinds of class, each with the directory and namespace under `app/Filament` its class goes in and the prefix
     * of its view name.
     *
     * @var array<string, array{directory: string, view: string, label: string}>
     */
    protected const TYPES = [
        'field' => ['directory' => 'Forms/Components', 'view' => 'filament.components', 'label' => 'Form field'],
        'column' => ['directory' => 'Tables/Columns', 'view' => 'filament.components', 'label' => 'Table column'],
        'entry' => ['directory' => 'Infolists/Components', 'view' => 'filament.components', 'label' => 'Infolist entry'],
        'page' => ['directory' => 'Pages', 'view' => 'filament.pages', 'label' => 'Page'],
        'widget' => ['directory' => 'Widgets', 'view' => 'filament.widgets', 'label' => 'Widget'],
    ];

    /**
     * @return array<InputArgument>
     */
    protected function getArguments(): array
    {
        return [
            new InputArgument(
                name: 'name',
                mode: InputArgument::OPTIONAL,
                description: 'The name of the class to generate, such as `Rating`',
            ),
        ];
    }

    /**
     * @return array<InputOption>
     */
    protected function getOptions(): array
    {
        return [
            new InputOption('type', mode: InputOption::VALUE_REQUIRED, description: 'field, column, entry, page or widget (default: field)'),
            new InputOption('react', mode: InputOption::VALUE_NONE, description: 'Generate a React component (the default)'),
            new InputOption('vue', mode: InputOption::VALUE_NONE, description: 'Generate a Vue component'),
            new InputOption(
                name: 'force',
                shortcut: 'F',
                mode: InputOption::VALUE_NONE,
                description: 'Overwrite the files if they already exist',
            ),
        ];
    }

    public function handle(Filesystem $filesystem): int
    {
        if ($this->option('react') && $this->option('vue')) {
            $this->components->error('Only one of --react or --vue may be specified.');

            return static::FAILURE;
        }

        $name = (string) str($this->argument('name') ?? text(
            label: 'What is the class name?',
            placeholder: 'Rating',
            required: true,
        ))->trim()->trim('/\\')->studly();

        $type = $this->option('type') ?? ($this->input->isInteractive()
            ? select(
                label: 'What should it be?',
                options: collect(static::TYPES)->map(fn (array $type): string => $type['label'])->all(),
                default: 'field',
            )
            : 'field');

        if (! array_key_exists($type, static::TYPES)) {
            $this->components->error('The type must be one of: ' . implode(', ', array_keys(static::TYPES)) . '.');

            return static::FAILURE;
        }

        $framework = $this->option('vue') ? 'vue' : 'react';
        $kebab = Str::kebab(class_basename($name));
        $view = static::TYPES[$type]['view'] . '.' . $kebab;
        $namespace = rtrim(app()->getNamespace(), '\\') . '\\Filament\\' . str_replace('/', '\\', static::TYPES[$type]['directory']);
        $classPath = app_path('Filament/' . static::TYPES[$type]['directory'] . "/{$name}.php");
        $componentPath = resource_path('js/filament/' . $kebab . (($framework === 'vue') ? '.vue' : '.tsx'));

        foreach ([$classPath, $componentPath] as $path) {
            if ($filesystem->exists($path) && (! $this->option('force'))) {
                $this->components->error('[' . $this->relativePath($path) . '] already exists. Use --force to overwrite it.');

                return static::FAILURE;
            }
        }

        $replacements = [
            '{{ namespace }}' => $namespace,
            '{{ class }}' => $name,
            '{{ view }}' => $view,
        ];

        $this->writeStub($filesystem, ucfirst($type) . '.php.stub', $classPath, $replacements);
        $this->writeStub($filesystem, "{$type}." . (($framework === 'vue') ? 'vue' : 'tsx') . '.stub', $componentPath, $replacements);

        $assetClass = ($framework === 'vue') ? 'VueComponent' : 'ReactComponent';
        $panelMethod = ($framework === 'vue') ? '->vue()' : '->react()';

        $this->components->info("Filament {$framework} component [{$view}] created successfully.");

        $this->components->twoColumnDetail('Class', $this->relativePath($classPath));
        $this->components->twoColumnDetail('Component', $this->relativePath($componentPath));

        $this->newLine();
        $this->line("  Register the built module on your {$panelMethod} panel (or with FilamentAsset::register()):");
        $this->newLine();
        $this->line("      use Filament\\Inertia\\Assets\\{$assetClass};");
        $this->newLine();
        $this->line('      ->assets([');
        $this->line("          {$assetClass}::make('{$view}', public_path('filament/components/{$framework}/{$kebab}.js')),");
        $this->line('      ])');
        $this->newLine();
        $this->line('  Build it with the Vite preset (vite.config.js):');
        $this->newLine();
        $this->line("      import filamentComponents from './vendor/filament/inertia/resources/js/vite/filament-components.js'");
        $this->line(($framework === 'vue')
            ? "      plugins: [vue(), filamentComponents({ framework: 'vue' })]"
            : "      plugins: [filamentComponents({ framework: 'react' })]");
        $this->newLine();
        $this->line('      npx vite build            # or: npx vite build --watch, and reload the page');

        return static::SUCCESS;
    }

    /**
     * @param  array<string, string>  $replacements
     */
    protected function writeStub(Filesystem $filesystem, string $stub, string $path, array $replacements): void
    {
        $filesystem->ensureDirectoryExists(dirname($path));

        $filesystem->put($path, strtr(
            $filesystem->get(__DIR__ . "/../../stubs/components/{$stub}"),
            $replacements,
        ));
    }

    protected function relativePath(string $path): string
    {
        return ltrim(Str::after($path, base_path()), DIRECTORY_SEPARATOR);
    }
}
