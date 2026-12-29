<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
$file=__DIR__.'/vitrine-data/services/plans.json'; $data=is_file($file)?json_decode((string)file_get_contents($file),true):[]; if(!is_array($data))$data=[];
$plans=array_values(array_filter($data,fn($p)=>is_array($p)&&!empty($p['active'])&&isset($p['id'],$p['name'],$p['amount_cents'])));
echo json_encode(['success'=>true,'plans'=>$plans],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
