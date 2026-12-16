'use strict';

const fs = require('fs');
const path = require('path');
const acorn = require('acorn');
const { minify } = require('terser');

async function build() {
  const rootDir = path.resolve(__dirname, '..');
  const srcDir = path.join(rootDir, 'src');
  const distDir = path.join(rootDir, 'dist');
  fs.mkdirSync(distDir, { recursive: true });

  const files = fs.readdirSync(srcDir)
    .filter(function (f) { return f.endsWith('.js'); })
    .sort();

  if (!files.length) {
    console.error('No source files found in src/');
    process.exit(1);
  }

  const parts = [];
  for (const f of files) {
    const raw = fs.readFileSync(path.join(srcDir, f), 'utf8').replace(/\r\n/g, '\n');
    const indented = raw.split('\n').map(function (line) {
      return line ? ('  ' + line) : '';
    }).join('\n');
    parts.push('  // === ' + f + ' ===\n' + indented);
  }

  const devCode = "(function () {\n  'use strict';\n\n" + parts.join('\n\n') + '\n})();\n';
  const devPath = path.join(distDir, 'userScript.dev.js');
  const minPath = path.join(distDir, 'userScript.js');

  fs.writeFileSync(devPath, devCode, 'utf8');

  try {
    acorn.parse(devCode, { ecmaVersion: 5 });
  } catch (e) {
    console.error('ES5 parse check failed on dev bundle:', e.message);
    process.exit(1);
  }

  const result = await minify(devCode, {
    ecma: 5,
    compress: {
      drop_console: false,
      passes: 2
    },
    mangle: true,
    format: {
      ascii_only: false,
      comments: false
    }
  });

  if (!result || !result.code) {
    console.error('Terser minify returned empty output');
    process.exit(1);
  }

  try {
    acorn.parse(result.code, { ecmaVersion: 5 });
  } catch (e) {
    console.error('ES5 parse check failed on minified bundle:', e.message);
    process.exit(1);
  }

  fs.writeFileSync(minPath, result.code, 'utf8');

  const devBytes = Buffer.byteLength(devCode, 'utf8');
  const minBytes = Buffer.byteLength(result.code, 'utf8');
  console.log('Built ' + files.length + ' modules -> dist/userScript.js');
  console.log('Dev size: ' + devBytes + ' bytes | Minified size: ' + minBytes + ' bytes (' + (minBytes / 1024).toFixed(1) + ' KiB)');
}

build().catch(function (err) {
  console.error(err);
  process.exit(1);
});
