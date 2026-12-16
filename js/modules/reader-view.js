(function () {
    'use strict';
    const row = document.getElementById('readerRow');
    const select = document.getElementById('readerView');
    const message = document.getElementById('readerMessage');
    const key = s => String(s).toLowerCase().replace(/[ _-]/g, '');
    const editions = Object.keys(window.readerProfiles);
    let current = '';

    window.refreshReaderView = function (page, edition) {
        const name = editions.find(e => key(e) === key(edition));
        const file = page && name ? String(page).padStart(3, '0') + '-' + name + '.ai' : '';
        if (file === current) return;
        current = file;
        row.classList.toggle('hidden', !file);
        select.length = 1;
        select.disabled = false;
        message.textContent = '';
        if (!file) return;
        const profile = window.readerProfiles[name];
        const families = {bazzi:'Ibn Kathir', qunbul:'Ibn Kathir', ibn_wardan:'Abu Jafar', ibn_jammaz:'Abu Jafar'};
        Object.keys(profile.readers).forEach(id => {
            const label = profile.readers[id];
            select.add(new Option(families[id] ? families[id] + ' / ' + label : label, id));
        });
        select.onchange = function () {
            const id = select.value;
            if (!id) return;
            const rules = {};
            Object.keys(profile.layers).forEach(legacy => {
                const [path, owners] = profile.layers[legacy];
                rules[legacy] = rules[path] = owners.includes(id);
            });
            const args = [file, rules, Object.values(profile.readers), profile.readers[id]];
            select.disabled = true;
            message.textContent = '';
            function finish(result) {
                if (current !== file) return;
                select.disabled = false;
                if (result !== 'OK') {
                    select.selectedIndex = 0;
                    message.textContent = result || 'Unable to switch layers.';
                }
            }
            try {
                new CSInterface().evalScript('applyReaderView(' + args.map(a => JSON.stringify(a)).join(',') + ')', finish);
            } catch (error) { finish(error.message); }
        };
    };
})();
