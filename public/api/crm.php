<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/private/crm-storage.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function crm_respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function crm_require_origin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') return;
    $originHost = parse_url($origin, PHP_URL_HOST);
    $requestHost = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    if (!is_string($originHost) || !is_string($requestHost) || !hash_equals(strtolower($requestHost), strtolower($originHost))) {
        crm_respond(403, ['success' => false, 'message' => 'This request was not allowed.']);
    }
}

function crm_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('ROYALMOTORS_CRM');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    if (!session_start()) {
        crm_respond(503, ['success' => false, 'message' => 'Sign-in is temporarily unavailable.']);
    }
}

function crm_request_data(): array
{
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 16384) {
        crm_respond(413, ['success' => false, 'message' => 'Request is too large.']);
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        crm_respond(400, ['success' => false, 'message' => 'Request body is invalid.']);
    }
    return $data;
}

function crm_require_csrf(): void
{
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($token) || $token === '' || !isset($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $token)) {
        crm_respond(403, ['success' => false, 'message' => 'Your session expired. Refresh the page and try again.']);
    }
}

function crm_require_login(): void
{
    if (!isset($_SESSION['adminEmail'], $_SESSION['csrf'])) {
        crm_respond(401, ['success' => false, 'message' => 'Please sign in again to continue.']);
    }
}

function crm_get_product(array $state, string $id): ?array
{
    foreach ($state['products'] as $product) {
        if (($product['id'] ?? '') === $id) return $product;
    }
    return null;
}

function crm_upload_product_image(): never
{
    $file = $_FILES['image'] ?? null;
    if (!is_array($file)) {
        crm_respond(400, ['success' => false, 'message' => 'Choose a product photo to upload.']);
    }

    $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
    if ($error !== UPLOAD_ERR_OK) {
        $status = in_array($error, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 413 : 400;
        $message = $status === 413 ? 'Product photos must be 5 MB or smaller.' : 'The product photo could not be uploaded.';
        crm_respond($status, ['success' => false, 'message' => $message]);
    }

    $temporaryPath = $file['tmp_name'] ?? null;
    if (!is_string($temporaryPath) || !is_uploaded_file($temporaryPath)) {
        crm_respond(400, ['success' => false, 'message' => 'The uploaded product photo is invalid.']);
    }

    $size = filesize($temporaryPath);
    if (!is_int($size) || $size <= 0 || $size > 5 * 1024 * 1024) {
        crm_respond(413, ['success' => false, 'message' => 'Product photos must be between 1 byte and 5 MB.']);
    }

    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($temporaryPath);
    $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!is_string($mime) || !isset($extensions[$mime])) {
        crm_respond(422, ['success' => false, 'message' => 'Use a JPEG, PNG, or WebP product photo.']);
    }

    $dimensions = getimagesize($temporaryPath);
    if (
        !is_array($dimensions) ||
        ($dimensions['mime'] ?? '') !== $mime ||
        ($dimensions[0] ?? 0) < 1 ||
        ($dimensions[1] ?? 0) < 1 ||
        $dimensions[0] > 12000 ||
        $dimensions[1] > 12000 ||
        $dimensions[0] * $dimensions[1] > 40000000
    ) {
        crm_respond(422, ['success' => false, 'message' => 'The product photo has invalid or oversized image dimensions.']);
    }

    $directory = dirname(__DIR__) . '/media/catalogue';
    if (!is_dir($directory) && !mkdir($directory, 0755, true) && !is_dir($directory)) {
        crm_respond(500, ['success' => false, 'message' => 'Product photos cannot be stored right now.']);
    }

    $fileName = bin2hex(random_bytes(16)) . '.' . $extensions[$mime];
    $destination = $directory . DIRECTORY_SEPARATOR . $fileName;
    if (!move_uploaded_file($temporaryPath, $destination)) {
        crm_respond(500, ['success' => false, 'message' => 'Product photos cannot be stored right now.']);
    }

    crm_respond(200, ['success' => true, 'image' => '/media/catalogue/' . $fileName]);
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = $_GET['action'] ?? '';

try {
    if ($method === 'GET' && $action === 'products') {
        $state = crm_read_state();
        $products = array_values(array_filter($state['products'], static fn($product): bool => !empty($product['active'])));
        crm_respond(200, ['success' => true, 'products' => $products]);
    }

    crm_start_session();
    if ($method === 'GET' && $action === 'bootstrap') {
        if (!isset($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
        crm_respond(200, [
            'success' => true,
            'configured' => crm_auth_config() !== null,
            'authenticated' => isset($_SESSION['adminEmail']),
            'csrf' => $_SESSION['csrf'],
        ]);
    }

    if ($method === 'GET' && $action === 'data') {
        crm_require_login();
        $state = crm_read_state();
        crm_respond(200, [
            'success' => true,
            'leads' => $state['leads'],
            'products' => $state['products'],
            'sales' => $state['sales'],
            'activity' => $state['activity'],
        ]);
    }

    if ($method === 'GET' && $action === 'export') {
        crm_require_login();
        $state = crm_read_state();
        crm_respond(200, [
            'success' => true,
            'exportedAt' => gmdate('c'),
            'leads' => $state['leads'],
            'products' => $state['products'],
            'sales' => $state['sales'],
            'activity' => $state['activity'],
        ]);
    }

    if ($method !== 'POST') {
        crm_respond(405, ['success' => false, 'message' => 'Method not allowed.']);
    }

    crm_require_origin();
    crm_require_csrf();
    if ($action === 'upload-product-image') {
        crm_require_login();
        crm_upload_product_image();
    }

    $input = crm_request_data();

    if ($action === 'login') {
        $config = crm_auth_config();
        if ($config === null) {
            crm_respond(503, ['success' => false, 'message' => 'Secure CRM sign-in has not been configured.']);
        }
        $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
        if (!crm_login_allowed($ip)) {
            crm_respond(429, ['success' => false, 'message' => 'Too many sign-in attempts. Wait 15 minutes before trying again.']);
        }
        $email = strtolower(trim((string)($input['email'] ?? '')));
        $password = $input['password'] ?? null;
        $validPassword = false;
        if (is_string($password) && strlen($password) <= 1024) {
            $candidate = hash_pbkdf2('sha256', $password, $config['passwordSalt'], $config['iterations'], 64, false);
            $validPassword = hash_equals($config['passwordHash'], $candidate);
        }
        if (!hash_equals(strtolower($config['adminEmail']), $email) || !$validPassword) {
            crm_record_login_failure($ip);
            crm_respond(401, ['success' => false, 'message' => 'Email or password is incorrect.']);
        }
        if (!session_regenerate_id(true)) {
            crm_respond(503, ['success' => false, 'message' => 'Sign-in could not be completed.']);
        }
        $_SESSION['adminEmail'] = $config['adminEmail'];
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        crm_update_state(static function (array $state): array {
            crm_record_activity($state, 'admin_login', 'Admin session started');
            return $state;
        });
        crm_respond(200, ['success' => true, 'csrf' => $_SESSION['csrf']]);
    }

    crm_require_login();

    if ($action === 'logout') {
        unset($_SESSION['adminEmail']);
        if (!session_regenerate_id(true)) {
            crm_respond(503, ['success' => false, 'message' => 'Sign-out could not be completed.']);
        }
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        crm_update_state(static function (array $state): array {
            crm_record_activity($state, 'admin_logout', 'Admin signed out');
            return $state;
        });
        crm_respond(200, ['success' => true, 'csrf' => $_SESSION['csrf']]);
    }

    if ($action === 'update-lead') {
        $id = crm_clean_text($input['id'] ?? '', 40, 'Enquiry');
        $state = crm_update_state(static function (array $state) use ($id, $input): array {
            $found = false;
            foreach ($state['leads'] as &$lead) {
                if (($lead['id'] ?? '') === $id) {
                    if (array_key_exists('status', $input)) {
                        $status = $input['status'];
                        if (!is_string($status) || !in_array($status, ['New', 'Contacted', 'Quoted', 'Won', 'Closed'], true)) {
                            throw new InvalidArgumentException('Choose a valid enquiry status.');
                        }
                        if ($status !== $lead['status']) {
                            $lead['status'] = $status;
                            crm_record_activity($state, 'enquiry_status', $lead['name'] . ' moved to ' . $status, $id);
                        }
                    }
                    if (array_key_exists('assignedTo', $input)) {
                        $assignedTo = crm_clean_text($input['assignedTo'], 100, 'Assignee');
                        if ($assignedTo !== $lead['assignedTo']) {
                            $lead['assignedTo'] = $assignedTo;
                            crm_record_activity(
                                $state,
                                'enquiry_assignment',
                                $lead['name'] . ' assigned to ' . ($assignedTo !== '' ? $assignedTo : 'unassigned'),
                                $id,
                            );
                        }
                    }
                    if (array_key_exists('followUpAt', $input)) {
                        $previousFollowUp = $lead['followUpAt'];
                        $followUpAt = $input['followUpAt'];
                        if ($followUpAt === '' || $followUpAt === null) {
                            $lead['followUpAt'] = null;
                        } elseif (is_string($followUpAt) && strtotime($followUpAt) !== false) {
                            $lead['followUpAt'] = gmdate('c', (int)strtotime($followUpAt));
                        } else {
                            throw new InvalidArgumentException('Choose a valid follow-up date and time.');
                        }
                        if ($lead['followUpAt'] !== $previousFollowUp) {
                            crm_record_activity(
                                $state,
                                'enquiry_follow_up',
                                $lead['name'] . ($lead['followUpAt'] === null ? ' follow-up cleared' : ' follow-up scheduled'),
                                $id,
                            );
                        }
                    }
                    $found = true;
                    break;
                }
            }
            unset($lead);
            if (!$found) throw new InvalidArgumentException('This enquiry no longer exists.');
            return $state;
        });
        crm_respond(200, ['success' => true, 'leads' => $state['leads'], 'activity' => $state['activity']]);
    }

    if ($action === 'add-lead-note') {
        $id = crm_clean_text($input['id'] ?? '', 40, 'Enquiry');
        $body = crm_clean_text($input['body'] ?? '', 1000, 'Internal note');
        if ($body === '') throw new InvalidArgumentException('Write a note before saving.');
        $note = [
            'id' => bin2hex(random_bytes(10)),
            'createdAt' => gmdate('c'),
            'author' => 'Admin',
            'body' => $body,
        ];
        $state = crm_update_state(static function (array $state) use ($id, $note): array {
            foreach ($state['leads'] as &$lead) {
                if (($lead['id'] ?? '') === $id) {
                    $lead['internalNotes'] ??= [];
                    $lead['internalNotes'][] = $note;
                    $lead['internalNotes'] = array_slice($lead['internalNotes'], -300);
                    crm_record_activity($state, 'enquiry_note', 'Internal note added for ' . $lead['name'], $id);
                    unset($lead);
                    return $state;
                }
            }
            unset($lead);
            throw new InvalidArgumentException('This enquiry no longer exists.');
        });
        crm_respond(200, ['success' => true, 'leads' => $state['leads'], 'activity' => $state['activity']]);
    }

    if ($action === 'save-product') {
        $id = isset($input['id']) ? crm_clean_text($input['id'], 80, 'Catalogue item') : '';
        $state = crm_update_state(static function (array $state) use ($input, $id): array {
            $index = null;
            $existing = null;
            if ($id !== '') {
                foreach ($state['products'] as $position => $product) {
                    if (($product['id'] ?? '') === $id) {
                        $index = $position;
                        $existing = $product;
                        break;
                    }
                }
                if ($existing === null) throw new InvalidArgumentException('This catalogue style no longer exists.');
            }
            $product = crm_normalize_product($input, $existing);
            if ($product['sku'] !== '') {
                foreach ($state['products'] as $candidate) {
                    if (($candidate['id'] ?? '') !== $product['id'] && strcasecmp((string)($candidate['sku'] ?? ''), $product['sku']) === 0) {
                        throw new InvalidArgumentException('That SKU is already used by another product.');
                    }
                }
            }
            if ($index === null) {
                $state['products'][] = $product;
                crm_record_activity($state, 'product_created', 'Product added: ' . $product['name'], $product['id']);
            } else {
                $state['products'][$index] = $product;
                crm_record_activity($state, 'product_updated', 'Product updated: ' . $product['name'], $product['id']);
            }
            return $state;
        });
        crm_respond(200, ['success' => true, 'products' => $state['products'], 'activity' => $state['activity']]);
    }

    if ($action === 'create-sale') {
        $sale = null;
        $state = crm_update_state(static function (array $state) use ($input, &$sale): array {
            $sale = crm_normalize_sale($input, $state);
            if ($sale['type'] === 'order') {
                crm_adjust_sale_inventory($state, $sale, -1);
            }
            $state['sales'][] = $sale;
            crm_record_activity(
                $state,
                $sale['type'] . '_created',
                ucfirst($sale['type']) . ' created for ' . $sale['customerName'],
                $sale['id'],
            );
            return $state;
        });
        crm_respond(200, ['success' => true, 'sales' => $state['sales'], 'products' => $state['products'], 'activity' => $state['activity'], 'sale' => $sale]);
    }

    if ($action === 'update-sale') {
        $id = crm_clean_text($input['id'] ?? '', 40, 'Sales record');
        $state = crm_update_state(static function (array $state) use ($input, $id): array {
            foreach ($state['sales'] as &$sale) {
                if (($sale['id'] ?? '') !== $id) continue;

                if (!empty($input['convertToOrder'])) {
                    if ($sale['type'] !== 'quote' || $sale['status'] !== 'accepted') {
                        throw new InvalidArgumentException('Only an accepted quote can be converted to an order.');
                    }
                    $sale['type'] = 'order';
                    $sale['status'] = 'open';
                    crm_adjust_sale_inventory($state, $sale, -1);
                    crm_record_activity($state, 'quote_converted', 'Accepted quote converted to order for ' . $sale['customerName'], $id);
                } elseif (array_key_exists('status', $input)) {
                    $status = $input['status'];
                    $allowedStatuses = $sale['type'] === 'quote'
                        ? ['draft', 'sent', 'accepted', 'declined']
                        : ['open', 'confirmed', 'cancelled'];
                    if (!is_string($status) || !in_array($status, $allowedStatuses, true)) {
                        throw new InvalidArgumentException('Choose a valid quote or order status.');
                    }
                    $previousStatus = $sale['status'];
                    if ($sale['type'] === 'order' && $status === 'cancelled' && $previousStatus !== 'cancelled') {
                        if (in_array($sale['deliveryStatus'], ['dispatched', 'delivered'], true)) {
                            throw new InvalidArgumentException('Dispatched or delivered orders cannot be cancelled from the CRM.');
                        }
                        if (!empty($sale['inventoryDeducted'])) {
                            crm_adjust_sale_inventory($state, $sale, 1);
                        }
                    } elseif ($sale['type'] === 'order' && $previousStatus === 'cancelled' && $status !== 'cancelled') {
                        crm_adjust_sale_inventory($state, $sale, -1);
                    }
                    $sale['status'] = $status;
                    crm_record_activity($state, $sale['type'] . '_status', ucfirst($sale['type']) . ' status changed for ' . $sale['customerName'], $id);
                }

                if (array_key_exists('deliveryStatus', $input)) {
                    $deliveryStatus = $input['deliveryStatus'];
                    if (!is_string($deliveryStatus) || !in_array($deliveryStatus, ['pending', 'preparing', 'ready', 'dispatched', 'delivered'], true)) {
                        throw new InvalidArgumentException('Choose a valid delivery status.');
                    }
                    $sale['deliveryStatus'] = $deliveryStatus;
                    $sale['trackingReference'] = crm_clean_text($input['trackingReference'] ?? $sale['trackingReference'], 100, 'Tracking reference');
                    $sale['deliveryNotes'] = crm_clean_text($input['deliveryNotes'] ?? $sale['deliveryNotes'], 500, 'Delivery notes');
                    crm_record_activity($state, 'delivery_updated', 'Delivery updated for ' . $sale['customerName'], $id);
                }
                $sale['updatedAt'] = gmdate('c');
                unset($sale);
                return $state;
            }
            unset($sale);
            throw new InvalidArgumentException('This quote or order no longer exists.');
        });
        crm_respond(200, ['success' => true, 'sales' => $state['sales'], 'products' => $state['products'], 'activity' => $state['activity']]);
    }

    if ($action === 'record-payment') {
        $id = crm_clean_text($input['id'] ?? '', 40, 'Sales record');
        $amount = crm_normalize_price($input['amount'] ?? null, 'Payment');
        if ($amount === null) throw new InvalidArgumentException('Enter a payment amount greater than zero.');
        $method = $input['method'] ?? '';
        if (!is_string($method) || !in_array($method, ['cash', 'bank', 'mobile-money', 'other'], true)) {
            throw new InvalidArgumentException('Choose a valid payment method.');
        }
        $payment = [
            'id' => bin2hex(random_bytes(10)),
            'createdAt' => gmdate('c'),
            'amount' => $amount,
            'method' => $method,
            'reference' => crm_clean_text($input['reference'] ?? '', 100, 'Payment reference'),
            'notes' => crm_clean_text($input['notes'] ?? '', 300, 'Payment notes'),
        ];
        $state = crm_update_state(static function (array $state) use ($id, $payment): array {
            foreach ($state['sales'] as &$sale) {
                if (($sale['id'] ?? '') !== $id) continue;
                if (round(crm_paid_total($sale) + $payment['amount'], 2) > round((float)$sale['total'], 2)) {
                    throw new InvalidArgumentException('This payment exceeds the remaining balance.');
                }
                $sale['payments'][] = $payment;
                $sale['updatedAt'] = gmdate('c');
                crm_record_activity($state, 'payment_recorded', 'Payment recorded for ' . $sale['customerName'], $id);
                unset($sale);
                return $state;
            }
            unset($sale);
            throw new InvalidArgumentException('This quote or order no longer exists.');
        });
        crm_respond(200, ['success' => true, 'sales' => $state['sales'], 'activity' => $state['activity']]);
    }

    crm_respond(404, ['success' => false, 'message' => 'CRM action not found.']);
} catch (InvalidArgumentException $exception) {
    crm_respond(422, ['success' => false, 'message' => $exception->getMessage()]);
} catch (Throwable $exception) {
    error_log('[Royal Motors CRM] ' . $exception->getMessage());
    crm_respond(500, ['success' => false, 'message' => 'The CRM request failed. Please try again.']);
}
