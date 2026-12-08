<?php
/**
 * PokéBank: authenticated reverse proxy to the pokebank ZimaOS app (pokehome-ui, which
 * itself proxies /api/vault -> pkvault and /api/maker -> pkmaker).
 * Requires the Homelab session, so it works off-LAN through lab.example.com behind the login.
 * URL: pokehome.php/  ->  http://YOUR_ZIMAOS_IP:8090/
 */
require_once __DIR__ . '/app/api/_init.php';

$backend = 'http://YOUR_ZIMAOS_IP:8090';

$uri = (string) ($_SERVER['REQUEST_URI'] ?? '');
$path = (string) (parse_url($uri, PHP_URL_PATH) ?? '');
$pos = strpos($path, 'pokehome.php');
$tail = $pos === false ? '' : substr($path, $pos + strlen('pokehome.php'));
if ($tail === '') {
    header('Location: ' . substr($path, 0, $pos) . 'pokehome.php/', true, 302);
    exit;
}
$info = rawurldecode($tail);
if (str_contains($info, '..')) {
    http_response_code(400);
    exit('Bad path.');
}

$target = $backend . $info;
if (!empty($_SERVER['QUERY_STRING'])) {
    $target .= '?' . (string) $_SERVER['QUERY_STRING'];
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if (!in_array($method, ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], true)) {
    http_response_code(405);
    exit;
}

$headers = ['Accept: ' . ((string) ($_SERVER['HTTP_ACCEPT'] ?? '*/*'))];
$ctype = (string) ($_SERVER['CONTENT_TYPE'] ?? '');
if ($ctype !== '') {
    $headers[] = 'Content-Type: ' . $ctype;
}
$body = in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true) ? (string) file_get_contents('php://input') : '';

$ch = curl_init($target);
curl_setopt_array($ch, [
    CURLOPT_CUSTOMREQUEST => $method,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HEADER => true,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_TIMEOUT => 120,
    CURLOPT_HTTPHEADER => $headers,
]);
if ($body !== '') {
    curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
}
if ($method === 'HEAD') {
    curl_setopt($ch, CURLOPT_NOBODY, true);
}
$raw = curl_exec($ch);
$code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
$hs = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
curl_close($ch);
if ($raw === false) {
    http_response_code(502);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'PokéBank is not reachable.';
    exit;
}
http_response_code($code > 0 ? $code : 502);
// Never let a browser, Cloudflare or the Zima app cache the shell: a stale style.css/app.js next to a new index.html leaves the page unstyled and stuck on Connecting.
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Pragma: no-cache');
$skip = ['connection', 'keep-alive', 'transfer-encoding', 'content-length', 'content-encoding', 'set-cookie', 'server', 'x-frame-options', 'content-security-policy', 'etag', 'last-modified', 'cache-control', 'expires'];
foreach (preg_split("/\r\n|\n|\r/", substr($raw, 0, $hs)) ?: [] as $line) {
    if (!str_contains($line, ':')) {
        continue;
    }
    [$n, $v] = explode(':', $line, 2);
    if (in_array(strtolower(trim($n)), $skip, true)) {
        continue;
    }
    header(trim($n) . ': ' . trim($v), false);
}
$out = substr($raw, $hs);
// Relative asset links (style.css, app.js) must resolve under pokehome.php/ even if the page was opened as
// pokehome.php without the trailing slash (some in-app browsers don't follow the 302, or keep the old URL).
// A <base> fixes that; root-absolute URLs would break the LAN copy on :8090, which shares this HTML.
if ($method !== 'HEAD' && $code === 200 && stripos($out, '<base ') === false
    && preg_match('~<link[^>]+href="style\.css~i', $out)) {
    $basePath = substr($path, 0, $pos) . 'pokehome.php/';
    $out = preg_replace('~<head(\s[^>]*)?>~i', '$0' . "\n" . '<base href="' . htmlspecialchars($basePath, ENT_QUOTES) . '">', $out, 1);
}
if ($method !== 'HEAD') {
    echo $out;
}
