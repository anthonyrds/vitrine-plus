<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
function respond(array $d,int $s=200): never { http_response_code($s); echo json_encode($d,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
$configFile=__DIR__.'/vitrine-mail-config.php'; $c=is_file($configFile)?require $configFile:[]; if(!is_array($c))$c=[];
$u=(string)($c['grand_plus_admin_user']??''); $p=(string)($c['grand_plus_admin_password']??'');
if($u===''||$p===''||!hash_equals($u,(string)($_SERVER['PHP_AUTH_USER']??''))||!hash_equals($p,(string)($_SERVER['PHP_AUTH_PW']??''))){header('WWW-Authenticate: Basic realm="Vitrine+ Analytics"');respond(['success'=>false,'message'=>'Authentification requise.'],401);}
$file=__DIR__.'/vitrine-data/analytics/pageviews.json'; $rows=is_file($file)?json_decode((string)file_get_contents($file),true):[]; if(!is_array($rows))$rows=[];
$since=strtotime('-30 days'); $recent=array_values(array_filter($rows,fn($r)=>is_array($r)&&strtotime((string)($r['created_at']??'')) >= $since));
$pages=[];$sources=[];$days=[];$visitors=[];$sessions=[];$conversions=0;$pageviews=0;
foreach($recent as $r){$event=(string)($r['event']??'pageview');if($event==='lead_submit'||$event==='booking_submit'||$event==='purchase_intent')$conversions++;if($event!=='pageview')continue;$pageviews++;$path=(string)($r['path']??'/');$pages[$path]??=['path'=>$path,'title'=>(string)($r['title']??$path),'views'=>0,'visitors'=>[]];$pages[$path]['views']++;$pages[$path]['visitors'][(string)($r['visitor_id']??'')]=true;$v=(string)($r['visitor_id']??'');if($v!=='')$visitors[$v]=true;$ss=(string)($r['session_id']??'');if($ss!=='')$sessions[$ss]=true;$source=(string)($r['source']??'');if($source==='')$source=(string)($r['referrer']??'direct');$sources[$source]=($sources[$source]??0)+1;$day=substr((string)($r['created_at']??''),0,10);$days[$day]=($days[$day]??0)+1;}
foreach($pages as &$page){$page['unique_visitors']=count($page['visitors']);unset($page['visitors']);}unset($page);
usort($pages,fn($a,$b)=>$b['views']<=>$a['views']);ksort($days);arsort($sources);
respond(['success'=>true,'period_days'=>30,'totals'=>['pageviews'=>$pageviews,'conversions'=>$conversions,'unique_visitors'=>count($visitors),'sessions'=>count($sessions)],'pages'=>array_slice($pages,0,100),'sources'=>$sources,'daily'=>$days,'generated_at'=>date(DATE_ATOM)]);
