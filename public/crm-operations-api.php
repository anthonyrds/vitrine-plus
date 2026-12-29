<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
const CO_CONFIG=__DIR__.'/vitrine-mail-config.php';
const CO_CRM=__DIR__.'/vitrine-data/crm/crm.json';
const CO_TASKS=__DIR__.'/vitrine-data/crm/operations.json';
function co_reply(array $data,int $status=200): never { http_response_code($status); echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
function co_auth(): void { $c=is_file(CO_CONFIG)?require CO_CONFIG:[]; $u=(string)($c['grand_plus_admin_user']??'');$p=(string)($c['grand_plus_admin_password']??'');if($u===''||$p===''||!hash_equals($u,(string)($_SERVER['PHP_AUTH_USER']??''))||!hash_equals($p,(string)($_SERVER['PHP_AUTH_PW']??''))){header('WWW-Authenticate: Basic realm="Vitrine+ CRM"');co_reply(['success'=>false,'message'=>'Authentification requise.'],401);} }
function co_read(string $path,array $fallback=[]): array { if(!is_file($path))return $fallback;$v=json_decode((string)@file_get_contents($path),true);return is_array($v)?$v:$fallback; }
function co_save(string $path,array $v): bool { $d=dirname($path);if(!is_dir($d)&&!@mkdir($d,0755,true))return false;$tmp=$path.'.tmp';$json=json_encode($v,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);if($json===false||@file_put_contents($tmp,$json,LOCK_EX)===false)return false;return @rename($tmp,$path); }
function co_clean(mixed $v,int $max=500): string { if(!is_string($v))return ''; $s=trim(preg_replace('/[\x00-\x1F\x7F]/u','',$v)??'');return function_exists('mb_substr')?mb_substr($s,0,$max,'UTF-8'):substr($s,0,$max); }
function co_score(array $p): int { $s=0;if(filter_var((string)($p['email']??''),FILTER_VALIDATE_EMAIL))$s+=20;if(trim((string)($p['phone']??''))!=='')$s+=12;if(trim((string)($p['company']??''))!=='')$s+=8;if(trim((string)($p['website']??''))!=='')$s+=8;if((int)($p['audit_score']??0)>=70)$s+=25;elseif((int)($p['audit_score']??0)>=40)$s+=15;if(in_array((string)($p['status']??''),['qualified','meeting','proposal','negotiation'],true))$s+=20;if(trim((string)($p['problem']??''))!=='')$s+=7;return min(100,$s); }
co_auth();
$crm=co_read(CO_CRM,[]);
// Aligne le cockpit sur les mêmes sources que crm-api.php : formulaires, audits,
// Grand+ et rendez-vous. Les fichiers sources restent en lecture seule.
foreach ([
 'audit-leads.json'=>'audit',
 'contact-leads.json'=>'contact',
 'grand-plus/participations.json'=>'grand-plus',
 'bookings.json'=>'booking'
] as $sourceFile=>$sourceName) {
 $rows=co_read(__DIR__.'/vitrine-data/'.$sourceFile);
 foreach($rows as $index=>$row){
  if(!is_array($row)) continue;
  $raw=(string)($row['id']??$row['reference']??hash('sha256',json_encode($row)?: (string)$index));
  $id=$sourceName.'-'.$raw;
  $crm[$id]=array_merge($row,$crm[$id]??[],['id'=>$id,'source'=>$sourceName]);
 }
}
$db=co_read(CO_TASKS,['tasks'=>[]]);$db['tasks']=is_array($db['tasks']??null)?$db['tasks']:[];
$method=$_SERVER['REQUEST_METHOD']??'GET';
if($method==='POST'){
 $body=json_decode((string)file_get_contents('php://input'),true);if(!is_array($body))co_reply(['success'=>false,'message'=>'Requête invalide.'],400);$action=(string)($body['action']??'');
 if($action==='create_task'){$title=co_clean($body['title']??'',180);if($title==='')co_reply(['success'=>false,'message'=>'Le titre est obligatoire.'],422);$task=['id'=>bin2hex(random_bytes(12)),'prospect_id'=>'','title'=>$title,'description'=>co_clean($body['description']??'',2000),'due_at'=>co_clean($body['due_at']??date('Y-m-d'),10),'priority'=>in_array($body['priority']??'normal',['low','normal','high','urgent'],true)?$body['priority']:'normal','status'=>'open','kind'=>'manual','created_at'=>date(DATE_ATOM),'auto'=>false];array_unshift($db['tasks'],$task);if(!co_save(CO_TASKS,$db))co_reply(['success'=>false,'message'=>'Enregistrement impossible.'],500);}
 elseif($action==='update_task'){$id=co_clean($body['id']??'',80);$status=(string)($body['status']??'');if(!in_array($status,['open','done','dismissed'],true))co_reply(['success'=>false,'message'=>'Statut invalide.'],422);$found=false;foreach($db['tasks'] as &$t){if(($t['id']??'')===$id){$t['status']=$status;$t['updated_at']=date(DATE_ATOM);$found=true;break;}}unset($t);if(!$found)co_reply(['success'=>false,'message'=>'Tâche introuvable.'],404);if(!co_save(CO_TASKS,$db))co_reply(['success'=>false,'message'=>'Enregistrement impossible.'],500);}
 else co_reply(['success'=>false,'message'=>'Action inconnue.'],400);
}
elseif($method!=='GET')co_reply(['success'=>false,'message'=>'Méthode non autorisée.'],405);
// Génère une tâche unique à partir d'une prochaine action déjà renseignée dans le CRM.
$today=date('Y-m-d');$existing=[];foreach($db['tasks'] as $t){if(($t['prospect_id']??'')!=='')$existing[$t['prospect_id'].'|'.($t['due_at']??'')]=true;}
foreach($crm as $id=>$p){if(!is_array($p))continue;$status=(string)($p['status']??'new');if(in_array($status,['won','lost','refused','do_not_contact'],true))continue;$due=substr((string)($p['next_action_at']??''),0,10);$next=co_clean($p['next_action']??'',180);if($due===''||$next==='')continue;$key=(string)$id.'|'.$due;if(isset($existing[$key]))continue;$db['tasks'][]=['id'=>bin2hex(random_bytes(12)),'prospect_id'=>(string)$id,'title'=>$next,'description'=>'Relance du dossier : '.co_clean($p['company']??$p['name']??'Prospect',180),'due_at'=>$due,'priority'=>$due<$today?'high':'normal','status'=>'open','kind'=>'follow_up','created_at'=>date(DATE_ATOM),'auto'=>true];$existing[$key]=true;}
if(co_save(CO_TASKS,$db)===false){} // Le CRM reste consultable même si le stockage des tâches est momentanément indisponible.
$leads=[];$active=0;$hot=0;$pipeline=0;$won=0;foreach($crm as $id=>$p){if(!is_array($p))continue;$status=(string)($p['status']??'new');$score=co_score($p);if(!in_array($status,['won','lost','refused','do_not_contact'],true)){$active++;$pipeline+=(float)($p['estimated_value']??0);if($score>=65)$hot++;}if($status==='won')$won+=(float)($p['estimated_value']??0);$leads[]=['id'=>(string)($p['id']??$id),'name'=>co_clean($p['name']??'',100),'company'=>co_clean($p['company']??'',120),'email'=>co_clean($p['email']??'',180),'phone'=>co_clean($p['phone']??'',50),'source'=>co_clean($p['source']??'manual',40),'status'=>$status,'score'=>$score,'score_label'=>$score>=65?'Prioritaire':($score>=40?'À travailler':'À qualifier'),'next_action'=>co_clean($p['next_action']??'',180),'next_action_at'=>co_clean($p['next_action_at']??'',30),'estimated_value'=>(float)($p['estimated_value']??0),'created_at'=>co_clean($p['created_at']??'',40)];}
usort($leads,static fn($a,$b)=>$b['score']<=>$a['score']);$open=array_values(array_filter($db['tasks'],static fn($t)=>($t['status']??'')==='open'));$overdue=count(array_filter($open,static fn($t)=>substr((string)($t['due_at']??''),0,10)<$today));$dueToday=count(array_filter($open,static fn($t)=>substr((string)($t['due_at']??''),0,10)===$today));
$automations=[['id'=>'new-lead','name'=>'Prise en charge des nouveaux leads','description'=>'Les prospects issus des formulaires et audits sont centralisés dans le CRM existant.','trigger'=>'Nouveau prospect importé dans le CRM','action'=>'Le prospect apparaît dans la file de priorisation.','enabled'=>true,'guardrail'=>'Aucun e-mail automatique non sollicité.'],['id'=>'follow-up','name'=>'Relances à échéance','description'=>'Une tâche est créée automatiquement depuis la prochaine action et sa date déjà renseignées sur la fiche prospect.','trigger'=>'Une prochaine action et une date sont renseignées','action'=>'Création d’une tâche unique à traiter.','enabled'=>true,'guardrail'=>'Pas de doublon pour un même prospect et une même échéance.'],['id'=>'scoring','name'=>'Scoring commercial','description'=>'Classe les dossiers selon la complétude, le score d’audit, le besoin et l’avancement du pipeline.','trigger'=>'À chaque actualisation du cockpit','action'=>'Classement des prospects du plus prometteur au moins documenté.','enabled'=>true,'guardrail'=>'Score indicatif, aucune promesse de conversion.'],['id'=>'consent','name'=>'Protection des préférences','description'=>'Les campagnes marketing restent dans le module e-mail existant et doivent respecter le consentement et les désinscriptions.','trigger'=>'Avant chaque campagne marketing','action'=>'Exclusion des contacts non éligibles.','enabled'=>true,'guardrail'=>'Pas de création automatique de consentement.']];
co_reply(['success'=>true,'metrics'=>['active_leads'=>$active,'hot_leads'=>$hot,'overdue_tasks'=>$overdue,'due_today'=>$dueToday,'open_tasks'=>count($open),'pipeline_value'=>$pipeline,'won_value'=>$won],'leads'=>array_slice($leads,0,20),'tasks'=>array_slice($db['tasks'],0,150),'automations'=>$automations]);
