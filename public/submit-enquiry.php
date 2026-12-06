<?php
declare(strict_types=1);

require_once __DIR__ . '/private/crm-storage.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function enquiry_respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    enquiry_respond(405, ['success' => false, 'message' => 'Method not allowed.']);
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $originHost = parse_url($origin, PHP_URL_HOST);
    $requestHost = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    if (!is_string($originHost) || !is_string($requestHost) || !hash_equals(strtolower($requestHost), strtolower($originHost))) {
        enquiry_respond(403, ['success' => false, 'message' => 'This request was not allowed.']);
    }
}

$rawInput = file_get_contents('php://input');
if (!is_string($rawInput) || strlen($rawInput) > 16384) {
    enquiry_respond(413, ['success' => false, 'message' => 'Enquiry is too large.']);
}
$data = json_decode($rawInput, true);
if (!is_array($data)) {
    enquiry_respond(400, ['success' => false, 'message' => 'Please check the enquiry details and try again.']);
}

try {
    $lead = crm_add_lead($data);
} catch (InvalidArgumentException $exception) {
    enquiry_respond(422, ['success' => false, 'message' => $exception->getMessage()]);
} catch (Throwable $exception) {
    error_log('[Royal Motors enquiry] ' . $exception->getMessage());
    enquiry_respond(503, ['success' => false, 'message' => 'We could not save your enquiry just now. Please try again shortly.']);
}

$domain = preg_replace('/[^a-zA-Z0-9.-]/', '', (string)($_SERVER['HTTP_HOST'] ?? 'royalmotorszw.com'));
$originUrl = 'https://' . $domain;
$subject = 'Royal Motors Rim Options Enquiry: ' . $lead['make'] . ' ' . $lead['yearModel'] . ' (' . $lead['name'] . ')';
$emailPayload = [
    '_subject' => $subject,
    '_template' => 'table',
    'Customer Name' => $lead['name'],
    'Phone / WhatsApp' => $lead['phone'],
    'Vehicle Make' => $lead['make'],
    'Year & Model' => $lead['yearModel'],
    'Rim Size' => $lead['inches'],
    'Stud Holes' => $lead['holes'],
    'Tyre Sizes' => $lead['tyreSizes'] !== '' ? $lead['tyreSizes'] : 'Not specified',
    'Notes / Preference' => $lead['notes'] !== '' ? $lead['notes'] : 'None',
    'Date Submitted' => $lead['createdAt'],
];
$recipients = ['nicticjnr@gmail.com', 'codexdynamix@gmail.com'];

$formSubmitSent = false;
if (function_exists('curl_init')) {
    foreach ($recipients as $recipient) {
        $handle = curl_init('https://formsubmit.co/ajax/' . rawurlencode($recipient));
        if ($handle === false) {
            error_log('[Royal Motors enquiry] FormSubmit could not be initialized.');
            continue;
        }
        curl_setopt_array($handle, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($emailPayload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Accept: application/json',
                'Referer: ' . $originUrl . '/',
                'Origin: ' . $originUrl,
                'User-Agent: RoyalMotorsFitment/3.0',
            ],
            CURLOPT_TIMEOUT => 8,
        ]);
        $response = curl_exec($handle);
        $status = (int)curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        if ($response === false || $status < 200 || $status >= 300) {
            error_log('[Royal Motors enquiry] Email delivery failed for ' . $recipient . '.');
        } else {
            $formSubmitSent = true;
        }
        curl_close($handle);
    }
}

if (!$formSubmitSent && function_exists('mail')) {
    $body = implode("\n", [
        'New Rim Options & Vehicle Fitment Enquiry',
        'Customer Name: ' . $lead['name'],
        'Phone / WhatsApp: ' . $lead['phone'],
        'Vehicle: ' . $lead['make'] . ' ' . $lead['yearModel'],
        'Rim Size: ' . $lead['inches'],
        'Stud Holes: ' . $lead['holes'],
        'Tyre Sizes: ' . $lead['tyreSizes'],
        'Notes: ' . $lead['notes'],
        'Date: ' . $lead['createdAt'],
    ]);
    $headers = "From: Royal Motors <noreply@" . $domain . ">\r\n";
    $headers .= "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n";
    foreach ($recipients as $recipient) {
        if (!mail($recipient, $subject, $body, $headers)) {
            error_log('[Royal Motors enquiry] Local mail delivery failed for ' . $recipient . '.');
        }
    }
}

enquiry_respond(200, [
    'success' => true,
    'message' => 'Thank you for your enquiry. Your fitment request has been received.',
]);
