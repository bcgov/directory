import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-plugin-prettier';
import prettierConfig from 'eslint-config-prettier';

/**
 * Shared ignore patterns (inlined from eslint-base.config.mjs)
 */
const baseIgnores = [
  // Build tool configs (vite, vitest, playwright, tsconfig)
  '**/vite.config.*',
  '**/vitest.config.*',
  '**/playwright.config.*',
  '**/tsconfig*.json',
  // Dist, dependencies, and coverage
  '**/dist/**',
  '**/node_modules/**',
  '**/coverage/**',
];

/**
 * Shared ESLint rules (inlined from eslint-base.config.mjs)
 * Note: consistent-type-imports is NOT included here because NestJS DI requires runtime class references
 */
const baseRules = {
  // Prettier integration
  'prettier/prettier': 'error',

  // General ESLint rules
  'no-console': 'off',
  'no-debugger': 'warn',
  'no-unused-vars': 'off',
  'no-empty': ['error', { allowEmptyCatch: true }],

  // TypeScript rules (shared across frontend and backend)
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
  '@typescript-eslint/explicit-module-boundary-types': 'off',
  '@typescript-eslint/no-explicit-any': 'off',
  '@typescript-eslint/no-non-null-assertion': 'off',
  '@typescript-eslint/no-empty-interface': 'off',
  '@typescript-eslint/ban-types': 'off',
  '@typescript-eslint/explicit-function-return-type': 'off',
};

const THEN_SYNTAX = {
  selector: "CallExpression[callee.property.name='then']",
  message: 'Use async/await with try/catch instead of .then().',
};

const LOG_METHODS = '/^(log|error|warn|debug|verbose|fatal)$/';
const LOGGER_NAME = '/[lL]ogger$/';
const LOGGER_CALL = `CallExpression[callee.property.name=${LOG_METHODS}]:matches([callee.object.name=${LOGGER_NAME}], [callee.object.property.name=${LOGGER_NAME}])`;
const NOT_LOGGER_NAMED = `:not([id.name=${LOGGER_NAME}])`;

// ADR 0009: what a logger may be given, and where one may be held, so that no object reaches a log line.
// The later rules keep every logger findable by name, so the first two can check every call.
const LOGGER_SYNTAX = [
  {
    selector: `${LOGGER_CALL} > .arguments:not(TemplateLiteral, Literal[raw=/^['"]/])`,
    message:
      'ADR 0009: a logger call takes only string literals and template literals: log a fixed string, a code or a request id.',
  },
  {
    selector: `${LOGGER_CALL} > TemplateLiteral.arguments :matches(CallExpression, NewExpression, TaggedTemplateExpression)`,
    message: 'ADR 0009: no call inside a logger template: assign the value to a constant first, so what it holds is visible.',
  },
  {
    selector: `NewExpression[callee.name=/^(Logger|ConsoleLogger)$/]:not(PropertyDefinition[key.name=${LOGGER_NAME}] > NewExpression, VariableDeclarator[id.name=${LOGGER_NAME}] > NewExpression, ArrowFunctionExpression > NewExpression, ReturnStatement > NewExpression)`,
    message: 'Hold a Logger only in a field or constant named logger or ending in Logger, so the call rule can find it.',
  },
  {
    selector: `:matches(ImportSpecifier[imported.name="Logger"][local.name!="Logger"], ImportSpecifier[imported.name="ConsoleLogger"][local.name!="ConsoleLogger"])`,
    message: 'Import Logger and ConsoleLogger under their own names, so the call rule can find them.',
  },
  {
    selector: `MemberExpression[computed=true]:matches([object.name=${LOGGER_NAME}], [object.property.name=${LOGGER_NAME}])`,
    message: 'Call a logger method by its name, so the call rule can check its arguments.',
  },
  {
    selector: `VariableDeclarator:matches([init.name=${LOGGER_NAME}], [init.property.name=${LOGGER_NAME}], [init.object.name=${LOGGER_NAME}], [init.object.property.name=${LOGGER_NAME}])${NOT_LOGGER_NAMED}`,
    message: 'Name what holds a logger, or one of its methods, logger or ending in Logger, so the call rule can find it.',
  },
  {
    selector: `AssignmentExpression:matches([right.name=${LOGGER_NAME}], [right.property.name=${LOGGER_NAME}], [right.object.name=${LOGGER_NAME}], [right.object.property.name=${LOGGER_NAME}]):not([left.name=${LOGGER_NAME}], [left.property.name=${LOGGER_NAME}])`,
    message: 'Name what holds a logger, or one of its methods, logger or ending in Logger, so the call rule can find it.',
  },
  {
    selector: `:matches(:function > Identifier.params, TSParameterProperty > Identifier.parameter)[typeAnnotation.typeAnnotation.typeName.name=/^(Logger|LoggerService|ConsoleLogger)$/]:not([name=${LOGGER_NAME}])`,
    message: 'Name a parameter that takes a logger logger or ending in Logger, so the call rule can find it.',
  },
];

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  prettierConfig,
  {
    files: ['**/*.ts'],
    ignores: [...baseIgnores],
    plugins: {
      prettier,
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      ...baseRules,
      // A promise whose result is not needed is marked `void`; any other must be awaited or handled.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/return-await': ['error', 'in-try-catch'],
    },
  },
  // ADR 0009: log through Nest's Logger, and only strings, never an object.
  {
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': ['error', ...LOGGER_SYNTAX, THEN_SYNTAX],
      // The default allows `${error}`, which prints the message, and `any`.
      '@typescript-eslint/restrict-template-expressions': ['error', { allow: [], allowAny: false }],
    },
  },
  // ADR 0007: only repositories (and the Prisma client wrapper) touch Prisma.
  {
    files: ['src/**/*.controller.ts', 'src/**/*.service.ts'],
    ignores: ['src/prisma.service.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@prisma/*', '**/generated/prisma/**'],
              message: 'ADR 0007: only repositories import Prisma. Call a repository instead.',
            },
          ],
        },
      ],
    },
  },
  // Test doubles keep the async signature of what they replace, and vi.mocked() takes methods by reference.
  {
    files: ['src/**/*.spec.ts', 'test/**/*.ts'],
    rules: { '@typescript-eslint/require-await': 'off', '@typescript-eslint/unbound-method': 'off' },
  },
);

