<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function out(array $x,int $s=200): never { http_response_code($s); echo json_encode($x,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
$mail=__DIR__.'/vitrine-mail-config.php'; $mc=is_file($mail)?require $mail:[];
$u=(string)($_SERVER['PHP_AUTH_USER']??''); $p=(string)($_SERVER['PHP_AUTH_PW']??'');
$eu=(string)($mc['grand_plus_admin_user']??''); $ep=(string)($mc['grand_plus_admin_password']??'');
if($eu===''||$ep===''||!hash_equals($eu,$u)||!hash_equals($ep,$p)){header('WWW-Authenticate: Basic realm="Vitrine+ Admin"');out(['success'=>false,'message'=>'Authentification requise.'],401);}
$cfile=__DIR__.'/stripe-config.php'; $c=is_file($cfile)?require $cfile:[];
$key=(string)($c['secret_key']??''); $mode=(string)($c['mode']??'');
if(!function_exists('curl_init')||!str_starts_with($key,$mode==='test'?'sk_test_':'sk_live_')) out(['success'=>false,'message'=>'Stripe non configuré.'],503);
$in=json_decode(file_get_contents('php://input')?:'{}',true); if(!is_array($in)) out(['success'=>false,'message'=>'Requête invalide.'],400);
$amount=(int)($in['amount_cents']??0); $email=filter_var((string)($in['email']??''),FILTER_VALIDATE_EMAIL);
$ref=preg_replace('/[^A-Za-z0-9_-]/','',(string)($in['order_reference']??'')); $type=(string)($in['service_type']??'');
if($amount<100||$amount>100000000||!$email||$ref===''||!in_array($type,['website_deposit','website_balance','other_service'],true)) out(['success'=>false,'message'=>'Référence, montant ou e-mail invalide.'],422);
$desc=trim((string)($in['description']??($type==='website_deposit'?'Acompte création de site':($type==='website_balance'?'Solde création de site':'Prestation Vitrine+'))));
if(strlen($desc)>120) out(['success'=>false,'message'=>'Description trop longue.'],422);
$base=rtrim((string)($c['base_url']??'https://vitrineplus.fr'),'/');
$data=['mode'=>'payment','line_items'=>[['price_data'=>['currency'=>'eur','product_data'=>['name'=>$desc.' — '.$ref],'unit_amount'=>$amount],'quantity'=>1]],'customer_email'=>$email,'client_reference_id'=>$ref,'metadata'=>['kind'=>'service_payment','service_type'=>$type,'order_reference'=>$ref,'description'=>$desc],'success_url'=>$base.'/paiement-confirme?session_id={CHECKOUT_SESSION_ID}','cancel_url'=>$base.'/paiement-annule','locale'=>'fr'];
$ch=curl_init('https://api.stripe.com/v1/checkout/sessions'); curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_RETURNTRANSFER=>true,CURLOPT_USERPWD=>$key.':',CURLOPT_POSTFIELDS=>http_build_query($data),CURLOPT_TIMEOUT=>30,CURLOPT_HTTPHEADER=>['Idempotency-Key: vp-admin-'.hash('sha256',$ref.'|'.$type.'|'.$amount.'|'.microtime(true))]]);
$raw=curl_exec($ch); $status=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE); curl_close($ch); $j=is_string($raw)?json_decode($raw,true):null;
if($status<200||$status>=300||!is_array($j)||empty($j['url'])) out(['success'=>false,'message'=>'Stripe n’a pas pu créer le lien de paiement.'],502);
out(['success'=>true,'checkout_url'=>$j['url'],'session_id'=>$j['id']]);
