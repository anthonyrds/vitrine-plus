<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

const VP_JOURNAL_UNLOCK = '2027-01-31 23:59:00';
const VP_JOURNAL_TZ = 'Europe/Paris';
const VP_JOURNAL_COOKIE = 'vp_journal_access';

function jr_reply(array $data, int $status=200): never {
  http_response_code($status);
  echo json_encode($data, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
  exit;
}
function jr_config(): array {
  $p=__DIR__.'/stripe-config.php';
  $c=is_file($p)?require $p:[];
  return is_array($c)?$c:[];
}
function jr_stripe_get(string $path): array {
  $c=jr_config(); $key=(string)($c['secret_key']??'');
  if($key===''||!function_exists('curl_init')) jr_reply(['success'=>false,'message'=>'Stripe indisponible.'],503);
  $ch=curl_init('https://api.stripe.com/v1/'.ltrim($path,'/'));
  curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_USERPWD=>$key.':',CURLOPT_TIMEOUT=>20]);
  $raw=curl_exec($ch); $status=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE); curl_close($ch);
  $d=is_string($raw)?json_decode($raw,true):null;
  if($status<200||$status>=300||!is_array($d)) jr_reply(['success'=>false,'message'=>'Vérification Stripe impossible.'],502);
  return $d;
}
function jr_secret(): string {
  $c=jr_config(); $key=(string)($c['secret_key']??'');
  if($key==='') jr_reply(['success'=>false,'message'=>'Configuration Stripe absente.'],503);
  return hash('sha256','vitrineplus-journal-access|'.$key,true);
}
function jr_cookie_payload(): ?array {
  $v=(string)($_COOKIE[VP_JOURNAL_COOKIE]??'');
  if($v==='') return null;
  $parts=explode('.',$v,2); if(count($parts)!==2) return null;
  $raw=base64_decode(strtr($parts[0],'-_','+/'),true); if(!is_string($raw)) return null;
  $expected=hash_hmac('sha256',$parts[0],jr_secret());
  if(!hash_equals($expected,$parts[1])) return null;
  $d=json_decode($raw,true);
  if(!is_array($d)||($d['expires']??0)<time()||empty($d['subscription_id'])||empty($d['email'])) return null;
  return $d;
}
function jr_is_subscriber(): bool {
  $d=jr_cookie_payload(); if(!$d) return false;
  $sub=jr_stripe_get('subscriptions/'.rawurlencode((string)$d['subscription_id']));
  if(!in_array((string)($sub['status']??''),['active','trialing'],true)) return false;
  $customerId=(string)($sub['customer']??'');
  if(!preg_match('/^cus_[A-Za-z0-9]+$/',$customerId)) return false;
  $customer=jr_stripe_get('customers/'.rawurlencode($customerId));
  return strtolower((string)($customer['email']??''))===strtolower((string)$d['email']);
}
function jr_unlocked(): bool {
  $tz=new DateTimeZone(VP_JOURNAL_TZ);
  $unlock=new DateTimeImmutable(VP_JOURNAL_UNLOCK,$tz);
  return (new DateTimeImmutable('now',$tz)) >= $unlock;
}
$action=(string)($_GET['action']??'manifest');
$method=$_SERVER['REQUEST_METHOD']??'GET';

if($action==='activate' && $method==='POST') {
  $in=json_decode((string)file_get_contents('php://input'),true);
  $sid=is_array($in)?trim((string)($in['session_id']??'')):'';
  if(!preg_match('/^cs_(test|live)_[A-Za-z0-9]+$/',$sid)) jr_reply(['success'=>false,'message'=>'Session de paiement invalide.'],422);
  $session=jr_stripe_get('checkout/sessions/'.rawurlencode($sid));
  $kind=(string)($session['metadata']['kind']??'');
  if(($session['mode']??'')!=='subscription'||$kind!=='journal_subscription'||($session['status']??'')!=='complete')
    jr_reply(['success'=>false,'message'=>'Cette session ne correspond pas à un abonnement Journal confirmé.'],403);
  $email=strtolower((string)($session['customer_details']['email']??$session['customer_email']??''));
  $subId=(string)($session['subscription']??'');
  if(!filter_var($email,FILTER_VALIDATE_EMAIL)||!preg_match('/^sub_[A-Za-z0-9]+$/',$subId))
    jr_reply(['success'=>false,'message'=>'Abonnement introuvable.'],403);
  $sub=jr_stripe_get('subscriptions/'.rawurlencode($subId));
  if(!in_array((string)($sub['status']??''),['active','trialing'],true))
    jr_reply(['success'=>false,'message'=>'Abonnement non actif.'],403);
  $payload=['email'=>$email,'subscription_id'=>$subId,'expires'=>time()+30*86400];
  $encoded=rtrim(strtr(base64_encode(json_encode($payload)),'+/','-_'),'=');
  $sig=hash_hmac('sha256',$encoded,jr_secret());
  setcookie(VP_JOURNAL_COOKIE,$encoded.'.'.$sig,['expires'=>$payload['expires'],'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
  jr_reply(['success'=>true,'subscriber_access'=>true]);
}
if($action==='logout' && $method==='POST') {
  setcookie(VP_JOURNAL_COOKIE,'',['expires'=>time()-3600,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
  jr_reply(['success'=>true]);
}
if($action==='download' && $method==='GET') {
  if(!jr_unlocked()) { http_response_code(423); exit('Cette édition sera disponible le 31 janvier 2027 à 23 h 59.'); }
  if(!jr_is_subscriber()) { http_response_code(403); exit('Abonnement Journal actif requis.'); }
  $file=__DIR__.'/journal/issues/private/journal-vitrine-plus-numero-2-fevrier-2027-complet.pdf';
  if(!is_file($file)) { http_response_code(404); exit('Édition introuvable.'); }
  header('Content-Type: application/pdf');
  header('Content-Disposition: inline; filename="Journal-Vitrine-Plus-Fevrier-2027.pdf"');
  header('Content-Length: '.filesize($file));
  readfile($file); exit;
}
if($action==='manifest' && $method==='GET') {
  $unlocked=jr_unlocked();
  $subscriber=false;
  if($unlocked && isset($_COOKIE[VP_JOURNAL_COOKIE])) {
    try { $subscriber=jr_is_subscriber(); } catch(Throwable $e) { $subscriber=false; }
  }
  jr_reply(['success'=>true,'timezone'=>VP_JOURNAL_TZ,'unlock_at'=>'2027-01-31T23:59:00+01:00','issue_1'=>[
    'title'=>'Le Journal Vitrine+ — N°1','month'=>'Janvier 2027','access'=>'free','pdf_url'=>'/journal/issues/journal-vitrine-plus-numero-1-janvier-2027-complet.pdf','pages'=>36
  ],'issue_2'=>[
    'title'=>'Le Journal Vitrine+ — N°2','month'=>'Février 2027','free_percent'=>25,'locked_until'=>'2027-01-31T23:59:00+01:00',
    'unlocked'=>$unlocked,'subscriber_access'=>$subscriber,'preview_pdf'=>'/journal/issues/journal-vitrine-plus-numero-2-fevrier-2027-gratuit-25.pdf',
    'full_download'=>$unlocked&&$subscriber?'/journal-reader.php?action=download':null,'total_pages'=>36,'preview_pages'=>9
  ]]);
}
jr_reply(['success'=>false,'message'=>'Action inconnue.'],404);
