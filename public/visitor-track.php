<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function out(array $data, int $status=200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') out(['success'=>false],405);
$origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
$host = (string)($_SERVER['HTTP_HOST'] ?? '');
if ($origin !== '' && !in_array(parse_url($origin, PHP_URL_HOST), [$host, 'www.'.$host], true)) out(['success'=>false],403);
$input=json_decode(file_get_contents('php://input') ?: '{}', true);
if (!is_array($input)) out(['success'=>false],400);
$visitor=preg_replace('/[^a-zA-Z0-9._-]/','',(string)($input['visitor_id']??''));
$session=preg_replace('/[^a-zA-Z0-9._-]/','',(string)($input['session_id']??''));
$path=substr((string)($input['path']??'/'),0,500);
$event=(string)($input['event']??'pageview'); if(!in_array($event,['pageview','lead_submit','booking_submit','purchase_intent'],true))$event='pageview';
if ($visitor==='' || $session==='' || $path==='' || $path[0]!=='/') out(['success'=>false],422);
$dir=__DIR__.'/vitrine-data/analytics';
if (!is_dir($dir) && !mkdir($dir,0750,true) && !is_dir($dir)) out(['success'=>false],500);
$file=$dir.'/pageviews.json';
$record=[
 'visitor_id'=>hash('sha256',$visitor),
 'session_id'=>hash('sha256',$session),
 'path'=>$path,
 'event'=>$event,
 'title'=>substr(strip_tags((string)($input['title']??'')),0,180),
 'referrer'=>substr((string)($input['referrer']??'direct'),0,180),
 'source'=>substr((string)($input['source']??''),0,100),
 'medium'=>substr((string)($input['medium']??''),0,100),
 'campaign'=>substr((string)($input['campaign']??''),0,120),
 'created_at'=>date(DATE_ATOM),
];
$fp=fopen($file,'c+'); if(!$fp) out(['success'=>false],500);
if(!flock($fp,LOCK_EX)){fclose($fp);out(['success'=>false],500);}
$raw=stream_get_contents($fp); $rows=json_decode($raw ?: '[]',true); if(!is_array($rows))$rows=[];
$rows[]=$record; if(count($rows)>50000)$rows=array_slice($rows,-40000);
rewind($fp); ftruncate($fp,0); fwrite($fp,json_encode($rows,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)); fflush($fp); flock($fp,LOCK_UN); fclose($fp);
out(['success'=>true]);
