'use strict';

document.addEventListener('DOMContentLoaded', async () => {
    const terminalElement = document.getElementById('terminal');
    const articleFrame = document.getElementById('article-iframe');

    if (!terminalElement || !window.jQuery || !jQuery.fn.terminal) {
        console.error('jQuery Terminal の読み込みに失敗しました。');
        if (terminalElement) {
            terminalElement.textContent = 'TERMINAL MODULE ERROR';
        }
        return;
    }

    let categories = {};
    let filesystem = {};
    let currentDirectory = '/upload';

    const siteBase = new URL('./', document.baseURI);
    let directories = new Set(['/']);
    let categoryNames = new Set();

    function print(term, value = '') {
        // JSON由来の文字列もフォーマッターでHTML解釈させない
        term.echo(String(value), { formatters: false });
    }

    function tokenize(input) {
        const tokens = [];
        const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
        let match;

        while ((match = pattern.exec(input)) !== null) {
            tokens.push(match[1] ?? match[2] ?? match[3]);
        }

        return tokens;
    }

    function resolveDirectory(input) {
        if (typeof input !== 'string' || input.includes('\\')) {
            return null;
        }

        const parts = input.startsWith('/')
            ? []
            : currentDirectory.split('/').filter(Boolean);

        for (const part of input.split('/')) {
            if (!part || part === '.') continue;

            if (part === '..') {
                parts.pop();
                continue;
            }

            // 仮想ディレクトリ名以外は受け付けない
            if (!/^[a-zA-Z0-9_-]+$/.test(part)) {
                return null;
            }

            parts.push(part);
        }

        const result = '/' + parts.join('/');
        return directories.has(result) ? result : null;
    }

    function currentCategory() {
        const parts = currentDirectory.split('/').filter(Boolean);
        const last = parts.at(-1);
        return categoryNames.has(last) ? last : null;
    }

    function articleFileName(article) {
        try {
            return new URL(article.file, siteBase).pathname.split('/').pop();
        } catch {
            return '';
        }
    }

    function findArticle(query, category = currentCategory()) {
        const search = String(query).toLocaleLowerCase();

        const pool = category
            ? (categories[category] || []).map(article => ({ category, article }))
            : Object.entries(categories).flatMap(([name, list]) =>
                list.map(article => ({ category: name, article }))
            );

        const exact = pool.filter(({ article }) =>
            String(article.title ?? '').toLocaleLowerCase() === search ||
            articleFileName(article).toLocaleLowerCase() === search
        );

        if (exact.length === 1) return exact[0];

        // 同名候補が複数ある場合は曖昧なまま開かない
        if (exact.length > 1) return null;

        const partial = pool.filter(({ article }) =>
            String(article.title ?? '').toLocaleLowerCase().includes(search)
        );

        return partial.length === 1 ? partial[0] : null;
    }

    function listDirectory(term, path) {
        const entries = filesystem[path];

        if (Array.isArray(entries)) {
            for (const entry of entries) {
                const suffix = entry.type === 'directory' ? '/' : '';
                print(term, `${entry.name}${suffix}`);
            }
            return;
        }

        const category = path.split('/').at(-1);
        const articles = categories[category];

        if (!Array.isArray(articles)) {
            term.error('ディレクトリ定義がありません。');
            return;
        }

        if (articles.length === 0) {
            print(term, '(empty)');
            return;
        }

        for (const article of articles) {
            print(term, `${article.title ?? '無題'}  [${article.file ?? 'no file'}]`);
        }
    }

    function safeArticleUrl(file) {
        if (typeof file !== 'string' || file.length === 0) return null;

        let url;
        try {
            url = new URL(file, siteBase);
        } catch {
            return null;
        }

        if (url.origin !== siteBase.origin) return null;
        if (url.username || url.password || url.search || url.hash) return null;

        const allowedUploadPath = url.pathname.startsWith(
            new URL('upload/', siteBase).pathname
        );
        if (!allowedUploadPath) return null;

        return url;
    }

    async function openArticle(term, article) {
        const url = safeArticleUrl(article.file);

        if (!url) {
            term.error('拒否: 許可されていない記事パスです。');
            return;
        }

        try {
            const response = await fetch(url.href, {
                method: 'GET',
                credentials: 'same-origin',
                redirect: 'error'
            });

            const exists = response.ok;
            if (response.body) {
                await response.body.cancel();
            }

            if (!exists) {
                term.error(`記事が見つかりません: HTTP ${response.status}`);
                articleFrame.src = new URL('upload/error.html', siteBase).href;
                return;
            }

            articleFrame.src = url.href;
            print(term, `DISPLAY: ${article.title}`);
        } catch (error) {
            console.error('記事を開けませんでした:', error);
            term.error('記事を取得できませんでした。URLまたは通信状態を確認してください。');
            articleFrame.src = new URL('upload/error.html', siteBase).href;
        }
    }

    const commands = {
        help: {
            usage: 'help',
            description: 'コマンド一覧を表示',
            run(term) {
                print(term, 'AKAGI STUDIO VIRTUAL TERMINAL');
                print(term, '----------------------------------------');
                for (const [name, command] of Object.entries(commands)) {
                    print(term, `${name.padEnd(10)} ${command.usage.padEnd(24)} ${command.description}`);
                }
                print(term, '');
                print(term, `引数に空白がある場合は "..." または '...' で囲んでください。`);
            }
        },

        clear: {
            usage: 'clear',
            description: '画面を消去',
            run(term) {
                term.clear();
            }
        },

        pwd: {
            usage: 'pwd',
            description: '現在の仮想ディレクトリを表示',
            run(term) {
                print(term, currentDirectory);
            }
        },

        ls: {
            usage: 'ls [path]',
            description: '仮想ディレクトリの内容を表示',
            run(term, args) {
                const path = args[0] ? resolveDirectory(args[0]) : currentDirectory;
                if (!path) {
                    term.error('そのディレクトリは存在しません。');
                    return;
                }
                listDirectory(term, path);
            }
        },

        cd: {
            usage: 'cd <directory>',
            description: '仮想ディレクトリを移動',
            run(term, args) {
                if (!args[0]) {
                    currentDirectory = '/upload';
                    print(term, currentDirectory);
                    return;
                }

                const path = resolveDirectory(args[0]);
                if (!path) {
                    term.error('そのディレクトリは存在しません。');
                    return;
                }

                currentDirectory = path;
                term.set_prompt(`${currentDirectory} $ `);
                print(term, currentDirectory);
            }
        },

        cat: {
            usage: 'cat <article>',
            description: '記事のメタデータを表示',
            run(term, args) {
                if (!args.length) {
                    term.error('使い方: cat <article title or filename>');
                    return;
                }

                const found = findArticle(args.join(' '));
                if (!found) {
                    term.error('記事が見つからないか、候補が複数あります。カテゴリ内で検索してください。');
                    return;
                }

                const { category, article } = found;
                print(term, `TITLE: ${article.title ?? '無題'}`);
                print(term, `CATEGORY: ${category}`);
                print(term, `DATE: ${article.date ?? '未設定'}`);
                print(term, `FILE: ${article.file ?? '未設定'}`);
            }
        },

        open: {
            usage: 'open <article>',
            description: '記事をDISPLAYエリアに表示',
            async run(term, args) {
                if (!args.length) {
                    term.error('使い方: open <article title or filename>');
                    return;
                }

                const query = args.join(' ');
                if (query === 'home' || query === 'home.html') {
                    const homeEntry = (filesystem['/upload'] || [])
                        .find(entry => entry.name === 'home.html' && entry.type === 'file');

                    if (!homeEntry) {
                        term.error('home.html の定義がありません。');
                        return;
                    }

                    await openArticle(term, {
                        title: 'HOME',
                        file: homeEntry.file
                    });
                    return;
                }

                const found = findArticle(query);
                if (!found) {
                    term.error('記事が見つからないか、候補が複数あります。');
                    return;
                }

                await openArticle(term, found.article);
            }
        },

        search: {
            usage: 'search <keyword>',
            description: '全カテゴリの記事タイトルを検索',
            run(term, args) {
                const keyword = args.join(' ').trim().toLocaleLowerCase();
                if (!keyword) {
                    term.error('使い方: search <keyword>');
                    return;
                }

                let count = 0;
                for (const [category, articles] of Object.entries(categories)) {
                    for (const article of articles) {
                        if (String(article.title ?? '').toLocaleLowerCase().includes(keyword)) {
                            print(term, `[${category}] ${article.title}  (${article.file})`);
                            count++;
                        }
                    }
                }

                if (count === 0) print(term, '該当する記事はありません。');
            }
        },

        whoami: {
            usage: 'whoami',
            description: '現在の利用者を表示',
            run(term) {
                print(term, 'guest');
            }
        },

        date: {
            usage: 'date',
            description: '現在日時を表示',
            run(term) {
                print(term, new Date().toLocaleString('ja-JP'));
            }
        },

        version: {
            usage: 'version',
            description: 'ターミナルのバージョンを表示',
            run(term) {
                print(term, 'AKAGI STUDIO TERMINAL 1.0.0');
                print(term, 'jQuery Terminal 2.48.2');
            }
        },

        echo: {
            usage: 'echo <text>',
            description: '文字列を表示',
            run(term, args) {
                print(term, args.join(' '));
            }
        }
    };

    try {
        const data = await window.AkagiSiteData.load();
        categories = Object.fromEntries(
            Object.entries(data).filter(([key]) => key !== 'filesystem')
        );
        filesystem = data.filesystem;

        if (!filesystem || typeof filesystem !== 'object' || Array.isArray(filesystem)) {
            throw new TypeError('data/upload.json の形式が不正です。');
        }

        categoryNames = new Set(Object.keys(categories));
        directories = new Set([
            ...Object.keys(filesystem),
            ...[...categoryNames].map(name => `/upload/${name}`)
        ]);
    } catch (error) {
        console.error('ターミナル用データの読み込みに失敗しました:', error);
        categories = {};
        filesystem = {};
        categoryNames = new Set();
        directories = new Set(['/']);
    }

    $('#terminal').terminal((input, term) => {
        const tokens = tokenize(input.trim());
        if (tokens.length === 0) return;

        const name = tokens.shift().toLowerCase();
        const command = commands[name];

        if (!command) {
            print(term, `command not found: ${name}`);
            return;
        }

        try {
            return command.run(term, tokens);
        } catch (error) {
            console.error(`コマンド ${name} の実行中にエラーが発生しました:`, error);
            term.error('コマンドの実行中にエラーが発生しました。');
        }
    }, {
        greetings: 'AKAGI STUDIO SYSTEM\nType "help" to see available commands.',
        prompt: '/upload $ ',
        name: 'akagi-studio-terminal',
        height: '100%',
        width: '100%',
        checkArity: false,
        history: false,
        clear: false,
        exit: false,
        outputLimit: 500,
        completion: Object.keys(commands),
        onInit(term) {
            print(term, 'Virtual filesystem initialized.');
            print(term, 'This terminal does not execute operating-system commands.');
        }
    });
});
