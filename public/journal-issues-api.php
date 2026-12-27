<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
const JOURNAL_CONFIG = __DIR__ . '/vitrine-mail-config.php';
const ISSUES_FILE = __DIR__ . '/vitrine-data/journal/issues.json';
const ISSUES_DIR = __DIR__ . '/journal/issues';
function jreply(array $data, int $status=200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
function jsub(string $s,int $n): string { return function_exists('mb_substr') ? mb_substr($s,0,$n,'UTF-8') : substr($s,0,$n); }
function jread(): array { if (!is_file(ISSUES_FILE)) return ['issues'=>[]]; $d=json_decode((string)file_get_contents(ISSUES_FILE),true); return is_array($d)?array_merge(['issues'=>[]],$d):['issues'=>[]]; }
function jwrite(array $d): void { $dir=dirname(ISSUES_FILE); if(!is_dir($dir)&&!mkdir($dir,0750,true)&&!is_dir($dir)) jreply(['success'=>false,'message'=>'Stockage indisponible.'],500); $fp=fopen(ISSUES_FILE,'c+'); if(!$fp) jreply(['success'=>false,'message'=>'Écriture impossible.'],500); if(!flock($fp,LOCK_EX)){fclose($fp);jreply(['success'=>false,'message'=>'Verrouillage impossible.'],500);} ftruncate($fp,0); rewind($fp); fwrite($fp,json_encode($d,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)); fflush($fp); flock($fp,LOCK_UN); fclose($fp); }
$c=is_file(JOURNAL_CONFIG)?require JOURNAL_CONFIG:[]; if(!is_array($c))$c=[]; $eu=(string)($c['grand_plus_admin_user']??''); $ep=(string)($c['grand_plus_admin_password']??'');
if($eu===''||$ep===''||!hash_equals($eu,(string)($_SERVER['PHP_AUTH_USER']??''))||!hash_equals($ep,(string)($_SERVER['PHP_AUTH_PW']??''))){header('WWW-Authenticate: Basic realm="Vitrine+ Journal"');jreply(['success'=>false,'message'=>'Authentification administrateur requise.'],401);}
$method=$_SERVER['REQUEST_METHOD']??'GET'; $action=(string)($_GET['action']??'list'); $data=jread();
if($action==='list'&&$method==='GET') jreply(['success'=>true,'issues'=>$data['issues']]);
if($action==='save'&&$method==='POST'){
 $p=json_decode((string)file_get_contents('php://input'),true); if(!is_array($p))jreply(['success'=>false,'message'=>'Données invalides.'],400);
 $id=preg_replace('/[^a-zA-Z0-9_-]/','',(string)($p['id']??'')); $title=trim((string)($p['title']??'')); $issueDate=trim((string)($p['issue_date']??'')); $summary=trim((string)($p['summary']??'')); $pdf=trim((string)($p['pdf_url']??'')); $status=(string)($p['status']??'draft'); $access=(string)($p['access']??'subscribers');
 if($title===''||$issueDate===''||!preg_match('/^\d{4}-\d{2}$/',$issueDate))jreply(['success'=>false,'message'=>'Indiquez un titre et un mois au format AAAA-MM.'],422);
 if(!in_array($status,['draft','published'],true)||!in_array($access,['free','subscribers'],true))jreply(['success'=>false,'message'=>'Statut ou accès invalide.'],422);
 if($pdf!=='' && !preg_match('#^/journal/issues/[a-zA-Z0-9._-]+\.pdf$#',$pdf))jreply(['success'=>false,'message'=>'Le PDF doit être un fichier du dossier /journal/issues/.'],422);
 if($id==='')$id='issue-'.bin2hex(random_bytes(5)); $row=['id'=>$id,'title'=>jsub($title,140),'issue_date'=>$issueDate,'summary'=>jsub($summary,1200),'pdf_url'=>$pdf,'status'=>$status,'access'=>$access,'updated_at'=>date(DATE_ATOM)];
 $found=false; foreach($data['issues'] as $i=>$old)if(($old['id']??'')===$id){$data['issues'][$i]=array_merge($old,$row);$found=true;break;} if(!$found)$data['issues'][]=$row;
 usort($data['issues'],fn($a,$b)=>strcmp((string)($b['issue_date']??''),(string)($a['issue_date']??''))); jwrite($data); jreply(['success'=>true,'issue'=>$row,'issues'=>$data['issues']]);
}
if($action==='upload'&&$method==='POST'){
 if(!isset($_FILES['pdf'])||($_FILES['pdf']['error']??UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_OK)jreply(['success'=>false,'message'=>'Sélectionnez un fichier PDF valide.'],400);
 $f=$_FILES['pdf']; if(($f['size']??0)>20*1024*1024)jreply(['success'=>false,'message'=>'Le PDF dépasse 20 Mo.'],413);
 $mime=(new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']); if($mime!=='application/pdf'||file_get_contents($f['tmp_name'],false,null,0,5)!=='%PDF-')jreply(['success'=>false,'message'=>'Le fichier envoyé n’est pas un PDF valide.'],415);
 if(!is_dir(ISSUES_DIR)&&!mkdir(ISSUES_DIR,0755,true)&&!is_dir(ISSUES_DIR))jreply(['success'=>false,'message'=>'Dossier des éditions indisponible.'],500);
 $base=preg_replace('/[^a-zA-Z0-9_-]/','-',pathinfo((string)$f['name'],PATHINFO_FILENAME)); $name=trim($base,'-').'-'.date('Ymd-His').'.pdf'; if(!move_uploaded_file($f['tmp_name'],ISSUES_DIR.'/'.$name))jreply(['success'=>false,'message'=>'Impossible d’enregistrer le PDF.'],500);
 jreply(['success'=>true,'pdf_url'=>'/journal/issues/'.$name,'filename'=>$name]);
}
jreply(['success'=>false,'message'=>'Action inconnue.'],404);
