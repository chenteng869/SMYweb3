<?php
// WOPC 商品缓存服务
// 从 API 拉取商品数据，缓存到 WP transient（默认1小时）
add_action('init', function() {
    $products = get_transient('wopc_products_cache');
    if ($products === false) {
        $response = wp_remote_get(API_BASE . '/products', ['timeout' => 10]);
        if (!is_wp_error($response)) {
            $products = json_decode(wp_remote_retrieve_body($response), true);
            set_transient('wopc_products_cache', $products, HOUR_IN_SECONDS);
        }
    }
});

// 健康检查端点
add_action('wp_ajax_wopc_health', function() {
    wp_send_json_success(['status' => 'ok', 'timestamp' => time()]);
});
