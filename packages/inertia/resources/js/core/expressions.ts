import { getPath, resolveRelativePath, type State } from './paths.ts'

/**
 * A condition serialised by `Filament\Schemas\Expressions\When`, or a developer-authored
 * JavaScript expression (`Filament\Support\RawJs`). Field paths in `When` conditions are
 * resolved to absolute state paths on the server.
 */
export type Expression =
    | { type: 'is'; field: string; value: unknown }
    | { type: 'isNot'; field: string; value: unknown }
    | { type: 'in'; field: string; values: unknown[] }
    | { type: 'notIn'; field: string; values: unknown[] }
    | { type: 'filled'; field: string }
    | { type: 'blank'; field: string }
    | { type: 'truthy'; field: string }
    | { type: 'falsy'; field: string }
    | {
          type: 'gt' | 'gte' | 'lt' | 'lte'
          field: string
          value: number | string
      }
    | { type: 'and'; conditions: Expression[] }
    | { type: 'or'; conditions: Expression[] }
    | { type: 'not'; condition: Expression }
    | {
          type: 'js'
          expression: string
          containerStatePath?: string | null
          statePath?: string | null
      }
    | { type: 'constant'; value: boolean }

export function isBlank(value: unknown): boolean {
    if (value === null || value === undefined) {
        return true
    }

    if (typeof value === 'string') {
        return value.trim() === ''
    }

    if (Array.isArray(value)) {
        return value.length === 0
    }

    if (typeof value === 'object') {
        return Object.keys(value as object).length === 0
    }

    return false
}

/**
 * Compares the way PHP's loose `==` does for the scalar values forms hold, so `'1'` and `1`
 * are equal, as they are when the server evaluates the same condition.
 */
export function looselyEquals(left: unknown, right: unknown): boolean {
    if (left === right) {
        return true
    }

    if (
        left === null ||
        left === undefined ||
        right === null ||
        right === undefined
    ) {
        return isBlank(left) && isBlank(right)
    }

    if (typeof left === 'boolean' || typeof right === 'boolean') {
        return Boolean(left) === Boolean(right)
    }

    if (typeof left === 'object' || typeof right === 'object') {
        return JSON.stringify(left) === JSON.stringify(right)
    }

    return String(left) === String(right)
}

function compare(left: unknown, right: number | string): number {
    const leftNumber = Number(left)
    const rightNumber = Number(right)

    if (!Number.isNaN(leftNumber) && !Number.isNaN(rightNumber)) {
        return leftNumber - rightNumber
    }

    return String(left ?? '').localeCompare(String(right))
}

export type JsEvaluator = (
    expression: string,
    scope: { $get: (path: string) => unknown; $state: unknown },
) => unknown

/**
 * Evaluates `RawJs` with `$get` and `$state` in scope, as Filament's Alpine components do.
 * The expression is authored by the application developer in PHP, never by end users.
 */
export const evaluateJs: JsEvaluator = (expression, scope) =>
    // eslint-disable-next-line no-new-func
    new Function('$get', '$state', `return (${expression})`)(
        scope.$get,
        scope.$state,
    )

export function evaluate(
    expression: Expression | null | undefined,
    state: State,
    jsEvaluator: JsEvaluator = evaluateJs,
): boolean {
    if (!expression) {
        return true
    }

    const field = (path: string) => getPath(state, path)

    switch (expression.type) {
        case 'constant':
            return expression.value
        case 'is':
            return looselyEquals(field(expression.field), expression.value)
        case 'isNot':
            return !looselyEquals(field(expression.field), expression.value)
        case 'in':
            return expression.values.some((value) =>
                looselyEquals(field(expression.field), value),
            )
        case 'notIn':
            return !expression.values.some((value) =>
                looselyEquals(field(expression.field), value),
            )
        case 'filled':
            return !isBlank(field(expression.field))
        case 'blank':
            return isBlank(field(expression.field))
        case 'truthy':
            return Boolean(field(expression.field))
        case 'falsy':
            return !field(expression.field)
        case 'gt':
            return compare(field(expression.field), expression.value) > 0
        case 'gte':
            return compare(field(expression.field), expression.value) >= 0
        case 'lt':
            return compare(field(expression.field), expression.value) < 0
        case 'lte':
            return compare(field(expression.field), expression.value) <= 0
        case 'and':
            return expression.conditions.every((condition) =>
                evaluate(condition, state, jsEvaluator),
            )
        case 'or':
            return expression.conditions.some((condition) =>
                evaluate(condition, state, jsEvaluator),
            )
        case 'not':
            return !evaluate(expression.condition, state, jsEvaluator)
        case 'js': {
            const $get = (path: string) =>
                getPath(
                    state,
                    resolveRelativePath(path, expression.containerStatePath),
                )

            return Boolean(
                jsEvaluator(expression.expression, {
                    $get,
                    $state: expression.statePath
                        ? getPath(state, expression.statePath)
                        : undefined,
                }),
            )
        }
        default:
            throw new Error(
                `Unknown Filament expression type [${(expression as { type: string }).type}].`,
            )
    }
}

/**
 * The state paths an expression reads, so a component only re-renders when they change.
 * `RawJs` can read anything, so it returns `null` (depend on the whole state).
 */
export function getDependencies(
    expression: Expression | null | undefined,
): string[] | null {
    if (!expression) {
        return []
    }

    switch (expression.type) {
        case 'constant':
            return []
        case 'and':
        case 'or': {
            const dependencies: string[] = []

            for (const condition of expression.conditions) {
                const conditionDependencies = getDependencies(condition)

                if (conditionDependencies === null) {
                    return null
                }

                dependencies.push(...conditionDependencies)
            }

            return dependencies
        }
        case 'not':
            return getDependencies(expression.condition)
        case 'js':
            return null
        default:
            return [expression.field]
    }
}
