(function () {
    'use strict';
    const row = document.getElementById('readerRow');
    const select = document.getElementById('readerView');
    const message = document.getElementById('readerMessage');
    const key = s => String(s).toLowerCase().replace(/[ _-]/g, '');
    const editions = Object.keys(window.readerProfiles);
    let current = '';
    const toggle = document.getElementById('khilaafOnly');
    const toggleRow = document.getElementById('khilaafRow');
    function syncText(file, change) {
        const name = file.split('/').pop();
        const args = JSON.stringify(name) + (change ? ', ' + toggle.checked : '');
        toggle.disabled = true;
        function finish(result) {
            if (file !== current) return;
            toggle.disabled = false;
            if (result === 'hidden' || result === 'visible') {
                toggle.checked = result === 'hidden';
                toggleRow.classList.remove('hidden');
            } else if (change) {
                toggle.checked = !toggle.checked;
                message.textContent = result || 'Unable to change Quran Text.';
            }
        }
        try {
            new CSInterface().evalScript('mushafTextVisibility(' + args + ')', finish);
        } catch (err) { finish(err.message); }
    }
    toggle.onchange = function () {
        message.textContent = '';
        syncText(current, true);
    };

    window.refreshReaderView = function (page, edition, appliedReader) {
        const number = String(page).padStart(3, '0');
        const pilot = page && window.wholeWordPilots &&
            window.wholeWordPilots.find(number + '-' + edition + '.ai');
        const name = editions.find(e => key(e) === key(pilot ? pilot.edition : edition));
        const file = pilot ? pilot.file : page && edition ? number + '-' + edition + '.ai' : '';
        if (file === current) {
            if (pilot && appliedReader) {
                select.value = appliedReader;
                syncText(file, false);
                message.textContent = '';
            }
            return;
        }
        current = file;
        toggleRow.classList.add('hidden');
        row.classList.toggle('hidden', !file);
        select.length = 1;
        select.selectedIndex = 0;
        select.disabled = false;
        message.textContent = '';
        if (!file) return;
        const profile = window.readerProfiles[name];
        if (pilot || profile) return populate(pilot ? pilot.profiles : Object.keys(profile.readers));
        row.classList.add('hidden');
        new CSInterface().evalScript('mushafReaderIds(' + JSON.stringify(file) + ')', result => {
            if (current !== file || !/^[a-z0-9_]+(,[a-z0-9_]+)*$/i.test(result || '')) return;
            row.classList.remove('hidden');
            populate(result.split(','));
        });

        function populate(ids) {
            syncText(file, false);
            const families = {bazzi:'Ibn Kathir', qunbul:'Ibn Kathir', ibn_wardan:'Abu Jafar', ibn_jammaz:'Abu Jafar'};
            ids.forEach(id => {
                const label = (profile && profile.readers[id]) || (id === 'shuba' ? 'Shuba' : id.replace(/_/g, ' '));
                select.add(new Option(families[id] ? families[id] + ' / ' + label : label, id));
            });
            if (pilot && appliedReader) select.value = appliedReader;
            select.onchange = function () {
                const id = select.value;
                if (!id) return;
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
                if (pilot) return window.wholeWordPilots.switchActive(pilot, id, finish);
                const rules = {};
                Object.keys(profile ? profile.layers : {}).forEach(legacy => {
                    const [path, owners] = profile.layers[legacy];
                    rules[legacy] = rules[path] = owners.includes(id);
                });
                const args = [file, rules, profile ? Object.values(profile.readers) : ids, profile ? profile.readers[id] : id, id];
                try {
                    new CSInterface().evalScript('applyReaderView(' + args.map(a => JSON.stringify(a)).join(',') + ')', finish);
                } catch (error) { finish(error.message); }
            };
        }
    };
})();
