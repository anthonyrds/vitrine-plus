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
$paymentsFile = __DIR__ . '/vitrine-data/journal/payments.json';
if (is_file($paymentsFile)) {
    $ledger = json_decode((string)file_get_contents($paymentsFile), true);
    if (is_array($ledger)) {
        $subs = array_values(array_filter($ledger['subscriptions'] ?? [], fn($s) => is_array($s) && ($s['status'] ?? '') === 'active'));
        $payments = array_values(array_filter($ledger['payments'] ?? [], fn($p) => is_array($p)));
        $now = new DateTimeImmutable('now');
        $monthStart = $now->modify('first day of this month')->setTime(0,0);
        $yearStart = $now->setDate((int)$now->format('Y'),1,1)->setTime(0,0);
        $monthRevenue = 0.0; $yearRevenue = 0.0; $lifetime = 0.0; $failed = 0;
        $byMonth = [];
        foreach ($payments as $payment) {
            if (($payment['status'] ?? '') === 'failed') { $failed++; continue; }
            if (($payment['status'] ?? '') !== 'paid') continue;
            $amount = (float)($payment['amount'] ?? 0);
            $stamp = strtotime((string)($payment['created'] ?? '')) ?: 0;
            $lifetime += $amount;
            if ($stamp >= $monthStart->getTimestamp()) $monthRevenue += $amount;
            if ($stamp >= $yearStart->getTimestamp()) $yearRevenue += $amount;
            $label = $stamp ? date('Y-m', $stamp) : '';
            if ($label !== '') $byMonth[$label] = ($byMonth[$label] ?? 0) + $amount;
        }
        ksort($byMonth);
        $issuesFile = __DIR__ . '/vitrine-data/journal/issues.json';
        if (is_file($issuesFile)) { $issueData=json_decode((string)file_get_contents($issuesFile),true); if(is_array($issueData)) $data['issues_count']=count(array_filter($issueData['issues']??[],fn($i)=>is_array($i)&&($i['status']??'')==='published')); }
        $data['configured'] = true;
        $data['active_subscribers'] = count($subs);
        $data['mrr'] = count($subs) * 12.90;
        $data['revenue_month'] = round($monthRevenue,2);
        $data['revenue_year'] = round($yearRevenue,2);
        $data['revenue_lifetime'] = round($lifetime,2);
        $data['net_revenue_month'] = round($monthRevenue,2);
        $data['failed_payments'] = $failed;
        $data['latest_payments'] = array_slice(array_reverse($payments),0,10);
        $data['monthly_revenue'] = array_map(fn($k,$v) => ['label'=>$k,'amount'=>round($v,2)], array_keys($byMonth), array_values($byMonth));
    }
}
$issuesFile = __DIR__ . '/vitrine-data/journal/issues.json';
if (is_file($issuesFile)) { $issueData=json_decode((string)file_get_contents($issuesFile),true); if(is_array($issueData)) $data['issues_count']=count(array_filter($issueData['issues']??[],fn($i)=>is_array($i)&&($i['status']??'')==='published')); }
respond(['success' => true, 'data' => $data]);
