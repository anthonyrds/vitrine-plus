<?php
declare(strict_types=1);

/** Build a one-page Vitrine+ gift certificate PDF without external dependencies. */
function vp_giftcard_pdf(array $gift): string {
  $amount=number_format((float)($gift['amount']??0),2,',',' ').' EUR';
  $expiry=(string)($gift['expires_at']??'');
  $code=(string)($gift['code']??'');
  $name=(string)($gift['name']??'');
  $lines=[
    'VITRINE+',
    'BON CADEAU',
    'Valeur : '.$amount,
    'Code : '.$code,
    'Beneficiaire : '.$name,
    'Valable jusqu au : '.$expiry,
    'Valable sur l\'integralite du site Vitrine+',
    'Presentez ce code lors de votre demande ou commande.',
    'Merci pour votre confiance.',
    'vitrineplus.fr'
  ];
  $stream="BT\n/F1 30 Tf\n50 760 Td\n(".vp_pdf_escape($lines[0]).") Tj\n/F1 22 Tf\n0 -58 Td\n(".vp_pdf_escape($lines[1]).") Tj\n/F1 15 Tf\n";
  foreach(array_slice($lines,2) as $line) $stream.="0 -38 Td\n(".vp_pdf_escape($line).") Tj\n";
  $stream.="ET";
  $objects=[];
  $objects[]='<< /Type /Catalog /Pages 2 0 R >>';
  $objects[]='<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  $objects[]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>';
  $objects[]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  $objects[]='<< /Length '.strlen($stream)." >>\nstream\n".$stream."\nendstream";
  $pdf="%PDF-1.4\n%VP-GIFTCARD\n"; $offsets=[0];
  foreach($objects as $i=>$obj){$offsets[]=strlen($pdf);$pdf.=($i+1)." 0 obj\n".$obj."\nendobj\n";}
  $xref=strlen($pdf); $pdf.="xref\n0 ".(count($objects)+1)."\n0000000000 65535 f \n";
  for($i=1;$i<=count($objects);$i++)$pdf.=sprintf("%010d 00000 n \n",$offsets[$i]);
  $pdf.="trailer\n<< /Size ".(count($objects)+1)." /Root 1 0 R >>\nstartxref\n".$xref."\n%%EOF";
  return $pdf;
}
function vp_pdf_escape(string $value): string {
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
