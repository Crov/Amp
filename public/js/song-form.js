(() => {
    const fileInput = document.querySelector('input[name="audioFile"]');
    const durationInput = document.querySelector('input[name="duration"]');
    if (!fileInput || !durationInput) return;

    fileInput.addEventListener('change', () => {
        const file = fileInput.files[0];
        if (!file) return;

        const url = URL.createObjectURL(file);
        const probe = new Audio();
        probe.preload = 'metadata';

        probe.addEventListener('loadedmetadata', () => {
            if (Number.isFinite(probe.duration)) {
                durationInput.value = Math.max(1, Math.round(probe.duration));
            }
            URL.revokeObjectURL(url);
        });
        probe.addEventListener('error', () => URL.revokeObjectURL(url));

        probe.src = url;
    });
})();
