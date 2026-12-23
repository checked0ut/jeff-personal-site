(function () {
    'use strict';

    var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ------------------------------------------------------------
       Theme toggle
       ------------------------------------------------------------ */
    function syncToggle(toggle) {
        if (!toggle) return;
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        toggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
        toggle.setAttribute('aria-pressed', dark ? 'true' : 'false');
    }

    function initTheme() {
        var toggle = document.querySelector('.theme-toggle');
        if (!toggle) return;
        syncToggle(toggle);
        toggle.addEventListener('click', function () {
            var html = document.documentElement;
            var next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            html.setAttribute('data-theme', next);
            try { localStorage.setItem('theme', next); } catch (e) { /* private mode */ }
            syncToggle(toggle);
        });

        // Follow live OS theme changes unless the user chose manually
        var media = window.matchMedia('(prefers-color-scheme: dark)');
        var onSchemeChange = function (e) {
            var stored = null;
            try { stored = localStorage.getItem('theme'); } catch (err) { /* private mode */ }
            if (stored) return;
            document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
            syncToggle(toggle);
        };
        if (media.addEventListener) {
            media.addEventListener('change', onSchemeChange);
        }
    }

    /* ------------------------------------------------------------
       Mobile navigation
       ------------------------------------------------------------ */
    function initHeader() {
        var header = document.querySelector('.site-header');
        if (!header) return;

        var toggle = header.querySelector('.nav-toggle');
        var nav = header.querySelector('.site-nav');
        if (!toggle || !nav) return;

        function setOpen(open) {
            header.classList.toggle('nav-open', open);
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        }

        toggle.addEventListener('click', function () {
            var open = !header.classList.contains('nav-open');
            setOpen(open);
            if (open) nav.querySelector('a').focus();
        });

        header.addEventListener('focusout', function (event) {
            if (!header.contains(event.relatedTarget)) setOpen(false);
        });
        // Close on link tap, Escape, or clicking outside the header
        nav.addEventListener('click', function (e) {
            if (e.target.closest('a')) setOpen(false);
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && header.classList.contains('nav-open')) {
                setOpen(false);
                toggle.focus();
            }
        });
        document.addEventListener('click', function (e) {
            if (header.classList.contains('nav-open') && !header.contains(e.target)) {
                setOpen(false);
            }
        });
    }

    /* ------------------------------------------------------------
       Scroll-spy: highlight the section currently in view
       ------------------------------------------------------------ */
    function initScrollSpy() {
        var links = Array.prototype.slice.call(
            document.querySelectorAll('.site-nav a[href^="#"]')
        );
        if (!links.length || !('IntersectionObserver' in window)) return;

        var byId = {};
        var sections = [];
        links.forEach(function (link) {
            var section = document.querySelector(link.getAttribute('href'));
            if (section) {
                byId[section.id] = link;
                sections.push(section);
            }
        });
        if (!sections.length) return;

        var current = null;
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) current = entry.target.id;
            });
            links.forEach(function (link) {
                var active = byId[current] === link;
                link.classList.toggle('active', active);
                if (active) {
                    link.setAttribute('aria-current', 'true');
                } else {
                    link.removeAttribute('aria-current');
                }
            });
        }, { rootMargin: '-10% 0px -20% 0px' });

        sections.forEach(function (s) { observer.observe(s); });
    }

    // Keep native controls without JavaScript, and after the first play.
    function initFilms() {
        var videos = document.querySelectorAll('.film video');
        videos.forEach(function (video) {
            var button = video.parentElement.querySelector('.play-film');
            if (!button || !video.canPlayType('video/mp4')) return;
            video.controls = false;
            button.hidden = false;

            function showControls() {
                button.hidden = true;
                video.controls = true;
            }

            button.addEventListener('click', function () {
                showControls();
                video.focus({ preventScroll: true });
                video.play().catch(function () {
                    // The native player still offers retry when playback is blocked.
                    video.controls = true;
                });
            });
            video.addEventListener('play', function () {
                showControls();
                videos.forEach(function (other) {
                    if (video !== other) other.pause();
                });
            });
            video.addEventListener('ended', function () {
                var focused = document.activeElement === video;
                video.load();
                video.controls = false;
                button.hidden = false;
                if (focused) button.focus({ preventScroll: true });
            });
        });
    }

    // The browser pins each project. Scroll only drives the depth of the sheets.
    function initProjectStack() {
        var stack = document.querySelector('.project-stack');
        if (!stack || !('ResizeObserver' in window) || !CSS.supports('height', '1svh')) return;

        var rows = Array.from(stack.children);
        var sheets = rows.map(function (row) { return row.firstElementChild; });
        var header = document.querySelector('.site-header');
        var film = stack.querySelector('video');
        var motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
        var tab, heights, active, frame;

        function paint() {
            frame = null;
            if (!active) return;
            var tops = rows.map(function (row) { return row.getBoundingClientRect().top; });
            var depth = 0;
            for (var i = rows.length - 2; i >= 0; i--) {
                var distance = tops[i + 1] - tops[i];
                var fold = Math.max(0, Math.min(1, (heights[i] - distance) / (heights[i] - tab)));
                depth += fold;
                rows[i].style.setProperty('--depth', depth.toFixed(3));
                rows[i].style.setProperty('--fold', fold.toFixed(3));
                if (i === 0) {
                    rows[i].classList.toggle('covered', fold >= .94);
                    if (fold >= .94 && !film.paused && !document.fullscreenElement) film.pause();
                }
            }
        }

        function onScroll() {
            if (!frame) frame = requestAnimationFrame(paint);
        }

        function measure() {
            var pin = header.offsetHeight + 16;
            tab = sheets[0].querySelector('h3').offsetHeight;
            heights = sheets.map(function (sheet) { return sheet.offsetHeight; });
            var pile = Math.max.apply(null, heights.map(function (height, i) {
                return height + i * tab;
            }));
            active = motion.matches && pin + pile <= window.innerHeight;
            stack.classList.toggle('stacking', active);
            if (!active) {
                window.removeEventListener('scroll', onScroll);
                return;
            }

            // Give the rows a common bottom so the finished stack leaves as one.
            // Offset the empty space on the next row to keep natural card spacing.
            sheets[0].style.setProperty('--feature-height', heights[0] + 'px');
            var overlap = 0;
            rows.forEach(function (row, i) {
                var slot = pile - i * tab;
                var title = sheets[i].querySelector('h3');
                var image = sheets[i].querySelector('img');
                row.style.setProperty('--pin', (pin + i * tab) + 'px');
                row.style.setProperty('--slot', slot + 'px');
                row.style.setProperty('--overlap', overlap + 'px');
                row.style.setProperty('--lift', -title.offsetTop + 'px');
                if (image) {
                    row.style.setProperty('--shift', ((tab - image.offsetHeight) / 2 - image.offsetTop) + 'px');
                    row.style.setProperty('--shrink', 1 - (tab - 18) / image.offsetHeight);
                }
                overlap = heights[i] - slot;
            });
            window.addEventListener('scroll', onScroll, { passive: true });
            paint();
        }

        // Reveal the player and links if keyboard focus moves behind another card.
        stack.addEventListener('focusin', function (event) {
            if (!active || !event.target.matches(':focus-visible') || !event.target.closest('.feature')) return;
            if (rows[1].getBoundingClientRect().top < sheets[0].getBoundingClientRect().bottom) {
                stack.scrollIntoView({ block: 'start' });
            }
        });

        var observer = new ResizeObserver(measure);
        sheets.forEach(function (sheet) { observer.observe(sheet); });
        observer.observe(header);
        window.addEventListener('resize', measure);
        motion.addEventListener('change', measure);
        measure();
    }

    /* ------------------------------------------------------------
       "Right now" freshness stamp (data-updated is injected by the
       deploy workflow from git history; absent in local dev)
       ------------------------------------------------------------ */
    function initFreshness() {
        var el = document.querySelector('.right-now[data-updated]');
        if (!el) return;
        var note = el.querySelector('.update-note');
        var parts = (el.getAttribute('data-updated') || '').split('-');
        if (!note || parts.length !== 3) return;
        var months = ['January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'];
        var month = months[parseInt(parts[1], 10) - 1];
        if (!month) return;
        note.textContent = 'Updated ' + month + ' ' + parts[0];
    }

    /* ------------------------------------------------------------
       Reading time on article pages
       ------------------------------------------------------------ */
    function initReadingTime() {
        var article = document.querySelector('article.prose');
        var dek = document.querySelector('.article-dek');
        if (!article || !dek) return;
        var text = Array.from(article.querySelectorAll('p, li, figcaption'))
            .map(function (el) { return el.textContent; }).join(' ');
        var words = text.trim().split(/\s+/).length;
        var minutes = Math.max(1, Math.round(words / 200));
        var el = document.createElement('p');
        el.className = 'reading-time';
        el.textContent = minutes + ' min read';
        dek.insertAdjacentElement('afterend', el);
    }

    /* ------------------------------------------------------------
       Reading progress bar on article pages
       ------------------------------------------------------------ */
    function initProgressBar() {
        if (!document.querySelector('article.prose')) return;
        var bar = document.createElement('div');
        bar.className = 'progress-bar';
        bar.setAttribute('aria-hidden', 'true');
        document.body.appendChild(bar);

        var ticking = false;
        function update() {
            var doc = document.documentElement;
            var max = doc.scrollHeight - window.innerHeight;
            var progress = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
            bar.style.transform = 'scaleX(' + progress + ')';
            ticking = false;
        }
        window.addEventListener('scroll', function () {
            if (!ticking) {
                requestAnimationFrame(update);
                ticking = true;
            }
        }, { passive: true });
        update();
    }

    /* ------------------------------------------------------------
       Back to top
       ------------------------------------------------------------ */
    function initBackToTop() {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'back-to-top';
        btn.setAttribute('aria-label', 'Back to top');
        btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
        btn.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        });
        document.body.appendChild(btn);

        var ticking = false;
        window.addEventListener('scroll', function () {
            if (!ticking) {
                requestAnimationFrame(function () {
                    btn.classList.toggle('show', window.scrollY > 600);
                    ticking = false;
                });
                ticking = true;
            }
        }, { passive: true });
    }

    /* ------------------------------------------------------------ */
    document.addEventListener('DOMContentLoaded', function () {
        initTheme();
        initHeader();
        initScrollSpy();
        initFilms();
        initProjectStack();
        initFreshness();
        initReadingTime();
        initProgressBar();
        initBackToTop();
    });
})();
