(() => {
    const bar = document.getElementById('player');
    if (!bar) return;

    const KEY = 'amp_now_playing';
    const find = (selector) => bar.querySelector(selector);
    const cover = find('.player-cover');
    const title = find('.player-title');
    const artist = find('.player-artist');
    const fill = find('.player-fill');
    const elapsedLabel = find('.player-elapsed');
    const totalLabel = find('.player-total');

    const format = (seconds) =>
        `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;


    let song = null;
    try {
        song = JSON.parse(sessionStorage.getItem(KEY));
        if (song?.playing) {
            song.elapsed = Math.min(song.duration, song.elapsed + (Date.now() - song.savedAt) / 1000);
            song.playing = song.elapsed < song.duration;
        }
    } catch (error) {
        song = null;
    }

    const save = () => {
        try {
            if (song) sessionStorage.setItem(KEY, JSON.stringify({ ...song, savedAt: Date.now() }));
        } catch (error) {}
    };

    const renderProgress = () => {
        elapsedLabel.textContent = format(song.elapsed);
        fill.style.width = `${Math.min(100, (song.elapsed / song.duration) * 100)}%`;
    };

    const render = () => {
        bar.classList.toggle('has-song', !!song);
        bar.classList.toggle('is-playing', !!song?.playing);

        if (song) {
            cover.src = song.cover;
            title.textContent = song.title;
            title.href = `/songs/${song.id}`;
            artist.textContent = song.artist;
            totalLabel.textContent = format(song.duration);
            renderProgress();
        }

        document.querySelectorAll('.play-btn').forEach(button => {
            button.classList.toggle('is-playing', !!song?.playing && button.dataset.songId === song.id);
        });
    };

    const play = (data) => {
        song = {
            id: data.songId || data.id,
            title: data.title,
            artist: data.artist,
            cover: data.cover,
            duration: Number(data.duration) || 1,
            elapsed: 0,
            playing: true
        };

        if (bar.dataset.signedIn === 'true') {
            fetch(`/songs/${song.id}/play`, { method: 'POST', credentials: 'same-origin' }).catch(() => {});
        }

        save();
        render();
    };

    const toggle = () => {
        if (!song) return;

        if (!song.playing && song.elapsed >= song.duration) return play(song);

        song.playing = !song.playing;
        save();
        render();
    };

    document.addEventListener('click', (event) => {
        const button = event.target.closest('.play-btn');
        if (!button) return;

        if (song && song.id === button.dataset.songId) toggle();
        else play(button.dataset);
    });

    find('.player-main').addEventListener('click', toggle);

    let last = Date.now();
    setInterval(() => {
        const now = Date.now();
        const delta = (now - last) / 1000;
        last = now;
        if (!song?.playing) return;

        song.elapsed += delta;
        if (song.elapsed >= song.duration) {
            song.elapsed = song.duration;
            song.playing = false;
            save();
            render();
            return;
        }
        renderProgress();
    }, 250);

    window.addEventListener('pagehide', save);
    render();
})();
