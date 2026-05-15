<?php
// ============================================================
// php/api.php — Products, Search, Filter, Cart, Checkout
// ============================================================

session_start();
require_once 'db.php';

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Read JSON body for POST requests
$input  = json_decode(file_get_contents('php://input'), true) ?? [];
// Merge GET params (for simple GET requests)
$action = $input['action'] ?? $_GET['action'] ?? '';

switch ($action) {
    case 'products':    getProducts($pdo);          break;
    case 'product':     getProduct($pdo);           break;
    case 'categories':  getCategories($pdo);        break;
    case 'cart_add':    cartAdd($pdo, $input);      break;
    case 'cart_get':    cartGet($pdo);              break;
    case 'cart_update': cartUpdate($pdo, $input);   break;
    case 'cart_remove': cartRemove($pdo, $input);   break;
    case 'checkout':    checkout($pdo, $input);     break;
    case 'get_order':   getOrder($pdo);             break;
    default:
        echo json_encode(['success' => false, 'message' => 'Unknown action: ' . $action]);
}

// ============================================================
// Helper: convert category slug to ID
// ============================================================
function getCategoryIdFromSlug($pdo, $slug) {
    if ($slug === 'all' || empty($slug)) {
        return 0;
    }
    $stmt = $pdo->prepare("SELECT id FROM categories WHERE slug = ?");
    $stmt->execute([$slug]);
    $cat = $stmt->fetch();
    return $cat ? $cat['id'] : 0;
}

// ============================================================
// GET PRODUCTS
// ============================================================
function getProducts($pdo) {
    $category_slug = $_GET['category'] ?? 'all';
    $category_id = getCategoryIdFromSlug($pdo, $category_slug);
    $search      = trim($_GET['search']      ?? '');
    $max_price   = floatval($_GET['max_price'] ?? 0);
    $in_stock    = intval($_GET['in_stock'] ?? 0);
    $sort        = $_GET['sort'] ?? 'newest';
    $page        = max(1, intval($_GET['page'] ?? 1));
    $items_per_page = 12;
    
    $offset = ($page - 1) * $items_per_page;
    
    $sql = "SELECT p.*, c.name AS category_name 
            FROM products p 
            JOIN categories c ON p.category_id = c.id 
            WHERE 1=1";
    $params = [];
    
    if (!empty($search)) {
        $sql     .= " AND (p.name LIKE ? OR p.description LIKE ? OR p.brand LIKE ?)";
        $keyword  = "%{$search}%";
        $params   = array_merge($params, [$keyword, $keyword, $keyword]);
    }
    
    if ($category_id > 0) {
        $sql    .= " AND p.category_id = ?";
        $params[] = $category_id;
    }
    
    if ($max_price > 0) {
        $sql    .= " AND p.price <= ?";
        $params[] = $max_price;
    }
    
    if ($in_stock == 1) {
        $sql    .= " AND p.stock > 0";
    }
    
    switch ($sort) {
        case 'price_asc':  $sql .= " ORDER BY p.price ASC";       break;
        case 'price_desc': $sql .= " ORDER BY p.price DESC";      break;
        case 'name_asc':   $sql .= " ORDER BY p.name ASC";        break;
        default:           $sql .= " ORDER BY p.created_at DESC"; break;
    }
    
    $countSql = str_replace(
        "SELECT p.*, c.name AS category_name",
        "SELECT COUNT(*) as total",
        $sql
    );
    $stmt = $pdo->prepare($countSql);
    $stmt->execute($params);
    $totalItems = $stmt->fetch()['total'];
    $totalPages = ceil($totalItems / $items_per_page);
    
    $sql .= " LIMIT ? OFFSET ?";
    $params[] = $items_per_page;
    $params[] = $offset;
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $products = $stmt->fetchAll();
    
    echo json_encode([
        'success'  => true,
        'products' => $products,
        'total'    => $totalItems,
        'pages'    => $totalPages,
        'current_page' => $page
    ]);
}

// ============================================================
// GET SINGLE PRODUCT
// ============================================================
function getProduct($pdo) {
    $id = intval($_GET['id'] ?? 0);
    if ($id <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid product ID']);
        return;
    }

    $stmt = $pdo->prepare(
        "SELECT p.*, c.name AS category_name 
         FROM products p 
         JOIN categories c ON p.category_id = c.id 
         WHERE p.id = ?"
    );
    $stmt->execute([$id]);
    $product = $stmt->fetch();

    if (!$product) {
        echo json_encode(['success' => false, 'message' => 'Product not found']);
        return;
    }

    echo json_encode(['success' => true, 'product' => $product]);
}

// ============================================================
// GET CATEGORIES
// ============================================================
function getCategories($pdo) {
    $stmt = $pdo->query("SELECT * FROM categories ORDER BY name");
    echo json_encode(['success' => true, 'categories' => $stmt->fetchAll()]);
}

// ============================================================
// CART — ADD ITEM
// ============================================================
function cartAdd($pdo, $data) {
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(['success' => false, 'message' => 'Please log in to add items to cart']);
        return;
    }

    $user_id    = $_SESSION['user_id'];
    $product_id = intval($data['product_id'] ?? 0);
    $quantity   = intval($data['quantity']   ?? 1);

    if ($product_id <= 0 || $quantity <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid product or quantity']);
        return;
    }

    $stmt = $pdo->prepare("SELECT stock FROM products WHERE id = ?");
    $stmt->execute([$product_id]);
    $product = $stmt->fetch();

    if (!$product) {
        echo json_encode(['success' => false, 'message' => 'Product not found']);
        return;
    }
    if ($product['stock'] < $quantity) {
        echo json_encode(['success' => false, 'message' => 'Not enough stock available']);
        return;
    }

    $stmt = $pdo->prepare(
        "INSERT INTO cart (user_id, product_id, quantity) 
         VALUES (?, ?, ?) 
         ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)"
    );
    $stmt->execute([$user_id, $product_id, $quantity]);

    echo json_encode(['success' => true, 'message' => 'Added to cart!']);
}

// ============================================================
// CART — GET ITEMS
// ============================================================
function cartGet($pdo) {
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(['success' => true, 'cart' => [], 'total' => 0]);
        return;
    }

    $user_id = $_SESSION['user_id'];

    $stmt = $pdo->prepare(
        "SELECT c.id AS cart_id, c.quantity, 
                p.id AS product_id, p.name, p.price, p.image, p.stock
         FROM cart c 
         JOIN products p ON c.product_id = p.id 
         WHERE c.user_id = ?"
    );
    $stmt->execute([$user_id]);
    $items = $stmt->fetchAll();

    $total = 0;
    foreach ($items as &$item) {
        $item['subtotal'] = $item['price'] * $item['quantity'];
        $total += $item['subtotal'];
    }

    echo json_encode(['success' => true, 'cart' => $items, 'total' => round($total, 2)]);
}

// ============================================================
// CART — UPDATE QUANTITY
// ============================================================
function cartUpdate($pdo, $data) {
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(['success' => false, 'message' => 'Not logged in']);
        return;
    }

    $cart_id  = intval($data['cart_id']  ?? 0);
    $quantity = intval($data['quantity'] ?? 0);

    if ($quantity <= 0) {
        $stmt = $pdo->prepare("DELETE FROM cart WHERE id = ? AND user_id = ?");
        $stmt->execute([$cart_id, $_SESSION['user_id']]);
    } else {
        $stmt = $pdo->prepare("UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?");
        $stmt->execute([$quantity, $cart_id, $_SESSION['user_id']]);
    }

    echo json_encode(['success' => true]);
}

// ============================================================
// CART — REMOVE ITEM
// ============================================================
function cartRemove($pdo, $data) {
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(['success' => false, 'message' => 'Not logged in']);
        return;
    }

    $cart_id = intval($data['cart_id'] ?? 0);
    $stmt = $pdo->prepare("DELETE FROM cart WHERE id = ? AND user_id = ?");
    $stmt->execute([$cart_id, $_SESSION['user_id']]);

    echo json_encode(['success' => true, 'message' => 'Item removed']);
}

// ============================================================
// CHECKOUT — Place the order
// ============================================================
function checkout($pdo, $data) {
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(['success' => false, 'message' => 'Please log in to checkout']);
        return;
    }

    $user_id = $_SESSION['user_id'];
    $shipping_address = $data['shipping_address'] ?? '';
    $fullname = $data['fullname'] ?? '';
    $phone = $data['phone'] ?? '';

    if (empty($shipping_address)) {
        echo json_encode(['success' => false, 'message' => 'Shipping address required']);
        return;
    }

    $stmt = $pdo->prepare(
        "SELECT c.product_id, c.quantity, p.price, p.stock, p.name
         FROM cart c 
         JOIN products p ON c.product_id = p.id 
         WHERE c.user_id = ?"
    );
    $stmt->execute([$user_id]);
    $cartItems = $stmt->fetchAll();

    if (empty($cartItems)) {
        echo json_encode(['success' => false, 'message' => 'Your cart is empty']);
        return;
    }

    foreach ($cartItems as $item) {
        if ($item['stock'] < $item['quantity']) {
            echo json_encode([
                'success' => false,
                'message' => "Sorry, '{$item['name']}' only has {$item['stock']} left in stock"
            ]);
            return;
        }
    }

    $total = 0;
    foreach ($cartItems as $item) {
        $total += $item['price'] * $item['quantity'];
    }

    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare(
            "INSERT INTO orders (user_id, total_price, status, shipping_address, shipping_name, shipping_phone) 
             VALUES (?, ?, 'pending', ?, ?, ?)"
        );
        $stmt->execute([$user_id, round($total, 2), $shipping_address, $fullname, $phone]);
        $order_id = $pdo->lastInsertId();

        foreach ($cartItems as $item) {
            $stmt = $pdo->prepare("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)");
            $stmt->execute([$order_id, $item['product_id'], $item['quantity'], $item['price']]);

            $stmt = $pdo->prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
            $stmt->execute([$item['quantity'], $item['product_id']]);
        }

        $stmt = $pdo->prepare("DELETE FROM cart WHERE user_id = ?");
        $stmt->execute([$user_id]);

        $pdo->commit();

        echo json_encode([
            'success'  => true,
            'message'  => 'Order placed successfully!',
            'order_id' => $order_id,
            'total'    => round($total, 2)
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        echo json_encode(['success' => false, 'message' => 'Checkout failed: ' . $e->getMessage()]);
    }
}

// ============================================================
// GET ORDER — Retrieve order details for facture
// ============================================================
function getOrder($pdo) {
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(['success' => false, 'message' => 'Not logged in']);
        return;
    }

    $order_id = intval($_GET['order_id'] ?? 0);
    $user_id = $_SESSION['user_id'];

    $stmt = $pdo->prepare("SELECT * FROM orders WHERE id = ? AND user_id = ?");
    $stmt->execute([$order_id, $user_id]);
    $order = $stmt->fetch();

    if (!$order) {
        echo json_encode(['success' => false, 'message' => 'Order not found']);
        return;
    }

    $stmt = $pdo->prepare(
        "SELECT oi.*, p.name 
         FROM order_items oi 
         JOIN products p ON oi.product_id = p.id 
         WHERE oi.order_id = ?"
    );
    $stmt->execute([$order_id]);
    $items = $stmt->fetchAll();

    echo json_encode([
        'success' => true,
        'order' => $order,
        'items' => $items
    ]);
}
?>