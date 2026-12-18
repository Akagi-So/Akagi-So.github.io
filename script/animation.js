'use strict';

// 画像が正常に読み込めた場合だけ案内文を隠す。
// complete の確認により、キャッシュ済み画像にも対応する。
document.addEventListener('DOMContentLoaded', () => {
    const image = document.getElementById('studio-animation');
    const fallback = document.getElementById('animation-fallback');

    if (!image || !fallback) return;

    const showFallback = () => {
        fallback.hidden = false;
        image.hidden = true;
    };

    const hideFallback = () => {
        image.hidden = false;
        fallback.hidden = true;
    };

    image.addEventListener('load', hideFallback, { once: true });
    image.addEventListener('error', showFallback, { once: true });

    if (image.complete) {
        if (image.naturalWidth > 0) {
            hideFallback();
        } else {
            showFallback();
        }
    }
});
