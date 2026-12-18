'use strict';

// スマートフォン版のスライドメニュー制御。PC版のナビゲーション処理には干渉しない。
document.addEventListener('DOMContentLoaded', () => {
    const menu = document.getElementById('navi-area');
    const openButton = document.getElementById('mobile-menu-button');
    const overlay = document.getElementById('mobile-menu-overlay');

    if (!menu || !openButton || !overlay) return;

    function setMenuOpen(open) {
        menu.classList.toggle('is-open', open);
        overlay.hidden = !open;
        document.body.classList.toggle('mobile-menu-open', open);
        openButton.setAttribute('aria-expanded', String(open));
        openButton.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    }

    openButton.addEventListener('click', () => {
        setMenuOpen(!menu.classList.contains('is-open'));
    });

    overlay.addEventListener('click', () => setMenuOpen(false));

    menu.addEventListener('click', event => {
        if (event.target.closest('a[target="article-frame"]')) {
            setMenuOpen(false);
        }
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && menu.classList.contains('is-open')) {
            setMenuOpen(false);
            openButton.focus();
        }
    });

    // 画面をPC幅へ戻した場合、モバイル用の開閉状態を解除する。
    window.addEventListener('resize', () => {
        if (window.matchMedia('(min-width: 769px)').matches) {
            setMenuOpen(false);
        }
    });
});
