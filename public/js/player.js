(() => {
    const audio = document.querySelector('audio[data-play-url]');
    if (!audio) return;

    let counted = false;

    audio.addEventListener('play', () => {
        if (counted) return;
        counted = true;

        fetch(audio.dataset.playUrl, { method: 'POST', credentials: 'same-origin' })
            .catch(() => { counted = false; });
    });

    audio.addEventListener('ended', () => { counted = false; });
})();
