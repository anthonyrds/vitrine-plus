<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

const CONFIG_FILE = __DIR__ . '/vitrine-mail-config.php';
const JOURNAL_DATA_FILE = __DIR__ . '/vitrine-data/journal/dashboard.json';

function respond(array $payload, int $status = 200): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$config = is_file(CONFIG_FILE) ? require CONFIG_FILE : [];
if (!is_array($config)) $config = [];
$expectedUser = trim((string)($config['grand_plus_admin_user'] ?? ''));
$expectedPassword = (string)($config['grand_plus_admin_password'] ?? '');
$user = (string)($_SERVER['PHP_AUTH_USER'] ?? '');
$password = (string)($_SERVER['PHP_AUTH_PW'] ?? '');

if ($expectedUser === '' || $expectedPassword === '') {
    respond(['success' => false, 'message' => 'Configuration administrateur absente.'], 500);
}
if (!hash_equals($expectedUser, $user) || !hash_equals($expectedPassword, $password)) {
    header('WWW-Authenticate: Basic realm="Vitrine+ Journal"');
    respond(['success' => false, 'message' => 'Authentification requise.'], 401);
}

$action = (string)($_GET['action'] ?? 'dashboard');
if ($action !== 'dashboard') respond(['success' => false, 'message' => 'Action inconnue.'], 404);

$defaults = [
    'configured' => false,
    'currency' => 'EUR',
    'price' => 12.90,
    'active_subscribers' => 0,
    'free_readers' => 0,
    'new_subscribers_month' => 0,
    'cancelled_month' => 0,
    'mrr' => 0,
    'revenue_month' => 0,
    'revenue_year' => 0,
    'revenue_lifetime' => 0,
    'stripe_fees_month' => 0,
    'net_revenue_month' => 0,
    'failed_payments' => 0,
    'issues_count' => 0,
    'latest_payments' => [],
    'monthly_revenue' => [],
];

$data = $defaults;
if (is_file(JOURNAL_DATA_FILE)) {
    $stored = json_decode((string)file_get_contents(JOURNAL_DATA_FILE), true);
    if (is_array($stored)) $data = array_merge($defaults, $stored);
}
respond(['success' => true, 'data' => $data]);
