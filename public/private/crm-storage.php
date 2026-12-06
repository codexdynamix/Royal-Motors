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
    return ['leads' => [], 'products' => crm_default_products()];
}

function crm_upgrade_catalogue_products(array $state): array
{
    if (!is_array($state['products'] ?? null)) {
        throw new RuntimeException('CRM catalogue data is unreadable. Contact the site administrator.');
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
        foreach (['startingPriceUsd', 'startingPriceZwg', 'priceIsSample', 'stockStatus', 'deliveryTime'] as $field) {
            if (!array_key_exists($field, $product)) {
                $fallback = match ($field) {
                    'priceIsSample' => true,
                    'stockStatus' => 'check-availability',
                    'deliveryTime' => 'Confirm with team',
                    default => null,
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
        $state['products'][$index] = $product;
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
        return crm_upgrade_catalogue_products($state);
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
        $state = crm_upgrade_catalogue_products($state);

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
    ];

    crm_update_state(static function (array $state) use ($lead): array {
        array_unshift($state['leads'], $lead);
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
        'startingPriceUsd' => $startingPriceUsd,
        'startingPriceZwg' => $startingPriceZwg,
        'priceIsSample' => $priceIsSample,
    ];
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
        return null;
    }
    $contents = file_get_contents($configPath);
    $config = is_string($contents) ? json_decode($contents, true) : null;
    if (
        !is_array($config) ||
        !filter_var($config['adminEmail'] ?? null, FILTER_VALIDATE_EMAIL) ||
        !is_string($config['passwordSalt'] ?? null) ||
        !preg_match('/^[a-f0-9]{32}$/', $config['passwordSalt']) ||
        !is_string($config['passwordHash'] ?? null) ||
        !preg_match('/^[a-f0-9]{64}$/', $config['passwordHash']) ||
        ($config['iterations'] ?? null) !== 310000
    ) {
        return null;
    }
    return $config;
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
