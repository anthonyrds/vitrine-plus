<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
const SHOP_DIR = __DIR__ . '/vitrine-data/shop';
const SHOP_FILE = SHOP_DIR . '/shop.json';
const SHOP_CONFIG = __DIR__ . '/vitrine-mail-config.php';
require_once __DIR__ . '/giftcard-mailer.php';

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
            'shipping_home_fee'=>null,'shipping_relay_fee'=>null,
        'shipping_note'=>'Frais et délai confirmés avant acceptation définitive de la commande.',
        'cgv_version'=>'stripe-2026-12'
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
function smtp_read($socket): string {
  $response='';
  while (!feof($socket)) {
    $line=fgets($socket,515);
    if ($line===false) break;
    $response.=$line;
    if (strlen($line)>=4 && $line[3]===' ') break;
  }
  return $response;
}
function smtp_command($socket,string $command,int $expected): array {
  if (fwrite($socket,$command."\r\n")===false) return [false,'Écriture SMTP impossible.'];
  $response=smtp_read($socket);
  $code=(int)substr(trim($response),0,3);
  return [$code===$expected,trim($response)];
}
function smtp_send_html(string $to,string $subject,string $html,array $config): array {
  $host=trim((string)($config['smtp_host']??''));
  $port=(int)($config['smtp_port']??465);
  $username=trim((string)($config['smtp_username']??''));
  $password=(string)($config['smtp_password']??'');
  $from=trim((string)($config['from_email']??$username));
  $fromName=(string)($config['from_name']??'Vitrine+');
  if ($host==='' || $username==='' || $password==='' || !valid_email($from) || !valid_email($to)) return [false,'Configuration SMTP incomplète ou adresse e-mail invalide.'];
  $errno=0; $errstr='';
  $target=$port===465?'ssl://'.$host:$host;
  $socket=@stream_socket_client($target.':'.$port,$errno,$errstr,15,STREAM_CLIENT_CONNECT);
  if (!$socket) return [false,'Connexion SMTP impossible ('.$errno.'). Vérifie l’hôte, le port et les accès SMTP IONOS.'];
  stream_set_timeout($socket,15);
  $greeting=smtp_read($socket);
  if ((int)substr(trim($greeting),0,3)!==220) { fclose($socket); return [false,'Le serveur SMTP a refusé la connexion.']; }
  [$ok,$detail]=smtp_command($socket,'EHLO vitrineplus.fr',250);
  if (!$ok) { fclose($socket); return [false,'Réponse EHLO invalide : '.$detail]; }
  if ($port===587) {
    [$ok,$detail]=smtp_command($socket,'STARTTLS',220);
    if (!$ok || !@stream_socket_enable_crypto($socket,true,STREAM_CRYPTO_METHOD_TLS_CLIENT)) { fclose($socket); return [false,'Impossible d’établir le chiffrement TLS SMTP.']; }
    [$ok,$detail]=smtp_command($socket,'EHLO vitrineplus.fr',250);
    if (!$ok) { fclose($socket); return [false,'Nouvelle négociation EHLO impossible.']; }
  }
  [$ok,$detail]=smtp_command($socket,'AUTH LOGIN',334);
  if ($ok) [$ok,$detail]=smtp_command($socket,base64_encode($username),334);
  if ($ok) [$ok,$detail]=smtp_command($socket,base64_encode($password),235);
  if (!$ok) { fclose($socket); return [false,'Authentification SMTP refusée. Vérifie l’identifiant et le mot de passe de la boîte IONOS.']; }
  [$ok,$detail]=smtp_command($socket,'MAIL FROM:<'.$from.'>',250);
  if ($ok) [$ok,$detail]=smtp_command($socket,'RCPT TO:<'.$to.'>',250);
  if ($ok) [$ok,$detail]=smtp_command($socket,'DATA',354);
  if (!$ok) { fclose($socket); return [false,'Le serveur SMTP a refusé le destinataire ou le message : '.$detail]; }
  $encodedSubject='=?UTF-8?B?'.base64_encode($subject).'?=';
  $encodedName='=?UTF-8?B?'.base64_encode($fromName).'?=';
  $headers=[
    'Date: '.date(DATE_RFC2822),
    'From: '.$encodedName.' <'.$from.'>',
    'To: <'.$to.'>',
    'Subject: '.$encodedSubject,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
  ];
  $message=implode("\r\n",$headers)."\r\n\r\n".str_replace(["\r\n","\r","\n"],"\r\n",$html);
  $message=preg_replace('/\r\n\./',"\r\n..",$message)??$message;
  if (fwrite($socket,$message."\r\n.\r\n")===false) { fclose($socket); return [false,'Échec de transmission du message au serveur SMTP.']; }
  $response=smtp_read($socket);
  $accepted=(int)substr(trim($response),0,3)===250;
  smtp_command($socket,'QUIT',221);
  fclose($socket);
  return $accepted?[true,'Le serveur SMTP a accepté le message.']:[false,'Le serveur SMTP a refusé le message : '.trim($response)];
}

function email_shell(string $content): string {
  return '<!doctype html><html lang="fr"><meta charset="UTF-8"><body style="margin:0;background:#f7f6f2;font-family:Arial,sans-serif;color:#171717;line-height:1.6"><div style="max-width:640px;margin:24px auto;background:#fff;padding:32px;border-radius:18px"><div style="font-size:24px;font-weight:800">Vitrine<span style="color:#c8a45d">+</span></div><hr style="border:0;border-top:1px solid #eee;margin:22px 0">'.$content.'<hr style="border:0;border-top:1px solid #eee;margin:22px 0"><small style="color:#777">Votre entreprise. En mieux. · <a href="https://vitrineplus.fr">vitrineplus.fr</a></small></div></body></html>';
}
function status_label(string $status): string {
  return ['new'=>'Nouvelle commande','availability_check'=>'Vérification de disponibilité','awaiting_payment'=>'En attente de paiement','processing'=>'Approvisionnement en cours','packed'=>'Commande préparée','shipped'=>'Commande expédiée','return_requested'=>'Retour demandé','return_received'=>'Retour reçu','completed'=>'Commande terminée','cancelled'=>'Commande annulée'][$status]??$status;
}
function order_tracking_url(array $order): string {
  $url=(string)($order['tracking_url']??'');
  if ($url!=='' && filter_var($url,FILTER_VALIDATE_URL)) return $url;
  return 'https://vitrineplus.fr/suivi-commande?reference='.rawurlencode((string)($order['reference']??'')).'&email='.rawurlencode((string)($order['customer']['email']??''));
}
function send_order_customer_email(array $order, string $kind, array $cfg, array $settings): array {
  $name=htmlspecialchars((string)($order['customer']['name']??''),ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
  $ref=htmlspecialchars((string)($order['reference']??''),ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
  $total=($order['total']??null)===null?'À confirmer':number_format((float)$order['total'],2,',',' ').' €';
  $content='<p>Bonjour '.$name.',</p>';
  if ($kind==='confirmation') {
    $rows=''; foreach(($order['items']??[]) as $item) $rows.='<li>'.htmlspecialchars((string)$item['name'],ENT_QUOTES,'UTF-8').' × '.(int)$item['quantity'].'</li>';
    $delivery=$order['delivery']??[]; $address=htmlspecialchars((string)($delivery['address']??''),ENT_QUOTES,'UTF-8'); $address2=htmlspecialchars((string)($delivery['address2']??''),ENT_QUOTES,'UTF-8'); $postal=htmlspecialchars((string)($delivery['postal_code']??''),ENT_QUOTES,'UTF-8'); $city=htmlspecialchars((string)($delivery['city']??''),ENT_QUOTES,'UTF-8'); $country=htmlspecialchars((string)($delivery['country']??''),ENT_QUOTES,'UTF-8');
    $amount=number_format((float)($order['total']??$order['subtotal']??0),2,',',' ').' €';
    $bankBlock='<p><strong>Prochaine étape :</strong> votre commande est enregistrée. Le règlement s’effectue via notre page de paiement sécurisée Stripe. Si vous n’avez pas été redirigé vers le paiement, retournez sur la boutique ou contactez-nous à '.htmlspecialchars((string)($settings['contact_email']??'contact@vitrineplus.fr'),ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8').'.</p>';
    $giftLine=(float)($order['giftcard_discount']??0)>0?'<br><strong>Bon cadeau ('.htmlspecialchars((string)($order['giftcard_code']??''),ENT_QUOTES,'UTF-8').') :</strong> − '.number_format((float)$order['giftcard_discount'],2,',',' ').' €':'';
    $content.='<h2>Confirmation de votre commande</h2><p>Votre commande <strong>'.$ref.'</strong> a bien été enregistrée.</p><p><strong>Récapitulatif :</strong></p><ul>'.$rows.'</ul><p><strong>Sous-total produits :</strong> '.number_format((float)$order['subtotal'],2,',',' ').' €'.$giftLine.'<br><strong>Frais de port :</strong> GRATUITS<br><strong>Total :</strong> <strong>'.$amount.'</strong></p><p><strong>Adresse de livraison :</strong><br>'.$address.($address2!==''?'<br>'.$address2:'').'<br>'.$postal.' '.$city.'<br>'.$country.'</p>'.$bankBlock;
    $subject='Confirmation de commande '.$ref.' – Vitrine+';
  } else {
    $status=(string)($order['status']??'new');
    $paymentStatus=(string)($order['payment_status']??'unpaid');
    $paymentLabel=['unpaid'=>'En attente de règlement','paid'=>'Paiement reçu','refunded'=>'Remboursé'][$paymentStatus]??$paymentStatus;
    $content.='<h2>'.htmlspecialchars(status_label($status),ENT_QUOTES,'UTF-8').'</h2><p>Le statut de votre commande <strong>'.$ref.'</strong> vient d’être mis à jour.</p><p>Statut de commande : <strong>'.htmlspecialchars(status_label($status),ENT_QUOTES,'UTF-8').'</strong><br>Statut du paiement : <strong>'.htmlspecialchars($paymentLabel,ENT_QUOTES,'UTF-8').'</strong></p>';
    if ($status==='awaiting_payment' && ($order['total']??null)!==null) {
      $content.='<p>Montant total : <strong>'.$total.'</strong></p><p>Le paiement sécurisé est effectué via Stripe. Votre commande sera préparée après confirmation du paiement par notre serveur.</p>';
    }
    if ($status==='shipped') {
      $tracking=htmlspecialchars((string)($order['tracking']??''),ENT_QUOTES,'UTF-8');
      $url=htmlspecialchars(order_tracking_url($order),ENT_QUOTES,'UTF-8');
      $content.='<p>Votre colis a été expédié'.($tracking!==''?' sous le numéro de suivi <strong>'.$tracking.'</strong>':'').'.</p><p><a href="'.$url.'" style="display:inline-block;background:#080808;color:#fff;padding:12px 20px;border-radius:24px;text-decoration:none;font-weight:bold">Suivre mon colis</a></p>';
    }
    $content.='<p>Pour toute question, répondez à cet e-mail.</p>';
    $subject='Mise à jour de votre commande '.$ref.' – Vitrine+';
  }
  return smtp_send_html((string)$order['customer']['email'],$subject,email_shell($content),$cfg);
}

function slugify_product(string $value): string {
  $value=trim($value);
  if (function_exists('iconv')) { $converted=@iconv('UTF-8','ASCII//TRANSLIT//IGNORE',$value); if ($converted!==false) $value=$converted; }
  $value=strtolower($value);
  return trim(preg_replace('/[^a-z0-9]+/','-',$value)??'','-');
}

$method=$_SERVER['REQUEST_METHOD']??'GET';
$action=clean_text($_GET['action']??'',50);
$shop=load_shop();

if ($method==='GET' && $action==='product_detail') {
  $slug=slugify_product(clean_text($_GET['slug']??'',180));
  if ($slug==='') reply(['success'=>false,'message'=>'Référence produit manquante.'],400);
  foreach ($shop['products'] as $product) {
    if (is_array($product) && ($product['status']??'')==='published' && slugify_product((string)($product['slug']??''))===$slug) {
      reply(['success'=>true,'product'=>$product]);
    }
  }
  reply(['success'=>false,'message'=>'Ce produit n’existe pas ou n’est plus publié.'],404);
}
if ($method==='GET' && $action==='public') {
  $products=array_values(array_filter($shop['products'],fn($p)=>is_array($p)&&($p['status']??'')==='published'));
  $settings=$shop['settings']??[];
  reply(['success'=>true,'products'=>$products,'settings'=>[
    'store_name'=>$settings['store_name']??'Boutique Vitrine+',
    'contact_email'=>$settings['contact_email']??'contact@vitrineplus.fr',
    'shipping_note'=>'Frais de port gratuits, quel que soit le mode de livraison.'
  ]]);
}
if ($method==='GET' && $action==='order_lookup') {
  $ref=strtoupper(clean_text($_GET['reference']??'',40)); $email=strtolower(clean_text($_GET['email']??'',254));
  if ($ref==='' || !valid_email($email)) reply(['success'=>false,'message'=>'Référence et e-mail valides obligatoires.'],422);
  foreach ($shop['orders'] as $o) {
    if (strtoupper((string)($o['reference']??''))===$ref && strtolower((string)($o['customer']['email']??''))===$email) {
      reply(['success'=>true,'order'=>['reference'=>$o['reference'],'created_at'=>$o['created_at'],'status'=>$o['status'],'payment_status'=>$o['payment_status'],'items'=>$o['items'],'total'=>$o['total'],'tracking'=>$o['tracking']??'','tracking_url'=>!empty($o['tracking'])?order_tracking_url($o):'','delivery'=>$o['delivery']??[]]]);
    }
  }
  reply(['success'=>false,'message'=>'Aucune commande ne correspond à ces informations.'],404);
}
if ($method==='GET' && $action==='admin') {
  admin_required();
  reply(['success'=>true,'products'=>$shop['products'],'orders'=>$shop['orders'],'giftcards'=>$shop['giftcards'],'settings'=>$shop['settings']]);
}
if ($method!=='POST') reply(['success'=>false,'message'=>'Méthode non autorisée.'],405);
// Téléversement sécurisé des visuels produits depuis l'administration boutique.
if (($_POST['action']??'')==='upload_product_image') {
  admin_required();
  if (!isset($_FILES['image']) || !is_array($_FILES['image'])) reply(['success'=>false,'message'=>'Aucun fichier reçu.'],400);
  $file=$_FILES['image'];
  if (($file['error']??UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_OK) reply(['success'=>false,'message'=>'Le transfert du fichier a échoué.'],400);
  if ((int)($file['size']??0)<=0 || (int)$file['size']>5*1024*1024) reply(['success'=>false,'message'=>'Le fichier doit peser moins de 5 Mo.'],422);
  if (!is_uploaded_file((string)$file['tmp_name'])) reply(['success'=>false,'message'=>'Fichier envoyé invalide.'],400);
  if (!class_exists('finfo')) reply(['success'=>false,'message'=>'La vérification du type de fichier est indisponible sur le serveur.'],500);
  $finfo=new finfo(FILEINFO_MIME_TYPE); $mime=$finfo->file((string)$file['tmp_name']);
  $extensions=['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];
  if (!isset($extensions[$mime])) reply(['success'=>false,'message'=>'Format refusé. Utilise JPG, PNG ou WebP.'],415);
  $directory=__DIR__.'/product-images';
  if (!is_dir($directory) && !@mkdir($directory,0755,true)) reply(['success'=>false,'message'=>'Impossible de créer le dossier des images.'],500);
  $filename='vp-'.bin2hex(random_bytes(16)).'.'.$extensions[$mime];
  if (!@move_uploaded_file((string)$file['tmp_name'],$directory.'/'.$filename)) reply(['success'=>false,'message'=>'Impossible d’enregistrer l’image sur le serveur.'],500);
  @chmod($directory.'/'.$filename,0644);
  reply(['success'=>true,'url'=>'/product-images/'.$filename]);
}
$input=json_decode(file_get_contents('php://input')?:'{}',true);
if (!is_array($input)) reply(['success'=>false,'message'=>'Requête invalide.'],400);
$action=clean_text($input['action']??'',60);

if ($method==='POST' && $action==='giftcard_validate') {
  $code=strtoupper(clean_text($input['code']??'',40));
  $subtotal=(float)($input['subtotal']??0);
  if($code===''||$subtotal<=0) reply(['success'=>false,'message'=>'Saisissez un code cadeau et vérifiez le montant de votre panier.'],422);
  $found=null;
  foreach($shop['giftcards'] as $g) if(is_array($g)&&strtoupper((string)($g['code']??''))===$code){$found=$g;break;}
  if(!$found||($found['status']??'')!=='issued') reply(['success'=>false,'message'=>'Ce code cadeau est inconnu, non émis ou déjà utilisé.'],404);
  $expiry=(string)($found['expires_at']??'');
  if($expiry!==''&&$expiry<date('Y-m-d')) reply(['success'=>false,'message'=>'Ce bon cadeau a expiré.'],410);
  $reservedUntil=(string)($found['reserved_until']??'');
  if(!empty($found['reserved_by'])&&$reservedUntil>date(DATE_ATOM)) reply(['success'=>false,'message'=>'Ce bon cadeau est actuellement réservé pour une autre commande.'],409);
  $remaining=isset($found['remaining_balance'])?(float)$found['remaining_balance']:(float)($found['amount']??0);
  if($remaining<=0) reply(['success'=>false,'message'=>'Le solde de ce bon cadeau est épuisé.'],409);
  reply(['success'=>true,'code'=>$code,'remaining'=>round($remaining,2),'discount'=>round(min($remaining,$subtotal),2)]);
}
if ($action==='order_create') {
  $customer=is_array($input['customer']??null)?$input['customer']:[];
  $delivery=is_array($input['delivery']??null)?$input['delivery']:[];
  if (clean_text($input['website']??'',200)!=='') reply(['success'=>false,'message'=>'Demande invalide.'],400);
  $name=clean_text($customer['name']??'',160); $email=strtolower(clean_text($customer['email']??'',254)); $phone=clean_text($customer['phone']??'',60);
  if ($name==='' || !valid_email($email) || $phone==='') reply(['success'=>false,'message'=>'Merci de renseigner vos coordonnées complètes.'],422);
  $methodDelivery=($delivery['method']??'')==='relay'?'relay':'home';
  $address=clean_text($delivery['address']??'',250); $address2=clean_text($delivery['address2']??'',250); $postal=clean_text($delivery['postal_code']??'',20); $city=clean_text($delivery['city']??'',120);
  if ($address==='' || $postal==='' || $city==='') reply(['success'=>false,'message'=>'Adresse de livraison incomplète.'],422);
  if ($methodDelivery==='relay' && clean_text($delivery['relay']??'',250)==='') reply(['success'=>false,'message'=>'Merci d’indiquer le point relais souhaité.'],422);
  $requested=is_array($input['items']??null)?$input['items']:[]; $lines=[]; $subtotal=0;
  foreach ($requested as $line) {
    if (!is_array($line)) continue;
    $pid=clean_text($line['product_id']??'',80); $qty=max(1,min(20,(int)($line['quantity']??1)));
    foreach ($shop['products'] as $product) {
      if (($product['id']??'')===$pid && ($product['status']??'')==='published') {
        if (($product['stock_status']??'on_order')==='unavailable') continue;
        $price=(float)($product['price']??0); if ($price<=0) continue;
        $lines[]=['product_id'=>$pid,'name'=>clean_text($product['name']??'',180),'sku'=>clean_text($product['sku']??'',80),'unit_price'=>$price,'quantity'=>$qty];
        $subtotal += $price*$qty; break;
      }
    }
  }
  if (!$lines) reply(['success'=>false,'message'=>'Votre panier ne contient plus de produit disponible.'],409);
  $giftCode=strtoupper(clean_text($input['giftcard_code']??'',40)); $giftDiscount=0; $giftcardId='';
  if($giftCode!==''){
    foreach($shop['giftcards'] as $index=>$g){
      if(!is_array($g)||strtoupper((string)($g['code']??''))!==$giftCode)continue;
      if(($g['status']??'')!=='issued')reply(['success'=>false,'message'=>'Ce bon cadeau n’est plus disponible.'],409);
      $expiry=(string)($g['expires_at']??'');if($expiry!==''&&$expiry<date('Y-m-d'))reply(['success'=>false,'message'=>'Ce bon cadeau a expiré.'],410);
      $reservedUntil=(string)($g['reserved_until']??'');
      if(!empty($g['reserved_by'])&&$reservedUntil>date(DATE_ATOM))reply(['success'=>false,'message'=>'Ce bon cadeau est réservé pour une autre commande.'],409);
      $remaining=isset($g['remaining_balance'])?(float)$g['remaining_balance']:(float)($g['amount']??0);
      if($remaining<=0)reply(['success'=>false,'message'=>'Le solde du bon cadeau est épuisé.'],409);
      $giftDiscount=round(min($remaining,$subtotal),2);$giftcardId=(string)($g['id']??'');
      $shop['giftcards'][$index]['reserved_by']='PENDING-'.$giftCode;
      $shop['giftcards'][$index]['reserved_until']=date(DATE_ATOM,strtotime('+30 minutes'));
      break;
    }
    if($giftcardId==='')reply(['success'=>false,'message'=>'Code cadeau invalide.'],404);
  }
  $ref=make_ref('VP'); $orderId=bin2hex(random_bytes(12));
  if($giftcardId!==''){
    foreach($shop['giftcards'] as &$g)if(($g['id']??'')===$giftcardId){$g['reserved_by']=$ref;$g['reserved_until']=date(DATE_ATOM,strtotime('+30 minutes'));break;}unset($g);
  }
  $total=round(max(0,$subtotal-$giftDiscount),2);
  $order=[
    'id'=>$orderId,'reference'=>$ref,'created_at'=>date(DATE_ATOM),'status'=>'awaiting_payment','payment_status'=>'unpaid',
    'customer'=>['name'=>$name,'email'=>$email,'phone'=>$phone,'company'=>clean_text($customer['company']??'',160),'address'=>$address,'address2'=>$address2,'postal_code'=>$postal,'city'=>$city,'country'=>clean_text($delivery['country']??'France',80)],
    'delivery'=>['method'=>$methodDelivery,'address'=>$address,'address2'=>$address2,'postal_code'=>$postal,'city'=>$city,'country'=>clean_text($delivery['country']??'France',80),'relay'=>clean_text($delivery['relay']??'',250)],
    'items'=>$lines,'subtotal'=>round($subtotal,2),'giftcard_code'=>$giftCode,'giftcard_id'=>$giftcardId,'giftcard_discount'=>$giftDiscount,'shipping'=>0,'total'=>$total,
    'note'=>clean_text($input['note']??'',1500)
  ];
  if($total<=0){
    $order['payment_status']='paid';$order['status']='processing';$order['paid_at']=date(DATE_ATOM);$order['paid_by_giftcard']=true;
    if($giftcardId!==''){
      foreach($shop['giftcards'] as &$gift){
        if(($gift['id']??'')!==$giftcardId)continue;
        $balance=isset($gift['remaining_balance'])?(float)$gift['remaining_balance']:(float)($gift['amount']??0);
        $balance=max(0,round($balance-$giftDiscount,2));$gift['remaining_balance']=$balance;
        $gift['last_used_at']=date(DATE_ATOM);$gift['last_order_reference']=$ref;
        unset($gift['reserved_by'],$gift['reserved_until']);if($balance<=0)$gift['status']='redeemed';break;
      }
      unset($gift);
    }
  }
  $shop['orders'][]=$order; save_shop($shop);
  reply(['success'=>true,'reference'=>$ref,'total'=>$total,'giftcard_discount'=>$giftDiscount,'paid_by_giftcard'=>$total<=0,'confirmation_email_sent'=>false,'email_message'=>$total<=0?'Commande réglée intégralement avec le bon cadeau.':'Commande créée. Redirection vers le paiement sécurisé.'],201);
}
if ($action==='giftcard_order') {
  $name=clean_text($input['name']??'',160); $email=strtolower(clean_text($input['email']??'',254)); $amount=(float)($input['amount']??0);
  if ($name==='' || !valid_email($email) || $amount<25 || $amount>2000) reply(['success'=>false,'message'=>'Nom, e-mail valide et montant entre 25 € et 2 000 € obligatoires.'],422);
  $ref=make_ref('GC');
  $shop['giftcards'][]=['id'=>bin2hex(random_bytes(12)),'reference'=>$ref,'created_at'=>date(DATE_ATOM),'name'=>$name,'email'=>$email,'amount'=>round($amount,2),'status'=>'awaiting_payment','code'=>'','expires_at'=>'','email_sent'=>false];
  save_shop($shop); reply(['success'=>true,'reference'=>$ref],201);
}

admin_required();
if ($action==='order_email_resend') {
  $id=clean_text($input['id']??'',80); $kind=($input['kind']??'')==='update'?'update':'confirmation'; $found=false;
  foreach ($shop['orders'] as &$o) if (($o['id']??'')===$id) {
    $found=true; $cfg=config_data();
    [$sent,$message]=send_order_customer_email($o,$kind,$cfg,$shop['settings']??[]);
    if ($kind==='update') { $o['last_customer_email_sent']=$sent; $o['last_customer_email_error']=$sent?'':$message; $o['last_customer_email_at']=$sent?date(DATE_ATOM):null; }
    else { $o['confirmation_email_sent']=$sent; $o['confirmation_email_message']=$message; $o['confirmation_email_at']=$sent?date(DATE_ATOM):null; }
    $o['customer_email_last_attempt_at']=date(DATE_ATOM);
    break;
  }
  unset($o);
  if (!$found) reply(['success'=>false,'message'=>'Commande introuvable.'],404);
  save_shop($shop);
  reply(['success'=>true,'customer_email_sent'=>$sent,'email_message'=>$sent?'E-mail client accepté par le serveur SMTP.':'Échec du renvoi : '.$message]);
}
if ($action==='product_save') {
  $p=is_array($input['product']??null)?$input['product']:[];
  $name=clean_text($p['name']??'',180); $requestedSlug=clean_text($p['slug']??'',180); $slug=slugify_product($requestedSlug!==''?$requestedSlug:$name);
  $price=(float)($p['price']??0);
  if ($name==='' || $slug==='' || $price<=0) reply(['success'=>false,'message'=>'Nom, URL et prix supérieur à 0 obligatoires.'],422);
  $id=clean_text($p['id']??'',80); $found=false;
  foreach ($shop['products'] as $existing) {
    if (($existing['id']??'')!==$id && slugify_product((string)($existing['slug']??''))===$slug) reply(['success'=>false,'message'=>'Cette adresse de fiche produit est déjà utilisée. Choisis un autre slug.'],409);
  }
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
  $found=false; $mailSent=null; $mailError=null;
  foreach($shop['orders'] as &$o) if(($o['id']??'')===$id) {
    $oldStatus=(string)($o['status']??''); $oldPayment=(string)($o['payment_status']??''); $oldTracking=(string)($o['tracking']??''); $oldTrackingUrl=(string)($o['tracking_url']??''); $oldTotal=$o['total']??null;
    if(isset($input['status'])&&in_array($input['status'],$allowed,true))$o['status']=$input['status'];
    if(isset($input['payment_status'])&&in_array($input['payment_status'],['unpaid','paid','refunded'],true))$o['payment_status']=$input['payment_status'];
    if(isset($input['tracking']))$o['tracking']=clean_text($input['tracking'],500);
    if(isset($input['tracking_url'])) { $candidate=clean_text($input['tracking_url'],1000); $o['tracking_url']=($candidate!=='' && filter_var($candidate,FILTER_VALIDATE_URL) && in_array(strtolower((string)parse_url($candidate,PHP_URL_SCHEME)),['http','https'],true))?$candidate:''; }
    $o['updated_at']=date(DATE_ATOM);
    $changed=($oldStatus!==($o['status']??'')) || ($oldPayment!==($o['payment_status']??'')) || ($oldTracking!==($o['tracking']??'')) || ($oldTrackingUrl!==($o['tracking_url']??'')) || ($oldTotal!==($o['total']??null));
    if ($changed && !empty($o['customer']['email'])) {
      $cfg=config_data(); [$mailSent,$mailError]=send_order_customer_email($o,'update',$cfg,$shop['settings']??[]);
      $o['last_customer_email_sent']=$mailSent; $o['last_customer_email_at']=$mailSent?date(DATE_ATOM):null;
      if (!$mailSent) $o['last_customer_email_error']=$mailError; else unset($o['last_customer_email_error']);
    }
    $found=true; break;
  } unset($o);
  if (!$found) reply(['success'=>false,'message'=>'Commande introuvable.'],404);
  save_shop($shop);
  reply(['success'=>true,'customer_email_sent'=>$mailSent,'email_message'=>$mailSent===null?'Aucun changement nécessitant un e-mail.':($mailSent?'E-mail accepté par le serveur SMTP.':'Modification enregistrée, mais e-mail non envoyé : '.($mailError??'erreur SMTP inconnue'))]);
}
if ($action==='settings_save') {
  $s=is_array($input['settings']??null)?$input['settings']:[];
  $shop['settings']=[
    'store_name'=>clean_text($s['store_name']??'Boutique Vitrine+',120),'contact_email'=>clean_text($s['contact_email']??'contact@vitrineplus.fr',254),
    'shipping_home_fee'=>isset($s['shipping_home_fee'])&&is_numeric($s['shipping_home_fee'])?(float)$s['shipping_home_fee']:null,
    'shipping_relay_fee'=>isset($s['shipping_relay_fee'])&&is_numeric($s['shipping_relay_fee'])?(float)$s['shipping_relay_fee']:null,
    'shipping_note'=>clean_text($s['shipping_note']??'',1000),'cgv_version'=>'stripe-2026-12'
  ]; save_shop($shop); reply(['success'=>true]);
}
if ($action==='giftcard_issue' || $action==='giftcard_resend' || $action==='giftcard_manual_issue') {
  $id=clean_text($input['id']??'',80);
  if($action==='giftcard_manual_issue'){
    $manualName=clean_text($input['name']??'',160);
    $manualEmail=strtolower(clean_text($input['email']??'',254));
    $manualAmount=(float)($input['amount']??0);
    if($manualName===''||!valid_email($manualEmail)||$manualAmount<25||$manualAmount>2000)reply(['success'=>false,'message'=>'Nom, e-mail valide et montant entre 25 € et 2 000 € obligatoires.'],422);
    $id=bin2hex(random_bytes(12));
    $shop['giftcards'][]=['id'=>$id,'reference'=>make_ref('GC'),'created_at'=>date(DATE_ATOM),'name'=>$manualName,'email'=>$manualEmail,'amount'=>round($manualAmount,2),'status'=>'awaiting_payment','code'=>'','expires_at'=>'','email_sent'=>false,'manual'=>true];
  }
  $found=false;
  foreach($shop['giftcards'] as &$g) if(($g['id']??'')===$id) {
    $found=true;
    if (in_array($action,['giftcard_issue','giftcard_manual_issue'],true) && ($g['status']??'')!=='issued') vp_issue_giftcard($g);
    if (($g['status']??'')!=='issued' || empty($g['code'])) {
      unset($g); reply(['success'=>false,'message'=>'Le bon cadeau doit d’abord être émis.'],409);
    }
    if (!valid_email((string)($g['email']??''))) {
      $g['email_sent']=false; save_shop($shop); unset($g);
      reply(['success'=>false,'message'=>'L’adresse e-mail du bénéficiaire est invalide. Le bon reste enregistré dans l’administration.'],422);
    }
    [$mailOk,$mailMessage]=vp_send_giftcard_email($g,config_data());
    $g['email_sent']=$mailOk;
    $g['email_last_attempt_at']=date(DATE_ATOM);
    $g['email_last_error']=$mailOk?'':$mailMessage;
    $g['email_sent_at']=$mailOk?date(DATE_ATOM):($g['email_sent_at']??'');
    save_shop($shop);
    unset($g);
    if (!$mailOk) reply(['success'=>false,'issued'=>true,'email_sent'=>false,'message'=>'Le bon cadeau est bien émis et conservé, mais l’e-mail n’a pas été accepté par le serveur SMTP. '.$mailMessage.' Tu peux corriger la configuration puis utiliser « Renvoyer l’e-mail ».'],502);
    reply(['success'=>true,'issued'=>true,'email_sent'=>true,'message'=>'Le serveur SMTP a accepté l’e-mail du bon cadeau. Vérifie également les courriers indésirables si le message n’arrive pas.']);
  }
  unset($g);
  if (!$found) reply(['success'=>false,'message'=>'Bon cadeau introuvable.'],404);
}
reply(['success'=>false,'message'=>'Action inconnue.'],400);
