<?php
declare(strict_types=1);

function crm_default_products(): array
{
    $sizes = ['15', '16', '17', '18', '20', '21'];
    return [
        [
            'id' => 'silver-monoblock',
            'name' => 'Brushed silver monoblock',
            'style' => 'Deep dish · polished lip',
            'category' => 'Deep dish',
            'image' => '/media/slide-1.jpg',
            'alt' => 'Brushed silver deep-dish five-spoke alloy wheel',
            'summary' => 'A classic deep-dish profile with a bright, mirror-polished edge.',
            'sizes' => $sizes,
            'active' => true,
            'stockStatus' => 'check-availability',
            'deliveryTime' => 'Confirm with team',
            'sku' => '',
            'quantityOnHand' => null,
            'supplier' => '',
            'reorderLevel' => 0,
            'startingPriceUsd' => 180,
            'startingPriceZwg' => 4680,
            'priceIsSample' => true,
        ],
        [
            'id' => 'satin-bronze-concave',
            'name' => 'Satin bronze concave',
            'style' => 'Y-spoke · performance look',
            'category' => 'Concave',
            'image' => '/media/slide-2.jpg',
            'alt' => 'Satin bronze concave Y-spoke alloy wheel',
            'summary' => 'Warm bronze colour and a sculpted spoke design for a confident stance.',
            'sizes' => $sizes,
            'active' => true,
            'stockStatus' => 'check-availability',
            'deliveryTime' => 'Confirm with team',
            'sku' => '',
            'quantityOnHand' => null,
            'supplier' => '',
            'reorderLevel' => 0,
            'startingPriceUsd' => 220,
            'startingPriceZwg' => 5720,
            'priceIsSample' => true,
        ],
        [
            'id' => 'silver-multi-spoke',
            'name' => 'Silver multi-spoke',
            'style' => 'Clean lines · everyday luxury',
            'category' => 'Multi-spoke',
            'image' => '/media/slide-3.jpg',
            'alt' => 'Silver multi-spoke alloy wheels fitted to a luxury sedan',
            'summary' => 'An understated multi-spoke style that works across refined daily drivers.',
            'sizes' => $sizes,
            'active' => true,
            'stockStatus' => 'check-availability',
            'deliveryTime' => 'Confirm with team',
            'sku' => '',
            'quantityOnHand' => null,
            'supplier' => '',
            'reorderLevel' => 0,
            'startingPriceUsd' => 195,
            'startingPriceZwg' => 5070,
            'priceIsSample' => true,
        ],
        [
            'id' => 'suv-road-presence',
            'name' => 'SUV road presence',
            'style' => 'Bold profile · luxury SUV',
            'category' => 'SUV',
            'image' => '/media/stance.jpg',
            'alt' => 'Multi-spoke alloy wheel fitted to a black luxury SUV',
            'summary' => 'A strong, premium look for SUVs. Confirm offset and clearance before ordering.',
            'sizes' => $sizes,
            'active' => true,
            'stockStatus' => 'check-availability',
            'deliveryTime' => 'Confirm with team',
            'sku' => '',
            'quantityOnHand' => null,
            'supplier' => '',
            'reorderLevel' => 0,
            'startingPriceUsd' => 280,
            'startingPriceZwg' => 7280,
            'priceIsSample' => true,
        ],
    ];
}

function crm_storage_dir(): string
{
    $directory = dirname(__DIR__) . '/storage';
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('CRM storage could not be initialized.');
    }
    return $directory;
}

function crm_default_state(): array
{
    return ['leads' => [], 'products' => crm_default_products(), 'sales' => [], 'activity' => []];
}

function crm_upgrade_state(array $state): array
{
    if (!is_array($state['products'] ?? null)) {
        throw new RuntimeException('CRM catalogue data is unreadable. Contact the site administrator.');
    }
    if (!is_array($state['leads'] ?? null)) {
        throw new RuntimeException('CRM enquiry data is unreadable. Contact the site administrator.');
    }

    $defaultsById = [];
    foreach (crm_default_products() as $product) {
        $defaultsById[$product['id']] = $product;
    }

    foreach ($state['products'] as $index => $product) {
        if (!is_array($product)) {
            throw new RuntimeException('CRM catalogue data is unreadable. Contact the site administrator.');
        }
        $defaults = $defaultsById[$product['id'] ?? ''] ?? [];
        foreach ([
            'startingPriceUsd',
            'startingPriceZwg',
            'priceIsSample',
            'stockStatus',
            'deliveryTime',
            'sku',
            'quantityOnHand',
            'supplier',
            'reorderLevel',
        ] as $field) {
            if (!array_key_exists($field, $product)) {
                $fallback = match ($field) {
                    'priceIsSample' => true,
                    'stockStatus' => 'check-availability',
                    'deliveryTime' => 'Confirm with team',
                    'sku', 'supplier' => '',
                    'reorderLevel' => 0,
                    default => $defaults[$field] ?? null,
                };
                $product[$field] = $defaults[$field] ?? $fallback;
            }
        }
        if (!is_string($product['stockStatus']) || !in_array($product['stockStatus'], ['in-stock', 'out-of-stock', 'check-availability'], true)) {
            throw new RuntimeException('CRM catalogue stock data is unreadable. Contact the site administrator.');
        }
        if (!is_string($product['deliveryTime'])) {
            throw new RuntimeException('CRM catalogue delivery data is unreadable. Contact the site administrator.');
        }
        foreach (['quantityOnHand', 'reorderLevel'] as $field) {
            if ($product[$field] !== null && (!is_int($product[$field]) || $product[$field] < 0)) {
                throw new RuntimeException('CRM inventory data is unreadable. Contact the site administrator.');
            }
        }
        foreach (['sku', 'supplier'] as $field) {
            if (!is_string($product[$field])) {
                throw new RuntimeException('CRM inventory data is unreadable. Contact the site administrator.');
            }
        }
        $product['deletedAt'] = $product['deletedAt'] ?? null;
        if ($product['deletedAt'] !== null && !is_string($product['deletedAt'])) {
            throw new RuntimeException('CRM catalogue deletion data is unreadable. Contact the site administrator.');
        }
        if ($product['quantityOnHand'] !== null) {
            $product['stockStatus'] = $product['quantityOnHand'] > 0 ? 'in-stock' : 'out-of-stock';
        }
        $state['products'][$index] = $product;
    }

    foreach ($state['leads'] as $index => $lead) {
        if (!is_array($lead)) {
            throw new RuntimeException('CRM enquiry data is unreadable. Contact the site administrator.');
        }
        $lead['assignedTo'] = $lead['assignedTo'] ?? '';
        $lead['followUpAt'] = $lead['followUpAt'] ?? null;
        $lead['internalNotes'] = $lead['internalNotes'] ?? [];
        if (
            !is_string($lead['assignedTo']) ||
            ($lead['followUpAt'] !== null && !is_string($lead['followUpAt'])) ||
            !is_array($lead['internalNotes'])
        ) {
            throw new RuntimeException('CRM follow-up data is unreadable. Contact the site administrator.');
        }
        $state['leads'][$index] = $lead;
    }

    if (!isset($state['sales'])) $state['sales'] = [];
    if (!isset($state['activity'])) $state['activity'] = [];
    if (!is_array($state['sales']) || !is_array($state['activity'])) {
        throw new RuntimeException('CRM operations data is unreadable. Contact the site administrator.');
    }
    foreach ($state['sales'] as $index => $sale) {
        if (!is_array($sale)) {
            throw new RuntimeException('CRM sales data is unreadable. Contact the site administrator.');
        }
        $sale['payments'] = $sale['payments'] ?? [];
        $sale['deliveryStatus'] = $sale['deliveryStatus'] ?? 'pending';
        $sale['trackingReference'] = $sale['trackingReference'] ?? '';
        $sale['deliveryNotes'] = $sale['deliveryNotes'] ?? '';
        $sale['inventoryDeducted'] = $sale['inventoryDeducted'] ?? false;
        if (
            !is_array($sale['payments']) ||
            !is_string($sale['deliveryStatus']) ||
            !in_array($sale['deliveryStatus'], ['pending', 'preparing', 'ready', 'dispatched', 'delivered'], true) ||
            !is_string($sale['trackingReference']) ||
            !is_string($sale['deliveryNotes']) ||
            !is_bool($sale['inventoryDeducted'])
        ) {
            throw new RuntimeException('CRM sales data is unreadable. Contact the site administrator.');
        }
        foreach ($sale['payments'] as $payment) {
            if (
                !is_array($payment) ||
                !is_numeric($payment['amount'] ?? null) ||
                (float)$payment['amount'] <= 0 ||
                !is_string($payment['method'] ?? null) ||
                !in_array($payment['method'], ['cash', 'bank', 'mobile-money', 'other'], true) ||
                !is_string($payment['reference'] ?? null) ||
                !is_string($payment['notes'] ?? null) ||
                !is_string($payment['createdAt'] ?? null)
            ) {
                throw new RuntimeException('CRM payment data is unreadable. Contact the site administrator.');
            }
        }
        if (($sale['type'] ?? '') === 'order') {
            if (in_array($sale['status'] ?? '', ['ready', 'dispatched', 'delivered'], true)) {
                $sale['deliveryStatus'] = $sale['status'];
            }
            if (in_array($sale['status'] ?? '', ['processing', 'ready', 'dispatched', 'delivered'], true)) {
                $sale['status'] = 'confirmed';
            }
        }
        $state['sales'][$index] = $sale;
    }

    return $state;
}

function crm_read_state(): array
{
    $path = crm_storage_dir() . '/crm-data.json';
    if (!is_file($path)) {
        return crm_default_state();
    }

    $handle = fopen($path, 'rb');
    if ($handle === false) {
        throw new RuntimeException('CRM data could not be opened.');
    }

    try {
        if (!flock($handle, LOCK_SH)) {
            throw new RuntimeException('CRM data is temporarily unavailable.');
        }
        $contents = stream_get_contents($handle);
        $state = is_string($contents) ? json_decode($contents, true) : null;
        if (!is_array($state) || !isset($state['leads'], $state['products'])) {
            throw new RuntimeException('CRM data is unreadable. Contact the site administrator.');
        }
        return crm_upgrade_state($state);
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}

function crm_update_state(callable $update): array
{
    $path = crm_storage_dir() . '/crm-data.json';
    $handle = fopen($path, 'c+');
    if ($handle === false) {
        throw new RuntimeException('CRM data could not be saved.');
    }

    try {
        if (!flock($handle, LOCK_EX)) {
            throw new RuntimeException('CRM data is temporarily unavailable.');
        }
        rewind($handle);
        $contents = stream_get_contents($handle);
        $state = is_string($contents) && trim($contents) !== ''
            ? json_decode($contents, true)
            : crm_default_state();
        if (!is_array($state) || !isset($state['leads'], $state['products'])) {
            throw new RuntimeException('CRM data is unreadable. Contact the site administrator.');
        }
        $state = crm_upgrade_state($state);

        $next = $update($state);
        $encoded = json_encode($next, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if (!is_string($encoded)) {
            throw new RuntimeException('CRM data could not be encoded.');
        }
        rewind($handle);
        if (!ftruncate($handle, 0) || fwrite($handle, $encoded) !== strlen($encoded) || !fflush($handle)) {
            throw new RuntimeException('CRM data could not be written.');
        }
        return $next;
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}

function crm_clean_text(mixed $value, int $maxLength, string $field): string
{
    if (!is_string($value) && !is_numeric($value)) {
        throw new InvalidArgumentException($field . ' is required.');
    }
    $clean = trim(strip_tags((string)$value));
    $clean = preg_replace('/[\r\n\t]+/', ' ', $clean) ?? '';
    if (strlen($clean) > $maxLength) {
        throw new InvalidArgumentException($field . ' is too long.');
    }
    return $clean;
}

function crm_record_activity(array &$state, string $action, string $description, ?string $recordId = null): void
{
    $state['activity'] ??= [];
    array_unshift($state['activity'], [
        'id' => bin2hex(random_bytes(10)),
        'createdAt' => gmdate('c'),
        'action' => crm_clean_text($action, 40, 'Activity type'),
        'description' => crm_clean_text($description, 240, 'Activity description'),
        'recordId' => $recordId,
    ]);
    $state['activity'] = array_slice($state['activity'], 0, 1000);
}

function crm_normalize_count(mixed $value, string $field, bool $nullable = false): ?int
{
    if ($nullable && ($value === null || $value === '')) return null;
    if ($value === null || $value === '') return 0;
    $count = filter_var($value, FILTER_VALIDATE_INT);
    if (!is_int($count) || $count < 0 || $count > 100000000) {
        throw new InvalidArgumentException($field . ' must be a whole number between 0 and 100,000,000.');
    }
    return $count;
}

function crm_add_lead(array $input): array
{
    $name = crm_clean_text($input['name'] ?? '', 120, 'Name');
    $phone = crm_clean_text($input['phone'] ?? '', 50, 'Phone number');
    $make = crm_clean_text($input['make'] ?? '', 80, 'Vehicle make');
    $yearModel = crm_clean_text($input['yearModel'] ?? '', 120, 'Vehicle model');
    if ($name === '' || $phone === '' || $make === '' || $yearModel === '') {
        throw new InvalidArgumentException('Please complete your name, phone, make, and model.');
    }

    $size = preg_replace('/\D/', '', (string)($input['inches'] ?? ''));
    if (!in_array($size, ['15', '16', '17', '18', '20', '21'], true)) {
        throw new InvalidArgumentException('Choose a supported wheel size.');
    }
    $holesNumber = preg_replace('/\D/', '', (string)($input['holes'] ?? ''));
    if (!in_array($holesNumber, ['4', '5', '6'], true)) {
        throw new InvalidArgumentException('Choose a valid wheel stud-hole count.');
    }

    $lead = [
        'id' => bin2hex(random_bytes(10)),
        'createdAt' => gmdate('c'),
        'name' => $name,
        'phone' => $phone,
        'make' => $make,
        'yearModel' => $yearModel,
        'inches' => $size . '″',
        'holes' => $holesNumber . ' Holes',
        'tyreSizes' => crm_clean_text($input['tyreSizes'] ?? '', 100, 'Tyre sizes'),
        'notes' => crm_clean_text($input['notes'] ?? '', 700, 'Notes'),
        'status' => 'New',
        'assignedTo' => '',
        'followUpAt' => null,
        'internalNotes' => [],
    ];

    crm_update_state(static function (array $state) use ($lead): array {
        array_unshift($state['leads'], $lead);
        crm_record_activity($state, 'enquiry_received', 'New enquiry from ' . $lead['name'], $lead['id']);
        return $state;
    });

    return $lead;
}

function crm_normalize_product(array $input, ?array $existing = null): array
{
    $name = crm_clean_text($input['name'] ?? '', 100, 'Style name');
    $style = crm_clean_text($input['style'] ?? '', 100, 'Style detail');
    $category = crm_clean_text($input['category'] ?? '', 40, 'Category');
    $summary = crm_clean_text($input['summary'] ?? '', 240, 'Description');
    $allowedImages = ['/media/slide-1.jpg', '/media/slide-2.jpg', '/media/slide-3.jpg', '/media/stance.jpg'];
    $image = $input['image'] ?? '';
    if ($name === '' || $style === '' || $category === '' || $summary === '') {
        throw new InvalidArgumentException('Complete the style name, category, detail, and description.');
    }
    $isUploadedImage = is_string($image) && preg_match('#^/media/catalogue/[a-f0-9]{32}\.(?:jpg|png|webp)$#D', $image) === 1;
    if (!is_string($image) || (!in_array($image, $allowedImages, true) && !$isUploadedImage)) {
        throw new InvalidArgumentException('Choose an approved Royal Motors image or upload a product photo.');
    }

    $sizes = $input['sizes'] ?? ['15', '16', '17', '18', '20', '21'];
    if (!is_array($sizes)) {
        throw new InvalidArgumentException('Wheel size options are invalid.');
    }
    $sizes = array_values(array_unique(array_filter(
        $sizes,
        static fn($size): bool => is_string($size) && in_array($size, ['15', '16', '17', '18', '20', '21'], true),
    )));

    $id = $existing['id'] ?? ('style-' . bin2hex(random_bytes(6)));
    $active = isset($input['active']) ? filter_var($input['active'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) : true;
    if ($active === null) {
        throw new InvalidArgumentException('Visibility setting is invalid.');
    }
    $startingPriceUsd = crm_normalize_price($input['startingPriceUsd'] ?? $existing['startingPriceUsd'] ?? null, 'USD');
    $startingPriceZwg = crm_normalize_price($input['startingPriceZwg'] ?? $existing['startingPriceZwg'] ?? null, 'ZWG');
    if ($existing === null && ($startingPriceUsd === null || $startingPriceZwg === null)) {
        throw new InvalidArgumentException('Enter a starting price in both USD and ZWG.');
    }
    $priceIsSample = filter_var(
        $input['priceIsSample'] ?? $existing['priceIsSample'] ?? true,
        FILTER_VALIDATE_BOOLEAN,
        FILTER_NULL_ON_FAILURE,
    );
    if ($priceIsSample === null) {
        throw new InvalidArgumentException('Sample-price setting is invalid.');
    }
    $stockStatus = $input['stockStatus'] ?? $existing['stockStatus'] ?? 'check-availability';
    if (!is_string($stockStatus) || !in_array($stockStatus, ['in-stock', 'out-of-stock', 'check-availability'], true)) {
        throw new InvalidArgumentException('Choose a valid stock status.');
    }
    $deliveryTime = crm_clean_text($input['deliveryTime'] ?? $existing['deliveryTime'] ?? 'Confirm with team', 80, 'Delivery time');
    if ($deliveryTime === '') {
        throw new InvalidArgumentException('Enter a delivery estimate or "Confirm with team".');
    }
    $alt = crm_clean_text($input['alt'] ?? $existing['alt'] ?? $name, 160, 'Photo description');
    $sku = crm_clean_text($input['sku'] ?? $existing['sku'] ?? '', 50, 'SKU');
    $supplier = crm_clean_text($input['supplier'] ?? $existing['supplier'] ?? '', 120, 'Supplier');
    $quantityValue = array_key_exists('quantityOnHand', $input)
        ? $input['quantityOnHand']
        : ($existing['quantityOnHand'] ?? null);
    $quantityOnHand = crm_normalize_count($quantityValue, 'Quantity on hand', true);
    $reorderLevel = crm_normalize_count($input['reorderLevel'] ?? $existing['reorderLevel'] ?? 0, 'Reorder level');
    if ($quantityOnHand !== null) {
        $stockStatus = $quantityOnHand > 0 ? 'in-stock' : 'out-of-stock';
    }

    return [
        'id' => $id,
        'name' => $name,
        'style' => $style,
        'category' => $category,
        'image' => $image,
        'alt' => $alt !== '' ? $alt : $name,
        'summary' => $summary,
        'sizes' => $sizes,
        'active' => $active,
        'stockStatus' => $stockStatus,
        'deliveryTime' => $deliveryTime,
        'sku' => $sku,
        'quantityOnHand' => $quantityOnHand,
        'supplier' => $supplier,
        'reorderLevel' => $reorderLevel,
        'startingPriceUsd' => $startingPriceUsd,
        'startingPriceZwg' => $startingPriceZwg,
        'priceIsSample' => $priceIsSample,
        'deletedAt' => $existing['deletedAt'] ?? null,
    ];
}

function crm_normalize_sale(array $input, array $state): array
{
    $leadId = crm_clean_text($input['leadId'] ?? '', 40, 'Enquiry');
    $lead = null;
    if ($leadId !== '') {
        foreach ($state['leads'] as $candidate) {
            if (($candidate['id'] ?? '') === $leadId) {
                $lead = $candidate;
                break;
            }
        }
        if ($lead === null) throw new InvalidArgumentException('Choose an existing enquiry or leave it unlinked.');
    }

    $customerName = crm_clean_text($input['customerName'] ?? $lead['name'] ?? '', 120, 'Customer name');
    $phone = crm_clean_text($input['phone'] ?? $lead['phone'] ?? '', 50, 'Phone number');
    if ($customerName === '' || $phone === '') {
        throw new InvalidArgumentException('Enter a customer name and phone number.');
    }

    $productId = crm_clean_text($input['productId'] ?? '', 80, 'Product');
    $product = null;
    if ($productId !== '') {
        foreach ($state['products'] as $candidate) {
            if (($candidate['id'] ?? '') === $productId) {
                $product = $candidate;
                break;
            }
        }
        if ($product === null) throw new InvalidArgumentException('Choose an existing catalogue product or leave it unlinked.');
        if (!empty($product['deletedAt'])) {
            throw new InvalidArgumentException('Restore this product before linking it to a new quote or order.');
        }
    }
    $itemDescription = crm_clean_text(
        $input['itemDescription'] ?? $product['name'] ?? '',
        240,
        'Item description',
    );
    $quantity = crm_normalize_count($input['quantity'] ?? 1, 'Quantity');
    if ($itemDescription === '' || $quantity < 1) {
        throw new InvalidArgumentException('Enter an item description and a quantity of at least one.');
    }

    $currency = $input['currency'] ?? 'USD';
    if (!is_string($currency) || !in_array($currency, ['USD', 'ZWG'], true)) {
        throw new InvalidArgumentException('Choose USD or ZWG for this quote/order.');
    }
    $total = crm_normalize_price($input['total'] ?? null, $currency);
    if ($total === null) throw new InvalidArgumentException('Enter a total greater than zero.');

    $type = $input['type'] ?? 'quote';
    if (!is_string($type) || !in_array($type, ['quote', 'order'], true)) {
        throw new InvalidArgumentException('Choose a valid sales record type.');
    }
    $status = $input['status'] ?? ($type === 'quote' ? 'draft' : 'open');
    $allowedStatuses = $type === 'quote'
        ? ['draft', 'sent', 'accepted', 'declined']
        : ['open', 'confirmed', 'cancelled'];
    if (!is_string($status) || !in_array($status, $allowedStatuses, true)) {
        throw new InvalidArgumentException('Choose a valid quote or order status.');
    }

    return [
        'id' => 'sale-' . bin2hex(random_bytes(8)),
        'type' => $type,
        'status' => $status,
        'createdAt' => gmdate('c'),
        'updatedAt' => gmdate('c'),
        'leadId' => $leadId !== '' ? $leadId : null,
        'customerName' => $customerName,
        'phone' => $phone,
        'productId' => $productId !== '' ? $productId : null,
        'itemDescription' => $itemDescription,
        'quantity' => $quantity,
        'currency' => $currency,
        'total' => $total,
        'payments' => [],
        'deliveryStatus' => 'pending',
        'trackingReference' => '',
        'deliveryNotes' => '',
        'inventoryDeducted' => false,
    ];
}

function crm_paid_total(array $sale): float
{
    return array_reduce(
        $sale['payments'] ?? [],
        static fn(float $total, array $payment): float => $total + (float)($payment['amount'] ?? 0),
        0.0,
    );
}

function crm_adjust_sale_inventory(array &$state, array &$sale, int $direction): void
{
    $productId = $sale['productId'] ?? null;
    if (!is_string($productId) || $productId === '') return;
    $found = false;
    foreach ($state['products'] as &$product) {
        if (($product['id'] ?? '') !== $productId) continue;
        $found = true;
        if ($product['quantityOnHand'] === null) {
            unset($product);
            return;
        }
        $quantity = (int)$sale['quantity'];
        if ($direction < 0) {
            if ($product['quantityOnHand'] < $quantity) {
                throw new InvalidArgumentException('There is not enough stock to confirm this order.');
            }
            $product['quantityOnHand'] -= $quantity;
            $sale['inventoryDeducted'] = true;
        } else {
            $product['quantityOnHand'] += $quantity;
            $sale['inventoryDeducted'] = false;
        }
        $product['stockStatus'] = $product['quantityOnHand'] > 0 ? 'in-stock' : 'out-of-stock';
        unset($product);
        break;
    }
    unset($product);
    if (!$found) throw new InvalidArgumentException('The linked catalogue product no longer exists.');
}

function crm_normalize_price(mixed $value, string $currency): ?float
{
    if ($value === null || $value === '') return null;
    if (!is_numeric($value)) {
        throw new InvalidArgumentException($currency . ' starting price must be a positive number.');
    }
    $amount = (float)$value;
    if (!is_finite($amount) || $amount <= 0 || $amount > 999999999) {
        throw new InvalidArgumentException($currency . ' starting price must be between 0.01 and 999,999,999.');
    }
    return round($amount, 2);
}

function crm_auth_config(): ?array
{
    $configPath = crm_storage_dir() . '/crm-config.json';
    if (!is_file($configPath)) {
        $seedPath = crm_storage_dir() . '/crm-config-seed.json';
        if (!is_file($seedPath)) return null;
        return crm_update_auth_config(static fn(array $config): array => $config);
    }

    return crm_read_auth_config($configPath);
}

function crm_read_auth_config(string $path): ?array
{
    $contents = file_get_contents($path);
    $config = is_string($contents) ? json_decode($contents, true) : null;
    if (
        !is_array($config) ||
        !filter_var($config['adminEmail'] ?? null, FILTER_VALIDATE_EMAIL) ||
        !is_string($config['passwordSalt'] ?? null) ||
        !preg_match('/^[a-f0-9]{32}$/', $config['passwordSalt']) ||
        !is_string($config['passwordHash'] ?? null) ||
        !preg_match('/^[a-f0-9]{64}$/', $config['passwordHash']) ||
        ($config['iterations'] ?? null) !== 310000 ||
        !is_string($config['mailFrom'] ?? 'no-reply@royalmotorszw.com') ||
        !filter_var($config['mailFrom'] ?? 'no-reply@royalmotorszw.com', FILTER_VALIDATE_EMAIL) ||
        !is_string($config['authVersion'] ?? 'legacy') ||
        !preg_match('/^(legacy|[a-f0-9]{64})$/', $config['authVersion'] ?? 'legacy')
    ) {
        return null;
    }
    $config['mailFrom'] = $config['mailFrom'] ?? 'no-reply@royalmotorszw.com';
    $config['authVersion'] = $config['authVersion'] ?? 'legacy';
    return $config;
}

function crm_update_auth_config(callable $update): array
{
    $directory = crm_storage_dir();
    $path = $directory . '/crm-config.json';
    $lock = fopen($directory . '/crm-config.lock', 'c');
    if ($lock === false) {
        throw new RuntimeException('CRM account settings are temporarily unavailable.');
    }

    try {
        if (!flock($lock, LOCK_EX)) {
            throw new RuntimeException('CRM account settings are temporarily unavailable.');
        }
        $readPath = is_file($path) ? $path : $directory . '/crm-config-seed.json';
        $config = is_file($readPath) ? crm_read_auth_config($readPath) : null;
        if ($config === null) {
            throw new RuntimeException('Secure CRM sign-in has not been configured.');
        }
        $updated = $update($config);
        $encoded = json_encode($updated, JSON_UNESCAPED_SLASHES);
        if (!is_string($encoded)) {
            throw new RuntimeException('CRM account settings could not be saved.');
        }
        $temporary = $path . '.' . bin2hex(random_bytes(8)) . '.tmp';
        $written = file_put_contents($temporary, $encoded . "\n", LOCK_EX);
        if ($written !== strlen($encoded) + 1) {
            if (is_file($temporary)) unlink($temporary);
            throw new RuntimeException('CRM account settings could not be saved.');
        }
        chmod($temporary, 0600);
        if (!rename($temporary, $path)) {
            if (is_file($temporary)) unlink($temporary);
            throw new RuntimeException('CRM account settings could not be saved.');
        }
        return $updated;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

function crm_update_password_reset_state(callable $update): array
{
    $path = crm_storage_dir() . '/password-reset-state.json';
    $handle = fopen($path, 'c+');
    if ($handle === false) {
        throw new RuntimeException('Password recovery is temporarily unavailable.');
    }
    chmod($path, 0600);

    try {
        if (!flock($handle, LOCK_EX)) {
            throw new RuntimeException('Password recovery is temporarily unavailable.');
        }
        rewind($handle);
        $contents = stream_get_contents($handle);
        $state = is_string($contents) && trim($contents) !== '' ? json_decode($contents, true) : [];
        if (!is_array($state)) {
            throw new RuntimeException('Password recovery data is unreadable. Contact the site administrator.');
        }
        $updated = $update($state);
        $encoded = json_encode($updated, JSON_UNESCAPED_SLASHES);
        if (!is_array($updated) || !is_string($encoded)) {
            throw new RuntimeException('Password recovery could not be completed.');
        }
        rewind($handle);
        if (!ftruncate($handle, 0) || fwrite($handle, $encoded) !== strlen($encoded) || !fflush($handle)) {
            throw new RuntimeException('Password recovery could not be completed.');
        }
        return $updated;
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}

function crm_login_allowed(string $ip): bool
{
    $path = crm_storage_dir() . '/login-attempts.json';
    $handle = fopen($path, 'c+');
    if ($handle === false) {
        throw new RuntimeException('Sign-in is temporarily unavailable.');
    }

    try {
        if (!flock($handle, LOCK_EX)) {
            throw new RuntimeException('Sign-in is temporarily unavailable.');
        }
        rewind($handle);
        $contents = stream_get_contents($handle);
        $attempts = is_string($contents) ? json_decode($contents, true) : null;
        if (!is_array($attempts)) $attempts = [];
        $key = hash('sha256', $ip);
        $now = time();
        $record = $attempts[$key] ?? ['count' => 0, 'started' => $now];
        if ($now - (int)$record['started'] > 900) {
            $record = ['count' => 0, 'started' => $now];
        }
        return (int)$record['count'] < 8;
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}

function crm_record_login_failure(string $ip): void
{
    $path = crm_storage_dir() . '/login-attempts.json';
    $handle = fopen($path, 'c+');
    if ($handle === false) {
        throw new RuntimeException('Sign-in is temporarily unavailable.');
    }

    try {
        if (!flock($handle, LOCK_EX)) {
            throw new RuntimeException('Sign-in is temporarily unavailable.');
        }
        rewind($handle);
        $contents = stream_get_contents($handle);
        $attempts = is_string($contents) ? json_decode($contents, true) : null;
        if (!is_array($attempts)) $attempts = [];
        $key = hash('sha256', $ip);
        $now = time();
        $record = $attempts[$key] ?? ['count' => 0, 'started' => $now];
        if ($now - (int)$record['started'] > 900) {
            $record = ['count' => 0, 'started' => $now];
        }
        $record['count'] = (int)$record['count'] + 1;
        $attempts[$key] = $record;
        $attempts = array_slice($attempts, -500, null, true);
        $encoded = json_encode($attempts);
        if (!is_string($encoded)) throw new RuntimeException('Sign-in is temporarily unavailable.');
        rewind($handle);
        if (!ftruncate($handle, 0) || fwrite($handle, $encoded) !== strlen($encoded) || !fflush($handle)) {
            throw new RuntimeException('Sign-in is temporarily unavailable.');
        }
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}
