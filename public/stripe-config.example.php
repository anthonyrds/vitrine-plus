<?php
declare(strict_types=1);
/**
 * Copy to stripe-config.php on the server only.
 * Never commit this file and never expose its values to the browser.
 */
return [
  'mode' => 'test',
  'secret_key' => 'sk_test_REPLACE_ON_SERVER',
  'webhook_secret' => 'whsec_REPLACE_ON_SERVER',
  'base_url' => 'https://vitrineplus.fr',
  'currency' => 'eur',
  // Amounts in euro cents. Maintenance plans are recurring.
  'maintenance_plans' => [
    'care' => ['name' => 'V+ Care', 'amount' => 4900],
    'growth' => ['name' => 'V+ Growth', 'amount' => 14900],
    'performance' => ['name' => 'V+ Performance', 'amount' => 29900],
  ],
];
