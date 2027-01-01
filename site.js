// The menu on a narrow screen, and the search. Without this script the guide is all there, with its menu open.
(() => {
    const up = document.currentScript.dataset.up;
    const $ = (selector) => document.querySelector(selector);

    // ---------------------------------------------------------------- the menu
    const menu = $('#menu');
    const opener = $('.open');
    const show = (on) => {
        menu.classList.toggle('shown', on);
        opener.setAttribute('aria-expanded', on);
    };
    opener.hidden = false;
    show(false);
    opener.addEventListener('click', () => show(!menu.classList.contains('shown')));
    menu.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });

    // ---------------------------------------------------------------- the search
    const box = $('#search');
    const list = $('#found');
    const MOST = 8;
    let index;
    let hits = [];
    let at = 0;
    $('.search').hidden = false;

    const fold = (text) => text.replace(/’/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

    const load = () => {
        if (index || $('script[data-index]')) return;
        const script = document.createElement('script');
        script.dataset.index = '';
        script.src = `${up}search-index.js`;
        script.onload = () => {
            index = window.guideIndex.map((s) => ({ ...s, page: fold(s.p), head: fold(s.h), keys: fold(s.k), text: fold(s.t) }));
            look();
        };
        document.head.append(script);
    };

    /** The start of a word counts more than its middle, a title more than the text. */
    const points = (text, word, much) => {
        const i = text.indexOf(word);
        if (i < 0) return 0;
        return new RegExp(`(^|[^a-z0-9])${word.replace(/[^a-z0-9]/g, '\\$&')}`).test(text) ? much : word.length > 3 ? much / 4 : 0;
    };

    const score = (s, words) => {
        let sum = 0;
        for (const word of words) {
            const one = (s.h ? 0 : points(s.page, word, 40)) + points(s.head, word, 30) + points(s.keys, word, 8) + points(s.text, word, 6) + (s.h ? points(s.page, word, 5) : 0);
            if (!one) return 0;
            sum += one;
        }
        return sum + (words.length > 1 && s.text.includes(words.join(' ')) ? 15 : 0);
    };

    const mark = (text, words) => {
        let out = escape(text);
        for (const word of words) out = out.replace(new RegExp(`(^|[^a-z0-9&])(${word.replace(/[^a-z0-9]/gi, '\\$&')})(?![^<]*>)`, 'gi'), '$1<mark>$2</mark>');
        return out;
    };

    const around = (s, words) => {
        const first = Math.min(...words.map((w) => s.text.indexOf(w)).filter((i) => i >= 0), Infinity);
        const from = first === Infinity || first < 60 ? 0 : s.t.lastIndexOf(' ', first - 40) + 1;
        const to = s.t.length > from + 130 ? s.t.lastIndexOf(' ', from + 130) : s.t.length;
        return `${from ? '… ' : ''}${s.t.slice(from, to)}${to < s.t.length ? ' …' : ''}`;
    };

    const choose = (i) => {
        at = i;
        [...list.children].forEach((li, n) => li.setAttribute('aria-selected', n === i));
        box.setAttribute('aria-activedescendant', `hit-${i}`);
        list.children[i]?.scrollIntoView({ block: 'nearest' });
    };

    const close = () => {
        list.hidden = true;
        box.setAttribute('aria-expanded', 'false');
        box.removeAttribute('aria-activedescendant');
    };

    function look() {
        const words = fold(box.value).split(/[^a-z0-9@.'-]+/).filter(Boolean);
        if (!index || !words.length) return close();
        hits = index.map((s) => [score(s, words), s]).filter(([n]) => n).sort((a, b) => b[0] - a[0]).slice(0, MOST).map(([, s]) => s);
        list.innerHTML = hits.length
            ? hits.map((s, i) => `<li role="option" id="hit-${i}"><b>${mark(s.h ? `${s.p} › ${s.h}` : s.p, words)}</b><span>${mark(around(s, words), words)}</span></li>`).join('')
            : '<li class="none">Nothing found. Try one word.</li>';
        list.hidden = false;
        box.setAttribute('aria-expanded', 'true');
        if (hits.length) choose(0);
    }

    const go = (i) => {
        if (!hits[i]) return;
        close();
        box.blur();
        location.href = up + hits[i].u;
    };

    box.addEventListener('focus', () => {
        load();
        look();
    });
    box.addEventListener('input', look);
    box.addEventListener('blur', close);
    box.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (hits.length) choose((at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length);
        } else if (e.key === 'Enter') {
            go(at);
        } else if (e.key === 'Escape') {
            if (list.hidden) box.blur();
            close();
        }
    });
    list.addEventListener('mousedown', (e) => e.preventDefault());
    list.addEventListener('mousemove', (e) => {
        const i = [...list.children].indexOf(e.target.closest('[role=option]'));
        if (i >= 0 && i !== at) choose(i);
    });
    list.addEventListener('click', (e) => go([...list.children].indexOf(e.target.closest('[role=option]'))));
    document.addEventListener('keydown', (e) => {
        const isTyping = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
        if ((e.key === '/' && !isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) || (e.key === 'k' && (e.metaKey || e.ctrlKey))) {
            e.preventDefault();
            box.focus();
            box.select();
        }
    });
})();
