function toggleMultiSelectMode() {
    state.multiSelectMode = !state.multiSelectMode;
    state.selectedPages.clear();
    
    // Close In Progress multi-select if open
    if (state.multiSelectMode && state.inProgressMultiSelectMode) {
        toggleInProgressMultiSelectMode();
    }
    
    const controls = document.getElementById('multiSelectControls');
    const toggleBtn = document.getElementById('toggleMultiSelectBtn');
    const riwayahBtn = document.getElementById('selectAllInRiwayahBtn');
    
    if (state.multiSelectMode) {
        controls.classList.remove('hidden');
        if (toggleBtn) {
            toggleBtn.classList.add('active');
            toggleBtn.title = 'Exit Multi-Select';
        }
        // Show "Select All in Riwayah" only if exactly one riwayah is visible
        if (riwayahBtn) {
            const riwayahHeaders = document.querySelectorAll('#reviewFilesList .riwayah-header');
            riwayahBtn.classList.toggle('hidden', riwayahHeaders.length !== 1);
        }
    } else {
        controls.classList.add('hidden');
        if (toggleBtn) {
            toggleBtn.classList.remove('active');
            toggleBtn.title = 'Multi-Select';
        }
    }
    
    updateReviewQueueForMultiSelect();
}
function updateReviewQueueForMultiSelect() {
    const items = document.querySelectorAll('.review-file-item');
    items.forEach(item => {
        if (state.multiSelectMode) {
            item.classList.add('multi-select-mode');
            
            // Add checkbox if not exists
            if (!item.querySelector('.multi-select-checkbox')) {
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.className = 'multi-select-checkbox';
                checkbox.dataset.filename = item.dataset.filename;
                checkbox.dataset.riwayah = item.dataset.riwayah;
                // Stop propagation so clicking checkbox doesn't trigger div click
                checkbox.addEventListener('click', (e) => {
                    e.stopPropagation();
                });
                checkbox.addEventListener('change', (e) => {
                    togglePageSelection(e.target);
                });
                item.appendChild(checkbox);
            }
        } else {
            item.classList.remove('multi-select-mode', 'selected');
            const checkbox = item.querySelector('.multi-select-checkbox');
            if (checkbox) checkbox.remove();
        }
    });
    
    updateMultiSelectCount();
}
function togglePageSelection(checkbox) {
    const key = `${checkbox.dataset.riwayah}_${checkbox.dataset.filename}`;
    const item = checkbox.closest('.review-file-item');
    
    if (checkbox.checked) {
        state.selectedPages.add(key);
        item.classList.add('selected');
    } else {
        state.selectedPages.delete(key);
        item.classList.remove('selected');
    }
    
    updateMultiSelectCount();
}
function updateMultiSelectCount() {
    const countEl = document.getElementById('multiSelectCount');
    if (countEl) {
        countEl.textContent = `${state.selectedPages.size} page(s) selected`;
    }
}
function selectAllInRange() {
    // Select all pages in current riwayah review queue
    const checkboxes = document.querySelectorAll('.multi-select-checkbox');
    checkboxes.forEach(cb => {
        cb.checked = true;
        togglePageSelection(cb);
    });
}
function clearSelection() {
    state.selectedPages.clear();
    const checkboxes = document.querySelectorAll('.multi-select-checkbox');
    checkboxes.forEach(cb => {
        cb.checked = false;
        cb.closest('.review-file-item').classList.remove('selected');
    });
    updateMultiSelectCount();
}
function bulkMoveToCompleted() {
    return completeSelectedPages(state.selectedPages, state.allReviewFiles, clearSelection);
}

async function completeSelectedPages(selection, queuedFiles, clear) {
    if (state.isCompletingPage || state.isExporting) return;
    if (selection.size === 0) {
        showToast('No pages selected', 'error');
        return;
    }
    if (typeof CSInterface === 'undefined' || !state.projectFolder || !state.tasksFolder) {
        showToast('Connect Illustrator and configure the project folders first.', 'error');
        return;
    }

    const files = new Map((queuedFiles || []).map(file => [file.riwayah + '_' + file.fileName, file]));
    const keys = Array.from(selection);
    const csInterface = new CSInterface();
    let moved = 0;
    const failed = [];
    state.isCompletingPage = true;
    showLoading(true);
    try {
        const result = await new Promise(resolve => csInterface.evalScript('getOpenMushafPaths()', resolve));
        if (typeof result !== 'string' || !result.startsWith('paths:')) throw new Error('Could not check the open documents in Illustrator.');
        const openPaths = result.slice(6).split('\n').filter(Boolean);

        for (const key of keys) {
            const file = files.get(key);
            try {
                if (!file) throw new Error('This page is no longer in the queue.');
                if (openPaths.some(openPath => sameMushafPath(openPath, file.fullPath))) {
                    throw new Error('This page is open. Use Save & complete on the Page tab.');
                }

                const page = String(file.pageFormatted).padStart(3, '0');
                const paths = pageCompletionPaths(file.riwayah, page, file.fileName);
                const pageData = loadPageData(file.riwayah, page);
                if (pageData.tasks.some(task => !task.completed)) throw new Error('This page still has open tasks.');
                completePageFile(file.fullPath, paths.completed, file.riwayah, page, pageData);
                moved++;
            } catch (error) {
                console.error('Error moving file:', error);
                failed.push((file ? file.fileName : key) + ' — ' + (error.code === 'EEXIST' ? 'Already in Completed' : error.message));
            }
        }
        clear();
        const summary = 'Moved ' + moved + ' to Completed';
        showToast(failed.length ? summary + '. ' + failed.length + ' unavailable. ' + failed[0] : summary, failed.length ? 'error' : 'success');
    } catch (error) {
        console.error('Error moving selected pages:', error);
        showToast(error.message, 'error');
    } finally {
        state.isCompletingPage = false;
        showLoading(false);
        invalidateQueueCache();
        await refreshUI();
    }
}

function toggleInProgressMultiSelectMode() {
    state.inProgressMultiSelectMode = !state.inProgressMultiSelectMode;
    state.selectedInProgressPages.clear();
    
    // Close Review multi-select if open
    if (state.inProgressMultiSelectMode && state.multiSelectMode) {
        toggleMultiSelectMode();
    }
    
    const controls = document.getElementById('inProgressMultiSelectControls');
    const toggleBtn = document.getElementById('toggleInProgressMultiSelectBtn');
    const riwayahBtn = document.getElementById('selectAllInProgressRiwayahBtn');
    
    if (state.inProgressMultiSelectMode) {
        controls.classList.remove('hidden');
        if (toggleBtn) {
            toggleBtn.classList.add('active');
            toggleBtn.title = 'Exit Multi-Select';
        }
        // Show "Select All in Riwayah" only if exactly one riwayah is selected
        if (riwayahBtn) {
            const isSingleRiwayah = state.inProgressRiwayahFilter && state.inProgressRiwayahFilter !== 'all' && state.inProgressRiwayahFilter.split(',').length === 1;
            riwayahBtn.classList.toggle('hidden', !isSingleRiwayah);
        }
    } else {
        controls.classList.add('hidden');
        if (toggleBtn) {
            toggleBtn.classList.remove('active');
            toggleBtn.title = 'Multi-Select';
        }
    }
    
    updateInProgressQueueForMultiSelect();
}
function updateInProgressQueueForMultiSelect() {
    const items = document.querySelectorAll('.in-progress-file-item');
    items.forEach(item => {
        if (state.inProgressMultiSelectMode) {
            item.classList.add('multi-select-mode');
            
            // Add checkbox if not exists
            if (!item.querySelector('.multi-select-checkbox')) {
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.className = 'multi-select-checkbox';
                checkbox.dataset.filename = item.dataset.filename;
                checkbox.dataset.riwayah = item.dataset.riwayah;
                // Stop propagation so clicking checkbox doesn't trigger div click
                checkbox.addEventListener('click', (e) => {
                    e.stopPropagation();
                });
                checkbox.addEventListener('change', (e) => {
                    toggleInProgressPageSelection(e.target);
                });
                item.appendChild(checkbox);
            }
        } else {
            item.classList.remove('multi-select-mode', 'selected');
            const checkbox = item.querySelector('.multi-select-checkbox');
            if (checkbox) checkbox.remove();
        }
    });
    
    updateInProgressMultiSelectCount();
}
function toggleInProgressPageSelection(checkbox) {
    const key = `${checkbox.dataset.riwayah}_${checkbox.dataset.filename}`;
    const item = checkbox.closest('.in-progress-file-item');
    
    if (checkbox.checked) {
        state.selectedInProgressPages.add(key);
        item.classList.add('selected');
    } else {
        state.selectedInProgressPages.delete(key);
        item.classList.remove('selected');
    }
    
    updateInProgressMultiSelectCount();
}
function updateInProgressMultiSelectCount() {
    const countEl = document.getElementById('inProgressMultiSelectCount');
    if (countEl) {
        countEl.textContent = `${state.selectedInProgressPages.size} page(s) selected`;
    }
}
function selectAllInProgressInRange() {
    // Select all pages in in-progress queue
    const checkboxes = document.querySelectorAll('#inProgressFilesList .multi-select-checkbox');
    checkboxes.forEach(cb => {
        cb.checked = true;
        toggleInProgressPageSelection(cb);
    });
}
function clearInProgressSelection() {
    state.selectedInProgressPages.clear();
    const checkboxes = document.querySelectorAll('#inProgressFilesList .multi-select-checkbox');
    checkboxes.forEach(cb => {
        cb.checked = false;
        cb.closest('.in-progress-file-item').classList.remove('selected');
    });
    updateInProgressMultiSelectCount();
}
function bulkMoveInProgressToCompleted() {
    return completeSelectedPages(state.selectedInProgressPages, state.cachedInProgressFiles, clearInProgressSelection);
}
