<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
const CFG=__DIR__.'/stripe-config.php'; const LEDGER=__DIR__.'/vitrine-data/stripe/ledger.json'; const PLANS=__DIR__.'/vitrine-data/services/plans.json';
function reply(array $d,int $s=200): never {http_response_code($s);echo json_encode($d,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);exit;}
function readj(string $f,array $d=[]):array {if(!is_file($f))return $d;$x=json_decode((string)file_get_contents($f),true);return is_array($x)?$x:$d;}
$c=is_file(__DIR__.'/vitrine-mail-config.php')?require __DIR__.'/vitrine-mail-config.php':[];if(!is_array($c))$c=[];$u=(string)($c['grand_plus_admin_user']??'');$p=(string)($c['grand_plus_admin_password']??'');
if($u===''||$p===''||!hash_equals($u,(string)($_SERVER['PHP_AUTH_USER']??''))||!hash_equals($p,(string)($_SERVER['PHP_AUTH_PW']??''))){header('WWW-Authenticate: Basic realm="Vitrine+ Revenus"');reply(['success'=>false,'message'=>'Authentification requise.'],401);}
$cfg=is_file(CFG)?require CFG:[];if(!is_array($cfg))$cfg=[];$ledger=readj(LEDGER,['events'=>[],'payments'=>[],'subscriptions'=>[]]);$plans=readj(PLANS,[]);
if(($_SERVER['REQUEST_METHOD']??'GET')==='GET'){
 $payments=$ledger['payments']??[];$subs=$ledger['subscriptions']??[];$paid=0.0;$failed=0.0;$refunds=0.0;foreach($payments as $x){$a=(float)($x['amount']??0);if(($x['status']??'')==='paid')$paid+=$a;elseif(($x['status']??'')==='failed')$failed+=$a;elseif(($x['status']??'')==='refunded')$refunds+=abs($a);}
 $mrr=0.0;foreach($subs as $s){if(($s['status']??'')==='active'){$plan=(string)($s['plan']??'');$snapshot=(float)($s['amount']??0);if($snapshot>0)$mrr+=$snapshot;elseif($plan==='journal')$mrr+=12.90;elseif(isset($cfg['maintenance_plans'][$plan]['amount']))$mrr+=(int)$cfg['maintenance_plans'][$plan]['amount']/100;else foreach($plans as $pl)if(($pl['id']??'')===$plan)$mrr+=(int)($pl['amount_cents']??0)/100;}}
 $mode=(string)($cfg['mode']??'');$secret=(string)($cfg['secret_key']??'');$configured=in_array($mode,['test','live'],true)&&str_starts_with($secret,$mode==='live'?'sk_live_':'sk_test_');
 reply(['success'=>true,'configured'=>$configured,'mode'=>$mode!==''?$mode:'non configuré','totals'=>['payments'=>count($payments),'paid_gross'=>round($paid,2),'net_collected'=>round($paid-$refunds,2),'failed'=>round($failed,2),'refunds'=>round($refunds,2),'mrr'=>round($mrr,2),'active_subscriptions'=>count(array_filter($subs,fn($s)=>($s['status']??'')==='active'))],'payments'=>array_slice(array_reverse($payments),0,100),'subscriptions'=>array_slice(array_reverse($subs),0,100),'plans'=>$plans]);
}
if(($_SERVER['REQUEST_METHOD']??'')!=='POST')reply(['success'=>false,'message'=>'Méthode non autorisée.'],405);
$in=json_decode(file_get_contents('php://input')?:'{}',true);if(!is_array($in))reply(['success'=>false,'message'=>'Données invalides.'],400);$action=(string)($in['action']??'');
if($action==='save_plan'){
 $name=trim(strip_tags((string)($in['name']??'')));$desc=trim(strip_tags((string)($in['description']??'')));$amount=(int)($in['amount_cents']??0);$id=preg_replace('/[^a-z0-9-]/','-',strtolower(trim((string)($in['id']??''))));$id=trim((string)$id,'-');
 if($name===''||$id===''||$amount<100||$amount>100000000)reply(['success'=>false,'message'=>'Nom, identifiant et tarif mensuel valide requis.'],422);
 $plans=array_values(array_filter($plans,fn($x)=>($x['id']??'')!==$id));$plans[]=['id'=>$id,'name'=>$name,'description'=>$desc,'amount_cents'=>$amount,'active'=>!empty($in['active']),'updated_at'=>date(DATE_ATOM)];
 $dir=dirname(PLANS);if(!is_dir($dir)&&!mkdir($dir,0750,true)&&!is_dir($dir))reply(['success'=>false,'message'=>'Stockage indisponible.'],500);if(file_put_contents(PLANS,json_encode($plans,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),LOCK_EX)===false)reply(['success'=>false,'message'=>'Enregistrement impossible.'],500);reply(['success'=>true,'plans'=>$plans]);
}
if($action==='cancel_subscription'){
 $id=trim((string)($in['subscription_id']??''));
 if($id===''||!preg_match('/^sub_[A-Za-z0-9]+$/',$id))reply(['success'=>false,'message'=>'Identifiant d’abonnement invalide.'],422);
 $key=(string)($cfg['secret_key']??'');
 if(!str_starts_with($key,($cfg['mode']??'')==='live'?'sk_live_':'sk_test_')||!function_exists('curl_init'))reply(['success'=>false,'message'=>'Stripe n’est pas disponible.'],503);
 $ch=curl_init('https://api.stripe.com/v1/subscriptions/'.rawurlencode($id));
 curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_RETURNTRANSFER=>true,CURLOPT_USERPWD=>$key.':',CURLOPT_POSTFIELDS=>http_build_query(['cancel_at_period_end'=>'true']),CURLOPT_TIMEOUT=>25]);
 $raw=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);$result=is_string($raw)?json_decode($raw,true):null;
 if($status<200||$status>=300||!is_array($result))reply(['success'=>false,'message'=>'Stripe n’a pas accepté la demande de résiliation.'],502);
 foreach($ledger['subscriptions'] as &$sub)if(($sub['subscription_id']??'')===$id)$sub['cancel_at_period_end']=true;unset($sub);
 $dir=dirname(LEDGER);if(!is_dir($dir))mkdir($dir,0750,true);file_put_contents(LEDGER,json_encode($ledger,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),LOCK_EX);
 reply(['success'=>true,'message'=>'Résiliation programmée à la fin de la période en cours.']);
}
if($action==='delete_plan'||$action==='archive_plan'){$id=(string)($in['id']??'');foreach($plans as &$plan)if(($plan['id']??'')===$id)$plan['active']=false;unset($plan);if(!is_dir(dirname(PLANS)))mkdir(dirname(PLANS),0750,true);file_put_contents(PLANS,json_encode($plans,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),LOCK_EX);reply(['success'=>true,'plans'=>$plans]);}
reply(['success'=>false,'message'=>'Action inconnue.'],422);
