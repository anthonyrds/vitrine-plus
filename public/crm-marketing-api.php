<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
const CMA_CONFIG=__DIR__.'/vitrine-mail-config.php';
const CMA_DATA=__DIR__.'/vitrine-data/crm/marketing.json';
function cma_reply(array $d,int $s=200): never { http_response_code($s); echo json_encode($d,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
function cma_config(): array { if(!is_file(CMA_CONFIG)) return []; $v=require CMA_CONFIG; return is_array($v)?$v:[]; }
function cma_auth(): void { $c=cma_config(); $u=(string)($c['grand_plus_admin_user']??''); $p=(string)($c['grand_plus_admin_password']??''); if($u===''||$p===''||!hash_equals($u,(string)($_SERVER['PHP_AUTH_USER']??''))||!hash_equals($p,(string)($_SERVER['PHP_AUTH_PW']??''))){ header('WWW-Authenticate: Basic realm="Vitrine+ CRM Marketing"'); cma_reply(['success'=>false,'message'=>'Authentification requise.'],401); } }
function cma_read(): array { if(!is_file(CMA_DATA)) return ['campaigns'=>[],'suppressed'=>[],'tokens'=>[]]; $v=json_decode((string)@file_get_contents(CMA_DATA),true); return is_array($v)?array_merge(['campaigns'=>[],'suppressed'=>[],'tokens'=>[]],$v):['campaigns'=>[],'suppressed'=>[],'tokens'=>[]]; }
function cma_save(array $v): bool { $d=dirname(CMA_DATA); if(!is_dir($d)&&!mkdir($d,0755,true)) return false; return file_put_contents(CMA_DATA,json_encode($v,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),LOCK_EX)!==false; }
function cma_clean(string $s,int $max=5000): string { $s=trim(preg_replace('/[\x00-\x1F\x7F]/u','',$s)??''); return function_exists('mb_substr')?mb_substr($s,0,$max,'UTF-8'):substr($s,0,$max); }
function cma_smtp(string $to,string $subject,string $html,array $c,string $unsubscribeUrl=''): array {
 $host=trim((string)($c['smtp_host']??''));$port=(int)($c['smtp_port']??465);$user=trim((string)($c['smtp_username']??''));$pass=(string)($c['smtp_password']??'');$from=trim((string)($c['from_email']??$user));$fromName=(string)($c['from_name']??'Vitrine+');
 if($host===''||$user===''||$pass===''||!filter_var($from,FILTER_VALIDATE_EMAIL)||!filter_var($to,FILTER_VALIDATE_EMAIL)) return [false,'Configuration SMTP incomplète ou e-mail invalide.'];
 $errno=0;$err='';$sock=@stream_socket_client(($port===465?'ssl://':'').$host.':'.$port,$errno,$err,15,STREAM_CLIENT_CONNECT);if(!$sock)return [false,'Connexion SMTP impossible.'];stream_set_timeout($sock,15);
 $read=static function($s):string{$r='';while(!feof($s)){ $l=fgets($s,515);if($l===false)break;$r.=$l;if(strlen($l)>=4&&$l[3]===' ')break;}return $r;};
 $cmd=static function($s,string $line,int $code)use($read):bool{if(fwrite($s,$line."\r\n")===false)return false;return (int)substr(trim($read($s)),0,3)===$code;};
 if((int)substr(trim($read($sock)),0,3)!==220||!$cmd($sock,'EHLO vitrineplus.fr',250)){fclose($sock);return [false,'Négociation SMTP impossible.'];}
 if($port===587){if(!$cmd($sock,'STARTTLS',220)||!@stream_socket_enable_crypto($sock,true,STREAM_CRYPTO_METHOD_TLS_CLIENT)||!$cmd($sock,'EHLO vitrineplus.fr',250)){fclose($sock);return [false,'TLS SMTP impossible.'];}}
 if(!$cmd($sock,'AUTH LOGIN',334)||!$cmd($sock,base64_encode($user),334)||!$cmd($sock,base64_encode($pass),235)||!$cmd($sock,'MAIL FROM:<'.$from.'>',250)||!$cmd($sock,'RCPT TO:<'.$to.'>',250)||!$cmd($sock,'DATA',354)){fclose($sock);return [false,'Authentification ou acceptation SMTP refusée.'];}
 $sub='=?UTF-8?B?'.base64_encode($subject).'?=';$name='=?UTF-8?B?'.base64_encode($fromName).'?=';
 $headers=['Date: '.date(DATE_RFC2822),'From: '.$name.' <'.$from.'>','To: <'.$to.'>','Subject: '.$sub,'MIME-Version: 1.0','Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: 8bit','List-Unsubscribe: <'.($unsubscribeUrl!==''?$unsubscribeUrl:'https://vitrineplus.fr').'>', 'List-Unsubscribe-Post: List-Unsubscribe=One-Click'];
 $msg=implode("\r\n",$headers)."\r\n\r\n".str_replace(["\r\n","\r","\n"],"\r\n",$html);$msg=preg_replace('/\r\n\./',"\r\n..",$msg)??$msg;
 fwrite($sock,$msg."\r\n.\r\n");$ok=(int)substr(trim($read($sock)),0,3)===250;$cmd($sock,'QUIT',221);fclose($sock);return [$ok,$ok?'Message accepté par le serveur SMTP.':'Le serveur SMTP a refusé le message.'];
}
function cma_leads(): array { $out=[]; foreach(['audit-leads.json','contact-leads.json','crm/crm.json','grand-plus/participations.json'] as $f){$p=__DIR__.'/vitrine-data/'.$f;if(!is_file($p))continue;$a=json_decode((string)@file_get_contents($p),true);if(!is_array($a))continue;foreach($a as $x){if(!is_array($x))continue;$email=strtolower(trim((string)($x['email']??'')));if(filter_var($email,FILTER_VALIDATE_EMAIL))$out[$email]=$x+['email'=>$email];}}return array_values($out); }
// Désinscription publique par jeton opaque, sans exposer l'adresse dans l'URL.
if(($_SERVER['REQUEST_METHOD']??'GET')==='GET' && isset($_GET['unsubscribe'])){ $db=cma_read();$token=(string)$_GET['unsubscribe'];$email=$db['tokens'][$token]??'';if($email!==''){$db['suppressed'][$email]=date(DATE_ATOM);unset($db['tokens'][$token]);cma_save($db);}header('Content-Type: text/html; charset=utf-8');echo '<!doctype html><html lang="fr"><meta charset="utf-8"><title>Désinscription Vitrine+</title><body style="font:16px Arial;max-width:620px;margin:12vh auto;padding:24px;color:#171717"><h1>Préférences e-mail mises à jour</h1><p>'.($email!==''?'Cette adresse ne recevra plus les campagnes marketing Vitrine+.':'Ce lien de désinscription n’est plus valide.').'</p><a href="https://vitrineplus.fr">Retour sur Vitrine+</a></body></html>';exit; }
cma_auth();$db=cma_read();$method=$_SERVER['REQUEST_METHOD']??'GET';
if($method==='GET'){$leads=cma_leads();$eligible=[];foreach($leads as $l){$e=strtolower((string)$l['email']);if(($l['marketing_consent']??false)===true&&!isset($db['suppressed'][$e]))$eligible[]=['name'=>(string)($l['name']??$l['company']??''),'email'=>$e];}cma_reply(['success'=>true,'eligible_count'=>count($eligible),'campaigns'=>array_slice($db['campaigns'],0,50),'smtp_configured'=>!empty(cma_config()['smtp_host'])&&!empty(cma_config()['smtp_username'])&&!empty(cma_config()['smtp_password'])]);}
if($method!=='POST')cma_reply(['success'=>false,'message'=>'Méthode non autorisée.'],405);$body=json_decode((string)file_get_contents('php://input'),true);if(!is_array($body))cma_reply(['success'=>false,'message'=>'Données invalides.'],400);
$subject=cma_clean((string)($body['subject']??''),180);$content=cma_clean((string)($body['content']??''),12000);$action=(string)($body['action']??'');
if($action==='send_campaign'){
 if($subject===''||$content==='')cma_reply(['success'=>false,'message'=>'Objet et contenu obligatoires.'],422);
 $leads=cma_leads();$recipients=[];foreach($leads as $l){$e=strtolower((string)$l['email']);if(($l['marketing_consent']??false)===true&&!isset($db['suppressed'][$e]))$recipients[$e]=$l;}
 if(!$recipients)cma_reply(['success'=>false,'message'=>'Aucun contact avec consentement marketing explicite.'],422);
 if(count($recipients)>20)cma_reply(['success'=>false,'message'=>'Limite de sécurité : 20 destinataires par envoi. Réduis le segment et envoie par lots maîtrisés.'],422);
 $campaign=['id'=>bin2hex(random_bytes(8)),'subject'=>$subject,'created_at'=>date(DATE_ATOM),'sent'=>0,'failed'=>0,'status'=>'sending'];
 foreach($recipients as $email=>$lead){$token=bin2hex(random_bytes(24));$db['tokens'][$token]=$email;$url='https://vitrineplus.fr/crm-marketing-api.php?unsubscribe='.rawurlencode($token);$name=htmlspecialchars((string)($lead['name']??$lead['company']??''),ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');$safe=nl2br(htmlspecialchars($content,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8'));$html='<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:28px;color:#171717"><div style="font-size:24px;font-weight:bold">Vitrine<span style="color:#c8a45d">+</span></div><p>Bonjour '.($name?:'').',</p><div style="line-height:1.7">'.$safe.'</div><hr style="border:0;border-top:1px solid #eee;margin:28px 0"><small style="color:#777">Vous recevez ce message car vous avez accepté de recevoir les communications de Vitrine+. <a href="'.htmlspecialchars($url,ENT_QUOTES).'">Se désinscrire</a>.</small></div>';
 [$ok,$message]=cma_smtp($email,$subject,$html,cma_config(),$url);if($ok)$campaign['sent']++;else{$campaign['failed']++;unset($db['tokens'][$token]);}}
 $campaign['status']=$campaign['failed']===0?'sent':($campaign['sent']>0?'partial':'failed');array_unshift($db['campaigns'],$campaign);if(!cma_save($db))cma_reply(['success'=>false,'message'=>'Envoi effectué mais historique non enregistré.'],500);cma_reply(['success'=>true,'campaign'=>$campaign,'message'=>$campaign['sent'].' e-mail(s) accepté(s), '.$campaign['failed'].' échec(s).']);
}
cma_reply(['success'=>false,'message'=>'Action inconnue.'],400);
