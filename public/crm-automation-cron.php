<?php
declare(strict_types=1);

/**
 * Vitrine+ CRM — moteur d'automatisation planifié.
 * À appeler par une tâche cron IONOS avec l'en-tête X-CRM-CRON-TOKEN.
 * Ne déclenche aucun e-mail marketing et ne modifie pas les données sources.
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

const VPA_CONFIG = __DIR__ . '/vitrine-mail-config.php';
const VPA_DATA = __DIR__ . '/vitrine-data/crm';
const VPA_CRM = VPA_DATA . '/crm.json';
const VPA_TASKS = VPA_DATA . '/operations.json';
const VPA_AUDITS = __DIR__ . '/vitrine-data/audit-leads.json';
const VPA_CONTACTS = __DIR__ . '/vitrine-data/contact-leads.json';
const VPA_GRAND = __DIR__ . '/vitrine-data/grand-plus/participations.json';
const VPA_BOOKINGS = __DIR__ . '/vitrine-data/bookings.json';

function vpa_reply(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function vpa_read(string $path): array {
    if (!is_file($path)) return [];
    $decoded = json_decode((string)@file_get_contents($path), true);
    return is_array($decoded) ? $decoded : [];
}
function vpa_save(string $path, array $data): bool {
    if (!is_dir(dirname($path)) && !@mkdir(dirname($path), 0755, true)) return false;
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) return false;
    $tmp = $path . '.tmp';
    if (@file_put_contents($tmp, $json, LOCK_EX) === false) return false;
    return @rename($tmp, $path);
}
function vpa_clean(mixed $value, int $max = 180): string {
    if (!is_string($value)) return '';
    $value = trim(preg_replace('/[\x00-\x1F\x7F]/u', '', $value) ?? '');
    return function_exists('mb_substr') ? mb_substr($value, 0, $max, 'UTF-8') : substr($value, 0, $max);
}

$config = is_file(VPA_CONFIG) ? require VPA_CONFIG : [];
if (!is_array($config)) $config = [];
$expected = (string)($config['crm_cron_token'] ?? '');
$provided = (string)($_SERVER['HTTP_X_CRM_CRON_TOKEN'] ?? '');
if ($expected === '' || $provided === '' || !hash_equals($expected, $provided)) {
    vpa_reply(['success' => false, 'message' => 'Jeton cron absent ou invalide. Configurez crm_cron_token dans la configuration privée.'], 401);
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    vpa_reply(['success' => false, 'message' => 'Utilisez POST.'], 405);
}

// Centralise les prospects réellement entrants, sans écraser leurs fichiers d'origine.
$crm = vpa_read(VPA_CRM);
$sources = [];
foreach ([VPA_AUDITS => 'audit', VPA_CONTACTS => 'contact', VPA_GRAND => 'grand-plus', VPA_BOOKINGS => 'booking'] as $file => $source) {
    foreach (vpa_read($file) as $index => $lead) {
        if (!is_array($lead)) continue;
        $rawId = (string)($lead['id'] ?? $lead['reference'] ?? hash('sha256', json_encode($lead) ?: (string)$index));
        $id = $source . '-' . $rawId;
        $sources[$id] = array_merge($lead, ['id' => $id, 'source' => $source]);
    }
}
foreach ($crm as $id => $lead) {
    if (is_array($lead)) $sources[(string)$id] = array_merge($sources[(string)$id] ?? [], $lead, ['id' => (string)$id]);
}

$db = vpa_read(VPA_TASKS);
$db['tasks'] = is_array($db['tasks'] ?? null) ? $db['tasks'] : [];
$db['runs'] = is_array($db['runs'] ?? null) ? $db['runs'] : [];
$today = new DateTimeImmutable('today');
$created = 0;
$skipped = 0;
$existing = [];
$legacyExisting = [];
foreach ($db['tasks'] as $task) {
    if (!is_array($task)) continue;
    $key = (string)($task['automation_key'] ?? '');
    if ($key !== '') $existing[$key] = true;
    $prospectId = (string)($task['prospect_id'] ?? '');
    $dueDate = substr((string)($task['due_at'] ?? ''), 0, 10);
    if ($prospectId !== '' && $dueDate !== '' && ($task['status'] ?? 'open') === 'open') $legacyExisting[$prospectId . '|' . $dueDate] = true;
}

foreach ($sources as $id => $lead) {
    $status = (string)($lead['status'] ?? 'new');
    if (in_array($status, ['won', 'lost', 'refused', 'do_not_contact'], true) || !empty($lead['do_not_contact'])) continue;
    $createdAt = (string)($lead['created_at'] ?? '');
    $createdTime = $createdAt !== '' ? strtotime($createdAt) : false;
    // Les demandes récentes reçoivent une tâche de prise en charge une seule fois.
    if ($createdTime !== false && $createdTime >= time() - 7 * 86400) {
        $key = 'new-lead:' . $id;
        if (!isset($existing[$key])) {
            $company = vpa_clean((string)($lead['company'] ?? $lead['name'] ?? 'Nouveau prospect'));
            $source = vpa_clean((string)($lead['source'] ?? 'site'));
            $priority = ((int)($lead['score'] ?? $lead['audit_score'] ?? 0) >= 70 || trim((string)($lead['budget'] ?? '')) !== '') ? 'high' : 'normal';
            $db['tasks'][] = [
                'id' => bin2hex(random_bytes(12)), 'prospect_id' => $id,
                'title' => 'Prendre en charge la demande — ' . $company,
                'description' => 'Nouvelle demande entrante via ' . $source . '. Vérifier le besoin, qualifier le projet et définir la prochaine étape.',
                'due_at' => date('Y-m-d'), 'priority' => $priority,
                'status' => 'open', 'kind' => 'new_lead', 'auto' => true,
                'automation_key' => $key, 'created_at' => date(DATE_ATOM)
            ];
            $existing[$key] = true;
            $created++;
        } else $skipped++;
    }
    // Une prochaine action datée sur la fiche produit une tâche unique.
    $next = vpa_clean($lead['next_action'] ?? '', 180);
    $due = substr(vpa_clean($lead['next_action_at'] ?? '', 32), 0, 10);
    if ($next !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $due)) {
        $key = 'follow-up:' . $id . ':' . $due . ':' . hash('sha256', $next);
        if (!isset($existing[$key]) && !isset($legacyExisting[$id . '|' . $due])) {
            $db['tasks'][] = [
                'id' => bin2hex(random_bytes(12)), 'prospect_id' => $id,
                'title' => $next, 'description' => 'Relance planifiée pour ' . vpa_clean($lead['company'] ?? $lead['name'] ?? 'le prospect'),
                'due_at' => $due, 'priority' => $due < $today->format('Y-m-d') ? 'high' : 'normal',
                'status' => 'open', 'kind' => 'follow_up', 'auto' => true,
                'automation_key' => $key, 'created_at' => date(DATE_ATOM)
            ];
            $existing[$key] = true;
            $created++;
        }
    }
}

// Déduplique les tâches ouvertes identiques et archive un historique minimal des exécutions.
$db['runs'][] = ['at' => date(DATE_ATOM), 'tasks_created' => $created, 'duplicates_skipped' => $skipped];
$db['runs'] = array_slice($db['runs'], -100);
if (!vpa_save(VPA_TASKS, $db)) vpa_reply(['success' => false, 'message' => 'Impossible d’enregistrer les automatisations.'], 500);
vpa_reply(['success' => true, 'tasks_created' => $created, 'duplicates_skipped' => $skipped, 'processed_leads' => count($sources), 'message' => $created . ' tâche(s) créée(s). Aucun e-mail marketing n’a été envoyé.']);
