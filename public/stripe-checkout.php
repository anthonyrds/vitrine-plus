<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
const CFG = __DIR__.'/stripe-config.php';
const SHOP = __DIR__.'/vitrine-data/shop/shop.json';
function reply(array $d,int $s=200): never { http_response_code($s); echo json_encode($d,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
function read_data(string $p,array $fallback=[]): array { if(!is_file($p)) return $fallback; $v=json_decode((string)file_get_contents($p),true); return is_array($v)?$v:$fallback; }
function load_cfg(): array {
 if(!is_file(CFG)) reply(['success'=>false,'message'=>'Stripe n’est pas configuré côté serveur.'],503);
 $c=require CFG; if(!is_array($c)) reply(['success'=>false,'message'=>'Configuration Stripe invalide.'],503);
 $key=(string)($c['secret_key']??''); $mode=(string)($c['mode']??'');
 if(!in_array($mode,['test','live'],true) || !str_starts_with($key,$mode==='test'?'sk_test_':'sk_live_')) reply(['success'=>false,'message'=>'Clé Stripe et mode configuré incohérents.'],503);
 if(!function_exists('curl_init')) reply(['success'=>false,'message'=>'L’extension PHP cURL est nécessaire.'],503);
 return $c;
}
function stripe_create(array $c,array $data,string $idem): array {
 $ch=curl_init('https://api.stripe.com/v1/checkout/sessions');
 curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_RETURNTRANSFER=>true,CURLOPT_USERPWD=>$c['secret_key'].':',CURLOPT_POSTFIELDS=>http_build_query($data),CURLOPT_TIMEOUT=>30,CURLOPT_HTTPHEADER=>['Idempotency-Key: '.$idem]]);
 $raw=curl_exec($ch); $status=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE); $err=curl_error($ch); curl_close($ch);
 $json=is_string($raw)?json_decode($raw,true):null;
 if($status<200||$status>=300||!is_array($json)||empty($json['url'])) reply(['success'=>false,'message'=>'Stripe : '.(is_array($json)?($json['error']['message']??'erreur inconnue'):$err)],502);
 return $json;
}
function find_record(array $rows,string $ref): ?array { foreach($rows as $row) if(is_array($row)&&($row['reference']??'')===$ref) return $row; return null; }
$input=json_decode(file_get_contents('php://input')?:'{}',true);
if(!is_array($input)) reply(['success'=>false,'message'=>'Requête invalide.'],400);
$c=load_cfg(); $kind=(string)($input['kind']??''); $base=rtrim((string)($c['base_url']??'https://vitrineplus.fr'),'/');
$mode='payment'; $email=''; $reference=''; $metadata=['kind'=>$kind]; $lineItems=[];
if($kind==='shop_order'||$kind==='gift_card'){
 $reference=trim((string)($input['reference']??'')); if($reference==='') reply(['success'=>false,'message'=>'Référence manquante.'],422);
 $shop=read_data(SHOP,['orders'=>[],'giftcards'=>[]]); $row=null;
 if($kind==='shop_order') $row=find_record($shop['orders']??[],$reference); else $row=find_record($shop['giftcards']??[],$reference);
 if(!$row) reply(['success'=>false,'message'=>'Commande introuvable.'],404);
 if($kind==='shop_order'){
   if(($row['payment_status']??'')==='paid') reply(['success'=>false,'message'=>'Commande déjà réglée.'],409);
   $amount=(int)round((float)($row['total']??0)*100); $email=(string)($row['customer']['email']??'');
 } else {
   if(($row['status']??'')!=='awaiting_payment') reply(['success'=>false,'message'=>'Bon cadeau non payable.'],409);
   $amount=(int)round((float)($row['amount']??0)*100); $email=(string)($row['email']??'');
 }
 if($amount<100) reply(['success'=>false,'message'=>'Montant de commande invalide.'],422);
 $title=$kind==='shop_order'?'Commande boutique Vitrine+ '.$reference:'Bon cadeau Vitrine+ '.$reference;
 $lineItems=[['price_data'=>['currency'=>'eur','product_data'=>['name'=>$title],'unit_amount'=>$amount],'quantity'=>1]];
 $metadata['reference']=$reference;
} elseif($kind==='journal_subscription'){
 $email=filter_var((string)($input['email']??''),FILTER_VALIDATE_EMAIL)?strtolower(trim((string)$input['email'])):'';
 if(!$email) reply(['success'=>false,'message'=>'Adresse e-mail invalide.'],422);
 $mode='subscription'; $lineItems=[['price_data'=>['currency'=>'eur','product_data'=>['name'=>'Le Journal Vitrine+'],'unit_amount'=>1290,'recurring'=>['interval'=>'month']],'quantity'=>1]];
 $metadata['email']=$email;
} elseif($kind==='maintenance_subscription'||$kind==='service_subscription'){
 $email=filter_var((string)($input['email']??''),FILTER_VALIDATE_EMAIL)?strtolower(trim((string)$input['email'])):'';
 $plan=(string)($input['plan']??'');
 $catalogFile=__DIR__.'/vitrine-data/services/plans.json';
 $catalog=is_file($catalogFile)?json_decode((string)file_get_contents($catalogFile),true):[];
 $selected=null;
 if(is_array($catalog)) foreach($catalog as $candidate) if(is_array($candidate)&&($candidate['id']??'')===$plan&&!empty($candidate['active'])) $selected=$candidate;
 $legacy=$c['maintenance_plans'][$plan]??null;
 if(!$email||(!$selected&&!is_array($legacy))) reply(['success'=>false,'message'=>'Formule ou adresse e-mail invalide.'],422);
 $name=(string)($selected['name']??$legacy['name']);
 $amount=(int)($selected['amount_cents']??$legacy['amount']??0);
 if($amount<100) reply(['success'=>false,'message'=>'Tarif mensuel invalide.'],422);
 $mode='subscription'; $lineItems=[['price_data'=>['currency'=>'eur','product_data'=>['name'=>$name],'unit_amount'=>$amount,'recurring'=>['interval'=>'month']],'quantity'=>1]];
 $metadata['kind']='service_subscription'; $metadata['plan']=$plan; $metadata['email']=$email;
} elseif($kind==='service_payment'){
 // Service payments are initiated only by an authenticated administrator endpoint.
 reply(['success'=>false,'message'=>'Utilisez le module de règlement sécurisé de l’administration pour les prestations.'],403);
} else reply(['success'=>false,'message'=>'Type de paiement non pris en charge.'],422);
$successUrl=$kind==='journal_subscription'?$base.'/journal?session_id={CHECKOUT_SESSION_ID}':$base.'/paiement-confirme?session_id={CHECKOUT_SESSION_ID}';
$payload=['mode'=>$mode,'line_items'=>$lineItems,'success_url'=>$successUrl,'cancel_url'=>$base.'/paiement-annule','locale'=>'fr','metadata'=>$metadata];
if($email!=='') $payload['customer_email']=$email;
if($reference!=='') $payload['client_reference_id']=$reference;
$s=stripe_create($c,$payload,'vp-checkout-'.hash('sha256',$kind.'|'.$reference.'|'.$email.'|'.date('Y-m-d-H')));
reply(['success'=>true,'checkout_url'=>$s['url'],'session_id'=>$s['id']]);
