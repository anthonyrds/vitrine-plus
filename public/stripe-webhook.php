<?php
declare(strict_types=1);
const CFG=__DIR__.'/stripe-config.php';
const SHOP=__DIR__.'/vitrine-data/shop/shop.json';
const LEDGER=__DIR__.'/vitrine-data/stripe/ledger.json';
require_once __DIR__.'/giftcard-mailer.php';
function finish(int $s=200): never { http_response_code($s); echo 'ok'; exit; }
function readj(string $p,array $d=[]): array { if(!is_file($p)) return $d; $x=json_decode((string)file_get_contents($p),true); return is_array($x)?$x:$d; }
function writej(string $p,array $d): void { $dir=dirname($p); if(!is_dir($dir)&&!mkdir($dir,0750,true)&&!is_dir($dir)) finish(500); $f=fopen($p,'c+'); if(!$f) finish(500); if(!flock($f,LOCK_EX)){fclose($f);finish(500);} ftruncate($f,0); rewind($f); fwrite($f,json_encode($d,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)); fflush($f); flock($f,LOCK_UN); fclose($f); }
$c=is_file(CFG)?require CFG:[]; $secret=(string)($c['webhook_secret']??''); if(!str_starts_with($secret,'whsec_')) finish(503);
$raw=file_get_contents('php://input')?:''; $header=(string)($_SERVER['HTTP_STRIPE_SIGNATURE']??''); $parts=[];
foreach(explode(',',$header) as $p){$a=explode('=',$p,2);if(count($a)===2)$parts[$a[0]][]=$a[1];}
$t=(int)($parts['t'][0]??0); if(!$t||abs(time()-$t)>300) finish(400);
$expected=hash_hmac('sha256',$t.'.'.$raw,$secret); $valid=false; foreach($parts['v1']??[] as $sig) if(hash_equals($expected,$sig)) $valid=true; if(!$valid) finish(400);
$event=json_decode($raw,true); if(!is_array($event)||empty($event['id'])) finish(400);
$ledger=readj(LEDGER,['events'=>[],'payments'=>[],'subscriptions'=>[]]);
if(in_array($event['id'],$ledger['events'],true)) finish();
$type=(string)($event['type']??''); $o=$event['data']['object']??[]; $m=is_array($o['metadata']??null)?$o['metadata']:[];
$kind=(string)($m['kind']??''); $ref=(string)($m['reference']??''); $now=date(DATE_ATOM);
if($type==='checkout.session.completed' && (($o['payment_status']??'')==='paid' || ($o['mode']??'')==='subscription')){
 $amount=((int)($o['amount_total']??0))/100;
 $ledger['payments'][]=['event_id'=>$event['id'],'kind'=>$kind,'reference'=>$ref,'amount'=>$amount,'currency'=>$o['currency']??'eur','status'=>'paid','created'=>$now,'session_id'=>$o['id']??'','payment_intent'=>$o['payment_intent']??'','customer'=>$o['customer']??'','subscription'=>$o['subscription']??''];
 if($kind==='shop_order'||$kind==='gift_card'){
   $shop=readj(SHOP,['orders'=>[],'giftcards'=>[]]);
   $bucket=$kind==='shop_order'?'orders':'giftcards';
   foreach($shop[$bucket]??[] as &$row) if(($row['reference']??'')===$ref){
     if($kind==='shop_order'){
       $row['payment_status']='paid';$row['status']='processing';
       $giftId=(string)($row['giftcard_id']??'');
       if($giftId!==''){
         foreach($shop['giftcards'] as &$gift){
           if(($gift['id']??'')!==$giftId)continue;
           $balance=isset($gift['remaining_balance'])?(float)$gift['remaining_balance']:(float)($gift['amount']??0);
           $balance=max(0,round($balance-(float)($row['giftcard_discount']??0),2));
           $gift['remaining_balance']=$balance;
           $gift['last_used_at']=$now;
           $gift['last_order_reference']=$ref;
           unset($gift['reserved_by'],$gift['reserved_until']);
           if($balance<=0)$gift['status']='redeemed';
           break;
         }
         unset($gift);
       }
     }
     else {
       $row['paid_at']=$now;
       vp_issue_giftcard($row);
       $mailConfigPath=__DIR__.'/vitrine-mail-config.php';
       $mailConfig=is_file($mailConfigPath)?require $mailConfigPath:[];
       [$mailSent,$mailMessage]=vp_send_giftcard_email($row,is_array($mailConfig)?$mailConfig:[]);
       $row['email_sent']=$mailSent;
       $row['email_last_attempt_at']=$now;
       $row['email_last_error']=$mailSent?'':$mailMessage;
       $row['email_sent_at']=$mailSent?$now:($row['email_sent_at']??'');
     }
     $row['paid_at']=$now;$row['stripe_session_id']=$o['id']??'';$row['stripe_payment_intent']=$o['payment_intent']??'';break;
   } unset($row); writej(SHOP,$shop);
 }
 if($kind==='journal_subscription'||$kind==='maintenance_subscription'){
   $ledger['subscriptions'][]=['kind'=>$kind,'plan'=>$m['plan']??'journal','email'=>strtolower((string)($o['customer_details']['email']??$o['customer_email']??$m['email']??'')),'customer_id'=>$o['customer']??'','subscription_id'=>$o['subscription']??'','status'=>'active','created_at'=>$now];
 }
}
if($type==='invoice.paid'||$type==='invoice.payment_failed'){
 $ledger['payments'][]=['event_id'=>$event['id'],'kind'=>'subscription_invoice','amount'=>((int)($o[$type==='invoice.paid'?'amount_paid':'amount_due']??0))/100,'currency'=>$o['currency']??'eur','status'=>$type==='invoice.paid'?'paid':'failed','created'=>$now,'customer'=>$o['customer']??'','subscription'=>$o['subscription']??''];
}
if($type==='customer.subscription.updated'||$type==='customer.subscription.deleted'){
 foreach($ledger['subscriptions'] as &$s) if(($s['subscription_id']??'')===($o['id']??'')) $s['status']=(string)($o['status']??'canceled'); unset($s);
}
if($type==='charge.refunded'){
 $ledger['payments'][]=['event_id'=>$event['id'],'kind'=>'refund','amount'=>-((int)($o['amount_refunded']??0))/100,'currency'=>$o['currency']??'eur','status'=>'refunded','created'=>$now,'payment_intent'=>$o['payment_intent']??''];
}
$ledger['events'][]=$event['id']; if(count($ledger['events'])>5000)$ledger['events']=array_slice($ledger['events'],-4000);
writej(LEDGER,$ledger);
if($kind==='journal_subscription'||$kind==='maintenance_subscription'||$type==='invoice.paid'||$type==='invoice.payment_failed'){
 $jf=__DIR__.'/vitrine-data/journal/payments.json'; $j=readj($jf,['events'=>[],'payments'=>[],'subscriptions'=>[]]);
 if(!in_array($event['id'],$j['events']??[],true)){
   $j['events'][]=$event['id'];
   if(isset($ledger['payments'][array_key_last($ledger['payments'])])) $j['payments'][]=$ledger['payments'][array_key_last($ledger['payments'])];
   $j['subscriptions']=$ledger['subscriptions'];
   writej($jf,$j);
 }
}
finish();
