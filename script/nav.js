'use strict';

document.addEventListener('DOMContentLoaded', async () => {
    const nav = document.querySelector('#navi-area');
    const siteBase = new URL('./', document.baseURI);

    nav.addEventListener('click', event => {
        const heading = event.target.closest('.submenu h3');

        if (!heading || heading.closest('#home_button')) {
            return;
        }

        const list = heading.nextElementSibling;
        if (list && list.matches('ul')) {
            list.classList.toggle('hidden');
        }
    });

    function safeArticleHref(file) {
        if (typeof file !== 'string' || !file) return null;

        try {
            const url = new URL(file, siteBase);
            const uploadPath = new URL('upload/', siteBase).pathname;

            if (url.origin !== siteBase.origin) return null;
            if (url.username || url.password || url.search || url.hash) return null;
            if (!url.pathname.startsWith(uploadPath)) {
                return null;
            }

            return url.href;
        } catch {
            return null;
        }
    }

    async function displayArticle(file) {
        const frame = document.getElementById('article-iframe');
        const errorUrl = new URL('upload/error.html', siteBase).href;
        const url = safeArticleHref(file);

        if (!url) {
            frame.src = errorUrl;
            return;
        }

        try {
            const response = await fetch(url, {
                method: 'GET',
                credentials: 'same-origin',
                redirect: 'error'
            });

            const exists = response.ok;
            if (response.body) await response.body.cancel();

            frame.src = exists ? url : errorUrl;
        } catch (error) {
            console.error('記事を開けませんでした:', error);
            frame.src = errorUrl;
        }
    }

    // 記事リンクとHOMEリンクは、存在確認後にiframeへ表示する。
    nav.addEventListener('click', event => {
        const link = event.target.closest('a[target="article-frame"]');
        if (!link) return;

        event.preventDefault();
        displayArticle(link.getAttribute('href'));
    });

    try {
        const data = await window.AkagiSiteData.load();

        for (const [category, articles] of Object.entries(data)) {
            if (category === 'filesystem') continue;

            const list = document.getElementById(`${category}_list`);
            if (!list) continue;

            const fragment = document.createDocumentFragment();

            for (const article of articles) {
                const li = document.createElement('li');
                const href = safeArticleHref(article.file);

                if (href) {
                    const link = document.createElement('a');
                    link.textContent = String(article.title ?? '無題');
                    link.href = href;
                    link.target = 'article-frame';
                    li.appendChild(link);
                } else {
                    li.textContent = `${String(article.title ?? '無題')} (invalid path)`;
                }

                fragment.appendChild(li);
            }

            list.replaceChildren(fragment);
        }
    } catch (error) {
        console.error('記事一覧の読み込みに失敗しました:', error);

        for (const category of ['about', 'note', 'projects']) {
            const list = document.getElementById(`${category}_list`);
            if (list) {
                const li = document.createElement('li');
                li.textContent = '記事一覧を読み込めませんでした';
                list.replaceChildren(li);
            }
        }
    }
});
