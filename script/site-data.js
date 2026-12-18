'use strict';

/*
 * サイト内データの読み込みを一元管理する。
 * 記事一覧と仮想ディレクトリ定義を一度だけ取得し、
 * nav.js と terminal.js で共有する。
 */
window.AkagiSiteData = (() => {
    const categoryFiles = Object.freeze({
        about: './data/about.json',
        note: './data/note.json',
        projects: './data/projects.json'
    });

    const filesystemUrl = './data/upload.json';
    let cachePromise = null;

    async function fetchJson(url) {
        const response = await fetch(url, {
            method: 'GET',
            credentials: 'same-origin'
        });

        if (!response.ok) {
            throw new Error(`${url}: HTTP ${response.status}`);
        }

        return response.json();
    }

    async function load() {
        if (!cachePromise) {
            cachePromise = Promise.all([
                ...Object.entries(categoryFiles).map(async ([category, url]) => {
                    const data = await fetchJson(url);

                    if (!Array.isArray(data)) {
                        throw new TypeError(`${url}: JSON root must be an array`);
                    }

                    return [category, data];
                }),
                fetchJson(filesystemUrl).then(filesystem => ['filesystem', filesystem])
            ]).then(entries => Object.fromEntries(entries))
             .catch(error => {
                 cachePromise = null;
                 throw error;
             });
        }

        return cachePromise;
    }

    return Object.freeze({ load });
})();
