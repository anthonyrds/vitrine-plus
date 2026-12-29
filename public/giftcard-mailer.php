<?php
declare(strict_types=1);

/**
 * Génère un bon cadeau Vitrine+ illustré, au format A4, sans dépendance externe.
 * L'illustration est dessinée en vectoriel dans le PDF pour rester nette à l'impression.
 */
function vp_giftcard_pdf(array $gift): string {
  $amount = number_format((float)($gift['amount'] ?? 0), 2, ',', ' ') . ' €';
  $expiryRaw = (string)($gift['expires_at'] ?? '');
  try { $expiry = (new DateTimeImmutable($expiryRaw))->format('d/m/Y'); }
  catch (Throwable $e) { $expiry = $expiryRaw; }
  $code = (string)($gift['code'] ?? '');
  $name = trim((string)($gift['name'] ?? ''));

  $stream = "q\n";
  // Papier ivoire et cadre éditorial noir & or.
  $stream .= "0.973 0.965 0.941 rg 0 0 595 842 re f\n";
  $stream .= "0.055 0.055 0.055 rg 0 0 595 842 re f\n";
  $stream .= "0.973 0.965 0.941 rg 18 18 559 806 re f\n";
  $stream .= "0.784 0.643 0.365 RG 2 w 30 30 535 782 re S\n";
  $stream .= "0.055 0.055 0.055 rg 30 30 535 782 re f\n";
  $stream .= "0.784 0.643 0.365 RG 0.8 w 42 42 511 758 re S\n";

  // Motif décoratif supérieur.
  $stream .= "0.784 0.643 0.365 RG 0.7 w 58 738 m 537 738 l S\n";
  $stream .= "0.784 0.643 0.365 RG 0.7 w 58 104 m 537 104 l S\n";

  // Logo V+ dessiné en médaillon.
  $stream .= "0.784 0.643 0.365 rg 267 665 60 60 re f\n";
  $stream .= "1 1 1 rg BT /F2 26 Tf 281 684 Td (V+) Tj ET\n";
  $stream .= "1 1 1 rg BT /F2 24 Tf 0 0 Td ET\n";
  $stream .= "BT /F2 25 Tf 0.973 0.965 0.941 rg 0 0 Td ET\n";
  $stream .= "BT /F2 25 Tf 0.973 0.965 0.941 rg 209 626 Td (Vitrine) Tj ET\n";
  $stream .= "BT /F2 25 Tf 0.784 0.643 0.365 rg 289 626 Td (+) Tj ET\n";
  $stream .= "BT /F3 10 Tf 0.78 0.75 0.68 rg 203 606 Td (VOTRE ENTREPRISE. EN MIEUX.) Tj ET\n";

  // Titre principal.
  $stream .= "BT /F2 13 Tf 0.784 0.643 0.365 rg 194 548 Td (UNE ATTENTION QUI FAIT PLAISIR) Tj ET\n";
  $stream .= "BT /F2 34 Tf 0.973 0.965 0.941 rg 139 496 Td (BON CADEAU) Tj ET\n";
  $stream .= "BT /F3 12 Tf 0.78 0.75 0.68 rg 177 470 Td (Offrez une experience Vitrine+) Tj ET\n";

  // Cartouche valeur.
  $stream .= "0.784 0.643 0.365 RG 1.5 w 92 350 411 91 re S\n";
  $stream .= "BT /F1 10 Tf 0.78 0.75 0.68 rg 242 416 Td (D'UNE VALEUR DE) Tj ET\n";
  $stream .= "BT /F2 34 Tf 0.784 0.643 0.365 rg 0 0 Td ET\n";
  $amountText = vp_pdf_escape($amount);
  $stream .= "BT /F2 34 Tf 0.784 0.643 0.365 rg 0 0 Td ET\n";
  $stream .= "BT /F2 34 Tf 0.784 0.643 0.365 rg 0 0 Td ET\n";
  $stream .= "BT /F2 34 Tf 0.784 0.643 0.365 rg 0 0 Td ET\n";
  $stream .= "BT /F2 34 Tf 0.784 0.643 0.365 rg 0 0 Td ET\n";
  $stream .= "BT /F2 34 Tf 0.784 0.643 0.365 rg 0 0 Td ET\n";
  $stream .= "BT /F2 34 Tf 0.784 0.643 0.365 rg 0 0 Td ET\n";
  $stream .= "BT /F2 34 Tf 0.784 0.643 0.365 rg 210 374 Td (" . $amountText . ") Tj ET\n";

  // Illustration cadeau : boîte, rubans et nœud en dessin vectoriel.
  $stream .= "0.784 0.643 0.365 rg 224 207 147 92 re f\n";
  $stream .= "0.91 0.79 0.55 rg 224 278 147 27 re f\n";
  $stream .= "0.055 0.055 0.055 rg 286 207 23 98 re f\n";
  $stream .= "0.055 0.055 0.055 rg 224 244 147 17 re f\n";
  $stream .= "0.784 0.643 0.365 rg 270 305 m 240 340 267 354 294 326 c 320 354 349 340 319 305 c 305 292 284 292 270 305 c f\n";
  $stream .= "0.973 0.965 0.941 rg 292 310 10 15 re f\n";
  // Petites étoiles autour de l'illustration.
  $stream .= "0.784 0.643 0.365 RG 1.2 w 166 285 m 166 301 l S 158 293 m 174 293 l S\n";
  $stream .= "0.784 0.643 0.365 RG 1.2 w 424 300 m 424 316 l S 416 308 m 432 308 l S\n";
  $stream .= "0.784 0.643 0.365 RG 1 w 188 230 m 188 242 l S 182 236 m 194 236 l S\n";

  // Bénéficiaire, code et validité.
  $stream .= "BT /F1 10 Tf 0.78 0.75 0.68 rg 80 166 Td (POUR) Tj ET\n";
  $recipient = $name !== '' ? $name : 'La personne de votre choix';
  $stream .= "BT /F2 15 Tf 0.973 0.965 0.941 rg 80 143 Td (" . vp_pdf_escape($recipient) . ") Tj ET\n";
  $stream .= "BT /F1 9 Tf 0.78 0.75 0.68 rg 80 119 Td (CODE CADEAU) Tj ET\n";
  $stream .= "BT /F2 12 Tf 0.784 0.643 0.365 rg 80 88 Td (" . vp_pdf_escape($code) . ") Tj ET\n";
  $stream .= "BT /F1 9 Tf 0.78 0.75 0.68 rg 330 166 Td (VALABLE JUSQU'AU) Tj ET\n";
  $stream .= "BT /F2 13 Tf 0.973 0.965 0.941 rg 330 143 Td (" . vp_pdf_escape($expiry) . ") Tj ET\n";
  $stream .= "BT /F1 8 Tf 0.78 0.75 0.68 rg 330 119 Td (6 mois a compter de l'achat) Tj ET\n";

  // Conditions d'utilisation et signature.
  $stream .= "BT /F1 8 Tf 0.78 0.75 0.68 rg 92 60 Td (Valable sur l'integralite du site Vitrine+.) Tj ET\n";
  $stream .= "BT /F1 8 Tf 0.78 0.75 0.68 rg 92 48 Td (Presentez votre code cadeau lors de votre commande ou demande.) Tj ET\n";
  $stream .= "BT /F2 9 Tf 0.784 0.643 0.365 rg 432 48 Td (vitrineplus.fr) Tj ET\n";
  $stream .= "Q";

  $objects = [];
  $objects[] = '<< /Type /Catalog /Pages 2 0 R >>';
  $objects[] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  $objects[] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>';
  $objects[] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  $objects[] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
  $objects[] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>';
  $objects[] = '<< /Length ' . strlen($stream) . " >>\nstream\n" . $stream . "\nendstream";

  $pdf = "%PDF-1.4\n%VITRINEPLUS-GIFTCARD\n";
  $offsets = [0];
  foreach ($objects as $i => $obj) {
    $offsets[] = strlen($pdf);
    $pdf .= ($i + 1) . " 0 obj\n" . $obj . "\nendobj\n";
  }
  $xref = strlen($pdf);
  $pdf .= "xref\n0 " . (count($objects) + 1) . "\n0000000000 65535 f \n";
  for ($i = 1; $i <= count($objects); $i++) {
    $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
  }
  $pdf .= "trailer\n<< /Size " . (count($objects) + 1) . " /Root 1 0 R >>\nstartxref\n" . $xref . "\n%%EOF";
  return $pdf;
}

function vp_pdf_escape(string $value): string {
  if (function_exists('iconv')) {
    $converted = @iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', $value);
    if (is_string($converted)) $value = $converted;
  }
  $value = preg_replace('/[^\x20-\x7E\x80-\xFF]/', '', $value) ?? '';
  return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $value);
}

  if(function_exists('iconv')){$converted=@iconv('UTF-8','Windows-1252//TRANSLIT//IGNORE',$value);if(is_string($converted))$value=$converted;}
  $value=preg_replace('/[^\x20-\x7E\x80-\xFF]/','',$value)??'';
  return str_replace(['\\','(',')'],['\\\\','\\(','\\)'],$value);
}
function vp_smtp_read($socket): string {
  $response='';
  while(!feof($socket)){$line=fgets($socket,515);if($line===false)break;$response.=$line;if(strlen($line)>=4&&$line[3]===' ')break;}
  return $response;
}
function vp_smtp_command($socket,string $command,int $expected): array {
  if(fwrite($socket,$command."\r\n")===false)return [false,'Ecriture SMTP impossible.'];
  $response=vp_smtp_read($socket);return [(int)substr(trim($response),0,3)===$expected,trim($response)];
}
function vp_send_giftcard_email(array $gift,array $config): array {
  $to=strtolower(trim((string)($gift['email']??'')));
  $host=trim((string)($config['smtp_host']??''));$port=(int)($config['smtp_port']??465);
  $username=trim((string)($config['smtp_username']??''));$password=(string)($config['smtp_password']??'');
  $from=trim((string)($config['from_email']??$username));$fromName=(string)($config['from_name']??'Vitrine+');
  if(!filter_var($to,FILTER_VALIDATE_EMAIL)||$host===''||$username===''||$password===''||!filter_var($from,FILTER_VALIDATE_EMAIL))return [false,'Configuration SMTP incomplète ou adresse e-mail invalide.'];
  $errno=0;$errstr='';$target=$port===465?'ssl://'.$host:$host;
  $socket=@stream_socket_client($target.':'.$port,$errno,$errstr,15,STREAM_CLIENT_CONNECT);
  if(!$socket)return [false,'Connexion SMTP impossible ('.$errno.').'];
  stream_set_timeout($socket,15);
  if((int)substr(trim(vp_smtp_read($socket)),0,3)!==220){fclose($socket);return [false,'Le serveur SMTP a refusé la connexion.'];}
  [$ok,$detail]=vp_smtp_command($socket,'EHLO vitrineplus.fr',250);
  if(!$ok){fclose($socket);return [false,'Réponse EHLO invalide : '.$detail];}
  if($port===587){[$ok,$detail]=vp_smtp_command($socket,'STARTTLS',220);if(!$ok||!@stream_socket_enable_crypto($socket,true,STREAM_CRYPTO_METHOD_TLS_CLIENT)){fclose($socket);return [false,'Chiffrement TLS SMTP impossible.'];}[$ok,$detail]=vp_smtp_command($socket,'EHLO vitrineplus.fr',250);if(!$ok){fclose($socket);return [false,'Nouvelle négociation EHLO impossible.'];}}
  [$ok,$detail]=vp_smtp_command($socket,'AUTH LOGIN',334);if($ok)[$ok,$detail]=vp_smtp_command($socket,base64_encode($username),334);if($ok)[$ok,$detail]=vp_smtp_command($socket,base64_encode($password),235);
  if(!$ok){fclose($socket);return [false,'Authentification SMTP refusée.'];}
  [$ok,$detail]=vp_smtp_command($socket,'MAIL FROM:<'.$from.'>',250);if($ok)[$ok,$detail]=vp_smtp_command($socket,'RCPT TO:<'.$to.'>',250);if($ok)[$ok,$detail]=vp_smtp_command($socket,'DATA',354);
  if(!$ok){fclose($socket);return [false,'Destinataire ou message refusé : '.$detail];}
  $boundary='vp_'.bin2hex(random_bytes(12));$subject='=?UTF-8?B?'.base64_encode('Votre bon cadeau Vitrine+').'?=';
  $name=htmlspecialchars((string)($gift['name']??''),ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
  $amount=number_format((float)($gift['amount']??0),2,',',' ').' €';
  $code=htmlspecialchars((string)($gift['code']??''),ENT_QUOTES,'UTF-8');$expiry=htmlspecialchars((string)($gift['expires_at']??''),ENT_QUOTES,'UTF-8');
  $html='<div style="font-family:Arial,sans-serif;color:#111;line-height:1.6"><h1>Votre bon cadeau Vitrine+</h1><p>Bonjour '.$name.',</p><p>Vous trouverez votre bon cadeau de <strong>'.$amount.'</strong> en pièce jointe.</p><p>Code : <strong>'.$code.'</strong><br>Valable jusqu au '.$expiry.'.</p><p>Ce bon est valable sur l’intégralité du site Vitrine+.</p><p>Vitrine+ · Votre entreprise. En mieux.</p></div>';
  $pdf=vp_giftcard_pdf($gift);
  $encodedName='=?UTF-8?B?'.base64_encode($fromName).'?=';
  $body='--'.$boundary."\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($html));
  $body.='--'.$boundary."\r\nContent-Type: application/pdf; name=\"Bon-cadeau-Vitrine-Plus.pdf\"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"Bon-cadeau-Vitrine-Plus.pdf\"\r\n\r\n".chunk_split(base64_encode($pdf));
  $body.='--'.$boundary."--\r\n";
  $headers=['Date: '.date(DATE_RFC2822),'From: '.$encodedName.' <'.$from.'>','To: <'.$to.'>','Subject: '.$subject,'MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'.$boundary.'"'];
  $message=implode("\r\n",$headers)."\r\n\r\n".$body;$message=preg_replace('/\r\n\./',"\r\n..",$message)??$message;
  if(fwrite($socket,$message."\r\n.\r\n")===false){fclose($socket);return [false,'Transmission SMTP impossible.'];}
  $response=vp_smtp_read($socket);$accepted=(int)substr(trim($response),0,3)===250;vp_smtp_command($socket,'QUIT',221);fclose($socket);
  return $accepted?[true,'Le serveur SMTP a accepté le bon cadeau PDF.']:[false,'Le serveur SMTP a refusé le message : '.trim($response)];
}
function vp_issue_giftcard(array &$gift): void {
  if(($gift['status']??'')==='issued'&&!empty($gift['code']))return;
  $gift['status']='issued';$gift['code']='VPLUS-'.strtoupper(bin2hex(random_bytes(4)));
  $base=(string)($gift['paid_at']??$gift['created_at']??'now');
  try{$date=new DateTimeImmutable($base);}catch(Throwable $e){$date=new DateTimeImmutable('now');}
  $gift['expires_at']=$date->modify('+6 months')->format('Y-m-d');
  $gift['issued_at']=date(DATE_ATOM);
}
