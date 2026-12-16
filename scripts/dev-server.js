'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';

function isAllowedProxyHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === 'rutube.ru' || h.endsWith('.rutube.ru');
}

function serveFile(res, filePath, contentType) {
  fs.readFile(filePath, function (err, data) {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store'
    });
    res.end(data);
  });
}

function proxyRequest(targetUrl, res, redirectsLeft) {
  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
    res.end('Invalid URL');
    return;
  }

  if (parsed.protocol !== 'https:' || !isAllowedProxyHost(parsed.hostname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
    res.end('Host not allowed');
    return;
  }

  const reqOpts = {
    protocol: parsed.protocol,
    hostname: parsed.hostname,
    port: parsed.port || 443,
    path: parsed.pathname + parsed.search,
    method: 'GET',
    headers: {
      'Referer': 'https://rutube.ru/',
      'Origin': 'https://rutube.ru',
      'User-Agent': 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/6.0 TV Safari/537.36',
      'Accept': 'application/json, text/plain, */*'
    }
  };

  const upstream = https.request(reqOpts, function (upRes) {
    const code = upRes.statusCode || 502;
    if (code >= 300 && code < 400 && upRes.headers.location && redirectsLeft > 0) {
      let nextUrl;
      try {
        nextUrl = new URL(upRes.headers.location, parsed).toString();
      } catch (e) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
        res.end('Bad redirect');
        return;
      }
      upRes.resume();
      proxyRequest(nextUrl, res, redirectsLeft - 1);
      return;
    }

    const headers = {
      'Content-Type': upRes.headers['content-type'] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store'
    };
    res.writeHead(code, headers);
    upRes.pipe(res);
  });

  upstream.on('error', function (err) {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
    }
    res.end('Proxy error: ' + err.message);
  });

  upstream.end();
}

const INDEX_HTML = [
  '<!DOCTYPE html>',
  '<html lang="ru">',
  '<head>',
  '  <meta charset="utf-8">',
  '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
  '  <title>TizenRuTube — Local Test</title>',
  '</head>',
  '<body style="background:#090d16;color:#f8fafc;margin:0;overflow:hidden;">',
  '<script>',
  '(function () {',
  '  window.tizen = {',
  '    tvinputdevice: {',
  '      registerKey: function (k) { console.log("[Tizen mock] registerKey:", k); },',
  '      unregisterKey: function (k) { console.log("[Tizen mock] unregisterKey:", k); },',
  '      getSupportedKeys: function () { return []; }',
  '    },',
  '    application: {',
  '      getCurrentApplication: function () {',
  '        return {',
  '          exit: function () {',
  '            console.log("[Tizen mock] app.exit() called");',
  '            alert("TizenRuTube: вызван выход из приложения (tizen.application.exit)");',
  '          }',
  '        };',
  '      }',
  '    }',
  '  };',
  '',
  '  function isRutubeUrl(rawUrl) {',
  '    try {',
  '      var u = new URL(String(rawUrl), location.href);',
  '      var h = u.hostname.toLowerCase();',
  '      return h === "rutube.ru" || h.endsWith(".rutube.ru");',
  '    } catch (e) { return false; }',
  '  }',
  '',
  '  var origFetch = window.fetch.bind(window);',
  '  window.fetch = function (input, init) {',
  '    var urlStr = (typeof input === "string") ? input : (input && input.url ? input.url : "");',
  '    if (isRutubeUrl(urlStr)) {',
  '      var proxied = "/proxy?url=" + encodeURIComponent(urlStr);',
  '      var nextInit = init ? Object.assign({}, init) : {};',
  '      if ("credentials" in nextInit) delete nextInit.credentials;',
  '      return origFetch(proxied, nextInit);',
  '    }',
  '    return origFetch(input, init);',
  '  };',
  '',
  '  var origXhrOpen = XMLHttpRequest.prototype.open;',
  '  XMLHttpRequest.prototype.open = function (method, url) {',
  '    var args = Array.prototype.slice.call(arguments);',
  '    if (isRutubeUrl(url)) {',
  '      args[1] = "/proxy?url=" + encodeURIComponent(String(url));',
  '    }',
  '    return origXhrOpen.apply(this, args);',
  '  };',
  '})();',
  '</script>',
  '<script src="/dist/userScript.js"></script>',
  '</body>',
  '</html>'
].join('\n');

const server = http.createServer(function (req, res) {
  const reqUrl = new URL(req.url || '/', 'http://localhost:' + PORT);
  const p = reqUrl.pathname;

  if (p === '/' || p === '/index.html') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(INDEX_HTML);
    return;
  }

  if (p === '/proxy') {
    const target = reqUrl.searchParams.get('url');
    if (!target) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Missing url parameter');
      return;
    }
    proxyRequest(target, res, 3);
    return;
  }

  if (p === '/dist/userScript.js') {
    serveFile(res, path.join(ROOT, 'dist', 'userScript.js'), 'application/javascript; charset=utf-8');
    return;
  }
  if (p === '/dist/userScript.dev.js') {
    serveFile(res, path.join(ROOT, 'dist', 'userScript.dev.js'), 'application/javascript; charset=utf-8');
    return;
  }
  if (p === '/package.json') {
    serveFile(res, path.join(ROOT, 'package.json'), 'application/json; charset=utf-8');
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.on('error', function (err) {
  console.error('Dev server failed:', err.message);
  process.exit(1);
});

server.listen(PORT, HOST, function () {
  console.log('TizenRuTube local dev server running at http://localhost:' + PORT);
});
