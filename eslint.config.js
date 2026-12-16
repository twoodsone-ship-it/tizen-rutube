const globals = require('globals');

module.exports = [
  {
    files: ['dist/userScript.dev.js'],
    languageOptions: {
      ecmaVersion: 5,
      sourceType: 'script',
      globals: {
        ...globals.browser,
        Promise: 'readonly',
        tizen: 'readonly',
        webapis: 'readonly',
        Hls: 'readonly'
      }
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { args: 'none' }],
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'eqeqeq': 'warn',
      'no-empty': 'warn',
      'no-self-assign': 'error',
      'no-dupe-else-if': 'error',
      'no-duplicate-case': 'error',
      'no-cond-assign': 'warn',
      'no-fallthrough': 'warn',
      'no-useless-escape': 'warn',
      'no-constant-condition': 'warn',
      'use-isnan': 'error',
      'valid-typeof': 'error'
    }
  }
];
