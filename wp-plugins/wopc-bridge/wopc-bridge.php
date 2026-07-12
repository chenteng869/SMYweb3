<?php
/**
 * Plugin Name: WOPC API Bridge
 * Description: Connects WordPress to SMYweb3.0 API for user sync, products, orders
 * Version: 1.0.0
 */

// 商品同步 cron（每30分钟）
register_cron_job('wopc_sync_products', 'half_hourly');

// 用户同步（WP注册→API注册）
add_action('user_register', function($user_id) {
    $user = get_userdata($user_id);
    wp_remote_post(API_BASE . '/auth/register', [
        'body' => json_encode([
            'username' => $user->user_login,
            'email' => $user->user_email,
            'password' => '', // 需单独设置
        ]),
    ]);
});
