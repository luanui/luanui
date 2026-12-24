import tseslint from 'typescript-eslint';

const restrict = (selector, message) => ({ selector, message });

export default tseslint.config(
  { ignores: ['.claude/', '.specify/', 'coverage/', 'output/', '**/dist/', '**/node_modules/'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Mitosis accepts these patterns but generates broken code for some targets.
    files: ['**/*.lite.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        restrict(
          "VariableDeclarator[id.type='ObjectPattern'][init.name=/^(props|state)$/]",
          'Do not destructure props or state. Use props.x and state.x.',
        ),
        restrict(
          'ExportDefaultDeclaration > FunctionDeclaration > ObjectPattern',
          'Do not destructure props. Use props.x.',
        ),
        restrict(
          "CallExpression[callee.name='useStore'] > ObjectExpression > Property > FunctionExpression[async=true]",
          'Do not use async methods in useStore. Use promises inside the method.',
        ),
        restrict(
          "CallExpression[callee.name='useStore'] > ObjectExpression > Property > MemberExpression[object.name='props']",
          'Do not use props in the initial value of useStore. Use a getter or onMount.',
        ),
      ],
    },
  },
);
