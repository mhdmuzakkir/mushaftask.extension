/**
 * Mushaf Task Manager - Utils Module
 * Pure utility functions with no external dependencies
 */
(function(window) {
    'use strict';

    function generateId(prefix) {
        prefix = prefix || 'task';
        return prefix + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    function formatDate(date) {
        date = date || new Date();
        return date.toISOString().split('T')[0];
    }

    function escapeHtml(text) {
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function detectRiwayahFromFilename(filename) {
        var match = filename.match(/^(\d+)-(.+)\.ai$/i);
        if (match) {
            return {
                page: parseInt(match[1], 10),
                riwayah: match[2].trim()
            };
        }
        return null;
    }

    function showConfirm(message, onConfirm, onCancel) {
        var modal = document.getElementById('confirmModal');
        var msgEl = document.getElementById('confirmMessage');
        var okBtn = document.getElementById('confirmOkBtn');
        var cancelBtn = document.getElementById('confirmCancelBtn');
        if (!modal || !msgEl || !okBtn || !cancelBtn) {
            // Fallback to native confirm if modal not found
            if (confirm(message)) {
                if (onConfirm) onConfirm();
            } else {
                if (onCancel) onCancel();
            }
            return;
        }
        msgEl.textContent = message || 'Are you sure?';
        modal.classList.remove('hidden');

        function handleOk() {
            modal.classList.add('hidden');
            cleanup();
            if (onConfirm) onConfirm();
        }
        function handleCancel() {
            modal.classList.add('hidden');
            cleanup();
            if (onCancel) onCancel();
        }
        function handleKey(e) {
            if (e.key === 'Escape') handleCancel();
            if (e.key === 'Enter') handleOk();
        }
        function cleanup() {
            okBtn.removeEventListener('click', handleOk);
            cancelBtn.removeEventListener('click', handleCancel);
            document.removeEventListener('keydown', handleKey);
        }
        okBtn.addEventListener('click', handleOk);
        cancelBtn.addEventListener('click', handleCancel);
        document.addEventListener('keydown', handleKey);
    }

    var CHANGELOG = {
        '2.10.6': {
            date: 'December 31, 2026',
            new: ['Review Warsh Mushaf opens each Meem in the actual Mushaf. Filter flagged words and resume your local checklist.'],
            improved: ['The last check on a page saves it before advancing. The previous page closes only if saved.']
        },
        '2.10.4': {
            date: 'December 28, 2026',
            new: ['Saving a Warsh-only Meem page with Mushaf Tasks open updates its matching groups in the shared review page.'],
            improved: ['Keeps Madd separate, backs up the shared page and flags independent edits for review.']
        },
        '2.10.3': {
            date: 'December 19, 2026',
            new: ['See the page review bar and remaining Meems across all pages.'],
            improved: ['Mushaf Tasks follows the shared Meem folder into mushafproject automatically.']
        },
        '2.10.2': {
            date: 'December 19, 2026',
            new: ['Previous, Center and Next zoom to the Meem without marking it reviewed.'],
            improved: ['Mark done and next returns to skipped words before page completion.']
        },
        '2.10.1': {
            date: 'December 19, 2026',
            new: ['Review each Meem from top right to bottom left. Move to Completed opens the next pending Meem page.', 'Check Farsh on Meem pages and confirm separately on the saved target edition.'],
            improved: ['Existing review sign-offs remain separate from Meem transfer checks.']
        },
        '2.10.0': {
            date: 'December 19, 2026',
            new: [
                'Open Meem on Home or in Go to Page to review pending and completed Illustrator pages.',
                'Choose Meem folder lets you select the shared AI-pages folder on your computer.',
                'Move to Completed saves and closes the matching active Meem page.'
            ],
            improved: ['Meem replaces the Whole-word pilots section in Go to Page.']
        },
        '2.9.0': {
            date: 'December 17, 2026',
            new: [
                'Select Show khilaaf only below Riwayah Layers to hide Quran Text on this page. Clear it to show the full text again.',
                'Open whole-word pilots from Go to Page and switch readings from Home.'
            ],
            fixed: ['Reader switches check for one visible word per address and stop on conflicting assignments.'],
            improved: ['Whole-word pages use the reader IDs in Illustrator group names.']
        },
        '2.8.1': {
            date: 'December 16, 2026',
            new: [
                'Future updates save verified copies of your extensions and settings in MushafTask-Backups under your Windows user folder.',
                'Backups include Symbol Palette settings, layer buttons and colors from your connected project drive.'
            ],
            fixed: ['Updates stop before changing files if backup verification fails.'],
            improved: []
        },
        '2.8.0': {
            date: 'December 16, 2026',
            new: [
                'See your work overview when no page is open and switch between Page, Queue and Settings using the bottom tabs.',
                'Export the active page or combine a page range into one PDF, with an option to omit ornaments.'
            ],
            fixed: [],
            improved: [
                'Updated page navigation, task completion controls, queue selection and chat layout.',
                'Riwayah Layers uses the same dark theme as the page controls.'
            ]
        },
        '2.7.0': {
            date: 'December 16, 2026',
            new: [
                'Choose Riwayah Layers on the Home tab to switch readings on the active Illustrator page.',
                'Includes Ashabus Silah, Ashabu Hamzah, Basri and Shaami. Choose Bazzi or Qunbul for Ibn Kathir.'
            ],
            fixed: [],
            improved: []
        },
        '2.6.0': {
            date: 'June 20, 2026',
            new: [
                'Activity Calendar in Stats tab — visual month view with green dots for days that have activity',
                'Calendar navigation — browse previous/next month and year with dropdown selects',
                'Hover any calendar date with a green dot to see who completed pages and how many'
            ],
            fixed: [],
            improved: []
        },
        '2.5.2': {
            date: 'May 29, 2026',
            new: [],
            fixed: [],
            improved: [
                'Quote reference text now uses BahijMuna-Bold font',
                'Juz badge now uses juz_names font with juz001–juz030 format'
            ]
        },
        '2.5.1': {
            date: 'May 24, 2026',
            new: [],
            fixed: [
                'Fixed dropdown clipping in In Progress tab — user filter and other dropdowns no longer get cut off by tab card bounds'
            ],
            improved: []
        },
        '2.5.0': {
            date: 'May 24, 2026',
            new: [
                'Updater now uses git pull for extensions with a .git folder — preserves your cloned repos',
                'If git pull fails, the updater reports the error instead of overwriting with ZIP'
            ],
            fixed: [],
            improved: []
        },
        '2.4.0': {
            date: 'May 24, 2026',
            new: [
                'Per-riwayah user assignments — each user can have different surah ranges across multiple riwayahs',
                'Riwayah dropdown in Manage Assignments — picks from actual riwayah folders, no more typos',
                { text: 'Admin-only: Delete individual assignment rows with × button', adminOnly: true },
                'Removed CURRENT badge — blue highlight is enough to identify the active file',
                'Fixed surah name truncation in In Progress file items'
            ],
            fixed: [
                'Assignment table riwayah column widened so dropdown names are no longer cut off'
            ],
            improved: []
        },
        '2.3.0': {
            date: 'May 24, 2026',
            new: [
                'Recheck workflow — new Recheck/Ajza folders for second-pass review',
                { text: 'Admin-only: "Move to Recheck" button to bulk-move all completed pages back to Recheck', adminOnly: true },
                { text: 'Admin-only: Manage Assignments modal — assign users to surah ranges', adminOnly: true },
                'RECHECK badge shown on in-progress files in Recheck folders',
                'Riwayah status badge (completed/recheck) shown in riwayah dropdown',
                'Auto-revert riwayah status from recheck → completed when last recheck file is moved back',
                'User filter in In Progress queue — filter files by assigned user'
            ],
            fixed: [
                'Muzakkir protection — super admin checkbox is permanently disabled, cannot be demoted',
                'Badge overlap fixed — all badges wrapped in flex container, surah names truncate with ellipsis'
            ],
            improved: [
                'File discovery now searches Recheck/Ajza as a valid file location'
            ]
        },
        '2.1.10': {
            date: 'May 22, 2026',
            new: [
                'Google Drive branded "Drive Not Connected" modal with logo, Retry and Change Folder buttons',
                'Chat unread badge — red circle with white count on Chat tab, persists across restarts',
                'Live chat toast notification — "New message received" popup when not on Chat tab',
                'Review tab auto-hides from nav bar when queue is empty, shows when files exist',
                'Admin-only "Clear Chat" button in Settings > Moderation — deletes all messages with confirmation',
                'Stats tab now shows Top 2 users side by side instead of single top user',
                'Header refresh button now refreshes chat messages and badge even on other tabs'
            ],
            fixed: [
                'Fixed "Loading review queue..." getting stuck when review queue is empty',
                'Fixed Complete FAB still showing when no Illustrator file is open',
                'Fixed Complete FAB showing on Chat tab — now hidden correctly',
                'Fixed updater showing "you are on the latest" due to GitHub CDN caching — added cache-busting to check-update.bat and update.bat',
                'Robust folder accessibility check using fs.readdirSync to detect disconnected Google Drive folders'
            ],
            improved: [
                'Chat polling interval reduced from 5 seconds to 1 second for more responsive messaging',
                'Setup dialog pre-fills previous folder paths when opened from Drive Missing modal'
            ]
        },
        '2.1.8': {
            date: 'May 2026',
            new: [
                'Team Chat tab — each user has their own messages file (no write conflicts)',
                'Chat avatars — profile pictures shown next to messages'
            ],
            fixed: [
                'Navigate button hidden on Chat tab to prevent overlap with input'
            ],
            improved: []
        },
        '2.1.5': {
            date: 'May 2026',
            new: [
                'Team Chat tab — real-time messaging shared across all users via the tasks folder'
            ],
            fixed: [],
            improved: []
        },
        '2.1.4': {
            date: 'May 2026',
            new: [],
            fixed: [
                'First login and user switch no longer force password setup — users can log in directly'
            ],
            improved: []
        },
        '2.1.3': {
            date: 'May 2026',
            new: [
                'Move to Completed button now appears when opening files via Surah opener',
                'Auto-open next page from queue now opens the next page number after the one closed',
                'Drive missing detection: shows "Connect or open drive" instead of defaulting to muzakkir user'
            ],
            fixed: [
                'Move to Completed button is now hidden when a file is already in the Completed folder'
            ],
            improved: []
        },
        '2.1.2': {
            date: 'April 2026',
            new: [
                'Active Users stat card now shows a hover tooltip listing each user and their page count'
            ],
            fixed: [
                'Restart banner layout no longer crams text into narrow columns — clean vertical stack',
                'Export CSV button properly hidden from all users (was showing for admins)',
                'Activity log table columns resized: wider User column, right-aligned File names'
            ],
            improved: [
                'Stats UI polish for narrow panel readability'
            ]
        },
        '2.1.1': {
            date: 'April 2026',
            new: [
                'Manual "Restart Illustrator" button after update (more reliable than auto-restart)',
                'Prominent green success banner when update completes'
            ],
            fixed: [
                'Changelog now shows correctly after manual login',
                'Illustrator restart reliability improved with PowerShell path lookup',
                'No more forced re-login on every update — only on first install'
            ],
            improved: [
                'Update confirmation message is clearer about manual restart',
                'Restart button gives visual feedback when clicked'
            ]
        },
        '2.1.0': {
            date: 'April 2026',
            new: [
                'Auto-restart Illustrator after update installation',
                'Professional Admin Controls UI with grouped sections',
                'Custom confirmation dialogs (no more white browser popups)',
                '"What\'s New" changelog shown after each update',
                'Red badge on Review Complaints when complaints exist'
            ],
            fixed: [
                'Update buttons no longer overflow their container',
                'Admin buttons text no longer spills outside on hover',
                'Cleaner update.bat using robocopy instead of xcopy'
            ],
            improved: [
                'Admin section now grouped by User / Riwayah / Moderation',
                'Force re-login after extension update for security',
                'Better permission check before starting update'
            ]
        },
        '2.0.1': {
            date: 'April 2026',
            fixed: [
                'Updater batch files improved for reliability'
            ]
        }
    };

    function showChangelog(version) {
        var modal = document.getElementById('changelogModal');
        var versionEl = document.getElementById('changelogVersion');
        var bodyEl = document.getElementById('changelogBody');
        var closeBtn = document.getElementById('changelogCloseBtn');
        if (!modal || !bodyEl) return;

        var data = CHANGELOG[version];
        if (!data) return;

        var isAdmin = (typeof authState !== 'undefined' && authState.isAdmin);

        function renderItems(items) {
            if (!items || !items.length) return '';
            var out = '';
            items.forEach(function(item) {
                var text = item;
                var adminOnly = false;
                if (typeof item === 'object' && item.text) {
                    text = item.text;
                    adminOnly = !!item.adminOnly;
                }
                if (adminOnly && !isAdmin) return; // Skip admin-only items for non-admins
                var badge = adminOnly ? ' <span class="admin-badge-inline">ADMIN</span>' : '';
                out += '<li>' + escapeHtml(text) + badge + '</li>';
            });
            return out;
        }

        versionEl.textContent = 'v' + version;
        var html = '';
        var newItems = renderItems(data.new);
        if (newItems) {
            html += '<div class="changelog-section"><div class="changelog-section-title new">✨ New</div><ul class="changelog-list">' + newItems + '</ul></div>';
        }
        var fixedItems = renderItems(data.fixed);
        if (fixedItems) {
            html += '<div class="changelog-section"><div class="changelog-section-title fixed">🐛 Fixed</div><ul class="changelog-list">' + fixedItems + '</ul></div>';
        }
        var improvedItems = renderItems(data.improved);
        if (improvedItems) {
            html += '<div class="changelog-section"><div class="changelog-section-title improved">⚡ Improved</div><ul class="changelog-list">' + improvedItems + '</ul></div>';
        }
        bodyEl.innerHTML = html;
        modal.classList.remove('hidden');

        function handleClose() {
            modal.classList.add('hidden');
            closeBtn.removeEventListener('click', handleClose);
        }
        closeBtn.addEventListener('click', handleClose);
    }

    window.generateId = generateId;
    window.formatDate = formatDate;
    window.escapeHtml = escapeHtml;
    window.detectRiwayahFromFilename = detectRiwayahFromFilename;
    window.showConfirm = showConfirm;
    window.showChangelog = showChangelog;
    window.CHANGELOG = CHANGELOG;

    window.MushafUtils = {
        generateId: generateId,
        formatDate: formatDate,
        escapeHtml: escapeHtml,
        detectRiwayahFromFilename: detectRiwayahFromFilename,
        showConfirm: showConfirm,
        showChangelog: showChangelog
    };

})(window);
