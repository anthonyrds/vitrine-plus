<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
const SHOP_DIR = __DIR__ . '/vitrine-data/shop';
const SHOP_FILE = SHOP_DIR . '/shop.json';
const SHOP_CONFIG = __DIR__ . '/vitrine-mail-config.php';

function reply(array $data, int $status=200): never {
  http_response_code($status);
  echo json_encode($data, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
  exit;
}
function config_data(): array {
  if (!is_file(SHOP_CONFIG)) return [];
  $v=require SHOP_CONFIG; return is_array($v)?$v:[];
}
function admin_required(): void {
  $c=config_data(); $u=(string)($c['grand_plus_admin_user']??''); $p=(string)($c['grand_plus_admin_password']??'');
  $givenU=(string)($_SERVER['PHP_AUTH_USER']??''); $givenP=(string)($_SERVER['PHP_AUTH_PW']??'');
  if ($u==='' || $p==='' || !hash_equals($u,$givenU) || !hash_equals($p,$givenP)) {
    header('WWW-Authenticate: Basic realm="Vitrine+ Boutique"');
    reply(['success'=>false,'message'=>'Authentification administrateur requise.'],401);
  }
}
function clean_text(mixed $v, int $max=2000): string {
  if (!is_string($v) && !is_numeric($v)) return '';
  $s=trim((string)$v);
  $s=preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u','',$s)??'';
  return function_exists('mb_substr') ? mb_substr($s,0,$max,'UTF-8') : substr($s,0,$max);
}
function load_shop(): array {
  if (!is_file(SHOP_FILE)) {
    $initial=[
      'products'=>[], 'orders'=>[], 'giftcards'=>[],
      'settings'=>[
        'store_name'=>'Boutique Vitrine+','contact_email'=>'contact@vitrineplus.fr',
        'bank_name'=>'','bank_iban'=>'','bank_bic'=>'','bank_holder'=>'',
        'shipping_home_fee'=>null,'shipping_relay_fee'=>null,
        'shipping_note'=>'Frais et délai confirmés avant acceptation définitive de la commande.',
        'cgv_version'=>'draft-2026-11'
      ]
    ];
    save_shop($initial); return $initial;
  }
  $raw=@file_get_contents(SHOP_FILE); $v=$raw?json_decode($raw,true):null;
  return is_array($v)?array_merge(['products'=>[],'orders'=>[],'giftcards'=>[],'settings'=>[]],$v):['products'=>[],'orders'=>[],'giftcards'=>[],'settings'=>[]];
}
function save_shop(array $data): void {
  if (!is_dir(SHOP_DIR) && !@mkdir(SHOP_DIR,0755,true)) reply(['success'=>false,'message'=>'Impossible de créer le stockage boutique.'],500);
  $json=json_encode($data,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
  if ($json===false || @file_put_contents(SHOP_FILE,$json,LOCK_EX)===false) reply(['success'=>false,'message'=>'Impossible d’enregistrer les données boutique.'],500);
}
function make_ref(string $prefix): string { return $prefix.'-'.strtoupper(bin2hex(random_bytes(4))); }
function valid_email(string $email): bool { return (bool)filter_var($email,FILTER_VALIDATE_EMAIL); }

$method=$_SERVER['REQUEST_METHOD']??'GET';
$action=clean_text($_GET['action']??'',50);
$shop=load_shop();

if ($method==='GET' && $action==='public') {
  $products=array_values(array_filter($shop['products'],fn($p)=>is_array($p)&&($p['status']??'')==='published'));
  $settings=$shop['settings']??[];
  reply(['success'=>true,'products'=>$products,'settings'=>[
    'store_name'=>$settings['store_name']??'Boutique Vitrine+',
    'contact_email'=>$settings['contact_email']??'contact@vitrineplus.fr',
    'shipping_note'=>$settings['shipping_note']??''
  ]]);
}
if ($method==='GET' && $action==='order_lookup') {
  $ref=strtoupper(clean_text($_GET['reference']??'',40)); $email=strtolower(clean_text($_GET['email']??'',254));
  if ($ref==='' || !valid_email($email)) reply(['success'=>false,'message'=>'Référence et e-mail valides obligatoires.'],422);
  foreach ($shop['orders'] as $o) {
    if (strtoupper((string)($o['reference']??''))===$ref && strtolower((string)($o['customer']['email']??''))===$email) {
      reply(['success'=>true,'order'=>['reference'=>$o['reference'],'created_at'=>$o['created_at'],'status'=>$o['status'],'payment_status'=>$o['payment_status'],'items'=>$o['items'],'total'=>$o['total'],'tracking'=>$o['tracking']??'']]);
    }
  }
  reply(['success'=>false,'message'=>'Aucune commande ne correspond à ces informations.'],404);
}
if ($method==='GET' && $action==='admin') {
  admin_required();
  reply(['success'=>true,'products'=>$shop['products'],'orders'=>$shop['orders'],'giftcards'=>$shop['giftcards'],'settings'=>$shop['settings']]);
}
if ($method!=='POST') reply(['success'=>false,'message'=>'Méthode non autorisée.'],405);
$input=json_decode(file_get_contents('php://input')?:'{}',true);
if (!is_array($input)) reply(['success'=>false,'message'=>'Requête invalide.'],400);
$action=clean_text($input['action']??'',60);

if ($action==='order_create') {
  $customer=is_array($input['customer']??null)?$input['customer']:[];
  $delivery=is_array($input['delivery']??null)?$input['delivery']:[];
  if (clean_text($input['website']??'',200)!=='') reply(['success'=>false,'message'=>'Demande invalide.'],400);
  $name=clean_text($customer['name']??'',160); $email=strtolower(clean_text($customer['email']??'',254)); $phone=clean_text($customer['phone']??'',60);
  if ($name==='' || !valid_email($email) || $phone==='') reply(['success'=>false,'message'=>'Merci de renseigner vos coordonnées complètes.'],422);
  $methodDelivery=($delivery['method']??'')==='relay'?'relay':'home';
  $address=clean_text($delivery['address']??'',250); $postal=clean_text($delivery['postal_code']??'',20); $city=clean_text($delivery['city']??'',120);
  if ($address==='' || $postal==='' || $city==='') reply(['success'=>false,'message'=>'Adresse de livraison incomplète.'],422);
  if ($methodDelivery==='relay' && clean_text($delivery['relay']??'',250)==='') reply(['success'=>false,'message'=>'Merci d’indiquer le point relais souhaité.'],422);
  $requested=is_array($input['items']??null)?$input['items']:[]; $lines=[]; $subtotal=0;
  foreach ($requested as $line) {
    if (!is_array($line)) continue;
    $pid=clean_text($line['product_id']??'',80); $qty=max(1,min(20,(int)($line['quantity']??1)));
    foreach ($shop['products'] as $product) {
      if (($product['id']??'')===$pid && ($product['status']??'')==='published') {
        $price=(float)($product['price']??0); if ($price<=0) continue;
        $lines[]=['product_id'=>$pid,'name'=>clean_text($product['name']??'',180),'sku'=>clean_text($product['sku']??'',80),'unit_price'=>$price,'quantity'=>$qty];
        $subtotal += $price*$qty; break;
      }
    }
  }
  if (!$lines) reply(['success'=>false,'message'=>'Votre panier ne contient plus de produit disponible.'],409);
  $ref=make_ref('VP'); $order=[
    'id'=>bin2hex(random_bytes(12)),'reference'=>$ref,'created_at'=>date(DATE_ATOM),
    'status'=>'new','payment_status'=>'unpaid',
    'customer'=>['name'=>$name,'email'=>$email,'phone'=>$phone,'company'=>clean_text($customer['company']??'',160)],
    'delivery'=>['method'=>$methodDelivery,'address'=>$address,'postal_code'=>$postal,'city'=>$city,'country'=>clean_text($delivery['country']??'France',80),'relay'=>clean_text($delivery['relay']??'',250)],
    'items'=>$lines,'subtotal'=>round($subtotal,2),'shipping'=>null,'total'=>null,
    'note'=>clean_text($input['note']??'',1500)
  ];
  $shop['orders'][]=$order; save_shop($shop);
  $cfg=config_data(); $to=(string)($cfg['to_email']??'');
  if (valid_email($to)) {
    $subject='Nouvelle demande de commande boutique '.$ref;
    $body='<p>Nouvelle demande de commande Vitrine+ : <strong>'.$ref.'</strong></p><p>Client : '.htmlspecialchars($name,ENT_QUOTES,'UTF-8').' · '.htmlspecialchars($email,ENT_QUOTES,'UTF-8').'</p><p>Sous-total : '.number_format($subtotal,2,',',' ').' €</p><p>Connectez-vous à l’administration pour vérifier la disponibilité et confirmer le montant.</p>';
    $headers="MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: Vitrine+ <".($cfg['from_email']??'contact@vitrineplus.fr').">\r\n";
    @mail($to,$subject,$body,$headers);
  }
  reply(['success'=>true,'reference'=>$ref],201);
}
if ($action==='giftcard_order') {
  $name=clean_text($input['name']??'',160); $email=strtolower(clean_text($input['email']??'',254)); $amount=(float)($input['amount']??0);
  if ($name==='' || !valid_email($email) || $amount<25 || $amount>2000) reply(['success'=>false,'message'=>'Nom, e-mail valide et montant entre 25 € et 2 000 € obligatoires.'],422);
  $ref=make_ref('GC');
  $shop['giftcards'][]=['id'=>bin2hex(random_bytes(12)),'reference'=>$ref,'created_at'=>date(DATE_ATOM),'name'=>$name,'email'=>$email,'amount'=>round($amount,2),'status'=>'awaiting_payment','code'=>'','expires_at'=>'','email_sent'=>false];
  save_shop($shop); reply(['success'=>true,'reference'=>$ref],201);
}

admin_required();
if ($action==='product_save') {
  $p=is_array($input['product']??null)?$input['product']:[];
  $name=clean_text($p['name']??'',180); $slug=strtolower(preg_replace('/[^a-z0-9]+/','-',iconv('UTF-8','ASCII//TRANSLIT',$name)?:$name)??'');
  $slug=trim(clean_text($p['slug']??$slug,180),'-');
  $price=(float)($p['price']??0);
  if ($name==='' || $slug==='' || $price<=0) reply(['success'=>false,'message'=>'Nom, URL et prix supérieur à 0 obligatoires.'],422);
  $id=clean_text($p['id']??'',80); $found=false;
  foreach ($shop['products'] as $i=>$old) if (($old['id']??'')===$id && $id!=='') {
    $shop['products'][$i]=array_merge($old,[
      'name'=>$name,'slug'=>$slug,'sku'=>clean_text($p['sku']??'',80),'category'=>clean_text($p['category']??'photo-video',40),
      'short_description'=>clean_text($p['short_description']??'',300),'description'=>clean_text($p['description']??'',4000),
      'price'=>round($price,2),'image_url'=>clean_text($p['image_url']??'',1000),'status'=>in_array($p['status']??'draft',['draft','published','unavailable','archived'],true)?$p['status']:'draft',
      'stock_status'=>in_array($p['stock_status']??'on_order',['on_order','available','unavailable'],true)?$p['stock_status']:'on_order',
      'supplier'=>clean_text($p['supplier']??'',160),'purchase_cost'=>max(0,(float)($p['purchase_cost']??0)),
      'updated_at'=>date(DATE_ATOM)
    ]); $found=true; break;
  }
  if (!$found) $shop['products'][]=['id'=>bin2hex(random_bytes(12)),'name'=>$name,'slug'=>$slug,'sku'=>clean_text($p['sku']??'',80),'category'=>clean_text($p['category']??'photo-video',40),'short_description'=>clean_text($p['short_description']??'',300),'description'=>clean_text($p['description']??'',4000),'price'=>round($price,2),'image_url'=>clean_text($p['image_url']??'',1000),'status'=>in_array($p['status']??'draft',['draft','published','unavailable','archived'],true)?$p['status']:'draft','stock_status'=>in_array($p['stock_status']??'on_order',['on_order','available','unavailable'],true)?$p['stock_status']:'on_order','supplier'=>clean_text($p['supplier']??'',160),'purchase_cost'=>max(0,(float)($p['purchase_cost']??0)),'shipping_cost'=>0,'created_at'=>date(DATE_ATOM),'updated_at'=>date(DATE_ATOM)];
  save_shop($shop); reply(['success'=>true]);
}
if ($action==='product_archive') {
  $id=clean_text($input['id']??'',80); foreach($shop['products'] as &$p)if(($p['id']??'')===$id)$p['status']='archived'; unset($p); save_shop($shop); reply(['success'=>true]);
}
if ($action==='order_update') {
  $id=clean_text($input['id']??'',80); $allowed=['new','availability_check','awaiting_payment','processing','packed','shipped','return_requested','return_received','completed','cancelled'];
  foreach($shop['orders'] as &$o) if(($o['id']??'')===$id) {
    if(isset($input['status'])&&in_array($input['status'],$allowed,true))$o['status']=$input['status'];
    if(isset($input['payment_status'])&&in_array($input['payment_status'],['unpaid','paid','refunded'],true))$o['payment_status']=$input['payment_status'];
    if(isset($input['tracking']))$o['tracking']=clean_text($input['tracking'],500);
    if(isset($input['total'])&&is_numeric($input['total'])){$o['total']=round(max(0,(float)$input['total']),2);$o['shipping']=round(max(0,$o['total']-(float)$o['subtotal']),2);}
    $o['updated_at']=date(DATE_ATOM);
    if (isset($input['total']) && is_numeric($input['total']) && !empty($o['customer']['email'])) {
      $cfg=config_data(); $st=$shop['settings']??[];
      $bank=(string)($st['bank_iban']??'');
      if ($bank!=='') {
        $to=(string)$o['customer']['email'];
        $body='<p>Bonjour '.htmlspecialchars((string)$o['customer']['name'],ENT_QUOTES,'UTF-8').',</p><p>Votre commande '.$o['reference'].' a été chiffrée. Montant total : <strong>'.number_format((float)$o['total'],2,',',' ').' €</strong>.</p><p>Merci d’effectuer un virement bancaire avec la référence '.$o['reference'].' :</p><p>Titulaire : '.htmlspecialchars((string)($st['bank_holder']??''),ENT_QUOTES,'UTF-8').'<br>Banque : '.htmlspecialchars((string)($st['bank_name']??''),ENT_QUOTES,'UTF-8').'<br>IBAN : '.htmlspecialchars($bank,ENT_QUOTES,'UTF-8').'<br>BIC : '.htmlspecialchars((string)($st['bank_bic']??''),ENT_QUOTES,'UTF-8').'</p><p>La préparation débute après réception du règlement.</p>';
        $headers="MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: Vitrine+ <".($cfg['from_email']??'contact@vitrineplus.fr').">\r\n";
        $o['payment_email_sent']=@mail($to,'Modalités de règlement - '.$o['reference'],$body,$headers);
      }
    }
    break;
  } unset($o); save_shop($shop); reply(['success'=>true]);
}
if ($action==='settings_save') {
  $s=is_array($input['settings']??null)?$input['settings']:[];
  $shop['settings']=[
    'store_name'=>clean_text($s['store_name']??'Boutique Vitrine+',120),'contact_email'=>clean_text($s['contact_email']??'contact@vitrineplus.fr',254),
    'bank_name'=>clean_text($s['bank_name']??'',160),'bank_iban'=>clean_text($s['bank_iban']??'',80),'bank_bic'=>clean_text($s['bank_bic']??'',40),'bank_holder'=>clean_text($s['bank_holder']??'',160),
    'shipping_home_fee'=>isset($s['shipping_home_fee'])&&is_numeric($s['shipping_home_fee'])?(float)$s['shipping_home_fee']:null,
    'shipping_relay_fee'=>isset($s['shipping_relay_fee'])&&is_numeric($s['shipping_relay_fee'])?(float)$s['shipping_relay_fee']:null,
    'shipping_note'=>clean_text($s['shipping_note']??'',1000),'cgv_version'=>'draft-2026-11'
  ]; save_shop($shop); reply(['success'=>true]);
}
if ($action==='giftcard_issue') {
  $id=clean_text($input['id']??'',80);
  foreach($shop['giftcards'] as &$g) if(($g['id']??'')===$id) {
    if(($g['status']??'')==='issued') break;
    $code='VPLUS-'.strtoupper(bin2hex(random_bytes(4)));
    $expires=(new DateTimeImmutable('now'))->modify('+6 months')->format('Y-m-d');
    $g['status']='issued';$g['code']=$code;$g['expires_at']=$expires;
    $subject='Votre bon cadeau Vitrine+';
    $body='<p>Bonjour '.htmlspecialchars((string)$g['name'],ENT_QUOTES,'UTF-8').',</p><p>Votre bon cadeau Vitrine+ de <strong>'.number_format((float)$g['amount'],2,',',' ').' €</strong> est disponible.</p><p>Code : <strong>'.$code.'</strong><br>Valable jusqu’au '.$expires.'.</p><p>Merci pour votre confiance,<br>Vitrine+</p>';
    $headers="MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: Vitrine+ <".(config_data()['from_email']??'contact@vitrineplus.fr').">\r\n";
    $g['email_sent']=@mail((string)$g['email'],$subject,$body,$headers);
    $g['issued_at']=date(DATE_ATOM);break;
  } unset($g); save_shop($shop); reply(['success'=>true]);
}
reply(['success'=>false,'message'=>'Action inconnue.'],400);
