<?php
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
  exit;
}

$to = 'contact@vitrineplus.fr';
$name = trim($_POST['name'] ?? '');
$company = trim($_POST['company'] ?? '');
$email = trim($_POST['email'] ?? '');
$phone = trim($_POST['phone'] ?? '');
$budget = trim($_POST['budget'] ?? '');
$message = trim($_POST['message'] ?? '');

if ($name === '' || $company === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $message === '') {
  http_response_code(422);
  echo json_encode(['success' => false, 'message' => 'Informations obligatoires manquantes']);
  exit;
}

// Enregistrement de la demande dans la source lue par le CRM.
$dataDir = __DIR__ . '/vitrine-data';
if (!is_dir($dataDir) && !@mkdir($dataDir, 0750, true) && !is_dir($dataDir)) {
  http_response_code(500);
  echo json_encode(['success' => false, 'message' => 'Stockage indisponible']);
  exit;
}
$leadFile = $dataDir . '/contact-leads.json';
$leadHandle = @fopen($leadFile, 'c+');
if (!$leadHandle || !flock($leadHandle, LOCK_EX)) {
  if (is_resource($leadHandle)) fclose($leadHandle);
  http_response_code(500);
  echo json_encode(['success' => false, 'message' => 'Enregistrement de la demande impossible']);
  exit;
}
$existing = stream_get_contents($leadHandle);
$leads = json_decode(is_string($existing) ? $existing : '[]', true);
if (!is_array($leads)) $leads = [];
$leads[] = [
  'id' => bin2hex(random_bytes(12)),
  'created_at' => date(DATE_ATOM),
  'name' => $name,
  'company' => $company,
  'email' => strtolower($email),
  'phone' => $phone,
  'budget' => $budget,
  'message' => $message,
];
rewind($leadHandle);
ftruncate($leadHandle, 0);
fwrite($leadHandle, json_encode($leads, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
fflush($leadHandle);
flock($leadHandle, LOCK_UN);
fclose($leadHandle);

$subject = 'Nouvelle demande Vitrine+ — ' . $company;
$body = "Nouvelle demande depuis vitrineplus.fr\n\n"
  . "Nom : $name\nEntreprise : $company\nEmail : $email\nTéléphone : $phone\nBudget : $budget\n\n"
  . "Projet :\n$message\n";

$headers = "From: Vitrine+ <no-reply@vitrineplus.fr>\r\n"
  . "Reply-To: " . $email . "\r\n"
  . "Content-Type: text/plain; charset=UTF-8\r\n";

$sent = mail($to, $subject, $body, $headers);

if (!$sent) {
  http_response_code(500);
  echo json_encode(['success' => false, 'message' => 'Envoi impossible']);
  exit;
}

echo json_encode(['success' => true]);