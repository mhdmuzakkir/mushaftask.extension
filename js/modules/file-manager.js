function pageCompletionPaths(riwayah, page, fileName = page + '-' + riwayah + '.ai') {
    const juz = String(getJuzFromPage(Number(page))).padStart(2, '0');
    const folder = path.join(state.projectFolder, riwayah);
    return {
        inProgress: path.join(folder, 'Ajza', juz, fileName),
        review: path.join(folder, 'Review Task', fileName),
        recheck: path.join(folder, 'Recheck', 'Ajza', juz, fileName),
        completed: path.join(folder, 'Completed', 'Ajza', juz, fileName)
    };
}

function sameMushafPath(first, second) {
    const a = path.resolve(first);
    const b = path.resolve(second);
    return path.sep === '\\' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

function mushafPageStage(riwayah, page, fullPath) {
    if (!state.projectFolder || !fullPath) return null;
    const paths = pageCompletionPaths(riwayah, String(page).padStart(3, '0'));
    return Object.keys(paths).find(stage => sameMushafPath(paths[stage], fullPath)) || null;
}

function moveFileWithoutReplacing(source, destination) {
    // Reserve the destination when copying so an existing page is never overwritten.
    fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
    try {
        fs.unlinkSync(source);
    } catch (error) {
        try { fs.unlinkSync(destination); } catch (cleanupError) {
            console.error('Error removing the incomplete move destination:', cleanupError);
            throw new Error('Could not finish the move. Check both the original and Completed folders.');
        }
        throw error;
    }
}

function completePageFile(source, destination, riwayah, page, pageData) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    moveFileWithoutReplacing(source, destination);

    if (!isPageTasksCompleted(riwayah, page) && !createPageTasksCompletedJson(riwayah, page, pageData)) {
        try {
            moveFileWithoutReplacing(destination, source);
        } catch (error) {
            console.error('Error restoring page after a failed completion marker:', error);
            throw new Error('The file moved, but its task status could not be saved. Check the Completed folder.');
        }
        throw new Error('Could not record completion. The file was returned to its original folder.');
    }
    markRecentPageCompleted(source, destination);
}

async function moveToCompleted() {
    if (state.isCompletingPage || state.isExporting || state.isClosingPage) return;
    const { currentRiwayah: riwayah, currentPage: page, projectFolder, tasksFolder, fileSource } = state;
    if (!riwayah || !page || !projectFolder || !tasksFolder || typeof CSInterface === 'undefined') {
        showToast('Open a saved Mushaf page before completing it', 'error');
        return;
    }

    const csInterface = new CSInterface();
    const callHost = script => new Promise(resolve => csInterface.evalScript(script, resolve));
    let source;
    let closed = false;
    let completed = false;
    state.isCompletingPage = true;
    updatePageCompletionControls();
    showLoading(true);

    try {
        const activePath = await callHost('getActiveDocumentPath()');
        const paths = pageCompletionPaths(riwayah, page);
        source = [paths.inProgress, paths.review, paths.recheck].find(candidate => activePath && sameMushafPath(candidate, activePath));
        if (!source || !fs.existsSync(source)) throw new Error('Open the matching page from the project folder and try again.');
        if (fs.existsSync(paths.completed)) throw new Error('A file with this name already exists in Completed.');

        const pageData = loadPageData(riwayah, page);
        if (pageData.tasks.some(task => !task.completed)) throw new Error('Finish the remaining page tasks first.');

        const result = await callHost('saveAndCloseMushafPage(' + JSON.stringify(activePath) + ')');
        console.log('Save and close result:', result);
        if (result !== 'closed') throw new Error(result || 'Illustrator could not save and close this page.');
        closed = true;
        rememberWorkedPage(riwayah, page, activePath, 'saved');

        completePageFile(source, paths.completed, riwayah, page, pageData);
        completed = true;
        state.fileSource = null;
        if (authState.currentUser) {
            logActivity('move_to_completed', { file: path.basename(source), riwayah, pageNumber: Number(page) });
        }
        showToast('Page ' + page + ' moved to Completed', 'success');
    } catch (error) {
        console.error('Error completing page:', error);
        if (closed && !completed && source && fs.existsSync(source)) {
            await callHost('openDocument(' + JSON.stringify(source) + ')');
        }
        showToast(error.code === 'EEXIST' ? 'A file with this name already exists in Completed.' : error.message, 'error');
    } finally {
        state.isCompletingPage = false;
        invalidateQueueCache();
        showLoading(false);
        await refreshUI();
    }

    if (completed && state.autoOpenNextPage && ['review', 'inProgress'].includes(fileSource)) {
        maybeAutoOpenNextFile(fileSource, page);
    }
}
function maybeAutoOpenNextFile(source, lastPageStr) {
    try {
        var lastPageNum = lastPageStr ? parseInt(lastPageStr, 10) : 0;
        var selector = source === 'review' ? '.review-file-item' : '.in-progress-file-item';
        var containerId = source === 'review' ? 'reviewFilesList' : 'inProgressFilesList';
        var container = document.getElementById(containerId);
        if (!container) return;

        var items = Array.from(container.querySelectorAll(selector));
        if (items.length === 0) {
            showToast('No more files in ' + (source === 'review' ? 'Review queue' : 'In Progress'), 'info');
            return;
        }

        var nextItem = null;
        if (lastPageNum > 0) {
            for (var i = 0; i < items.length; i++) {
                var pageEl = items[i].querySelector('.page-number-small');
                var pageText = pageEl ? pageEl.textContent : '';
                var pageNum = parseInt(pageText, 10);
                if (!isNaN(pageNum) && pageNum > lastPageNum) {
                    nextItem = items[i];
                    break;
                }
            }
        }

        if (!nextItem) {
            nextItem = items[0];
        }

        nextItem.click();
        showToast('Opened next file from ' + (source === 'review' ? 'Review queue' : 'In Progress'), 'success');
    } catch (e) {
        console.error('Error auto-opening next file:', e);
    }
}
async function closePage(saveFirst = false) {
    if (state.isClosingPage || state.isCompletingPage || state.isExporting) return;
    const { currentRiwayah: riwayah, currentPage: page, currentDocumentPath: fullPath } = state;
    if (!riwayah || !page || !fullPath) {
        console.log('No file is currently open');
        return;
    }
    if (typeof CSInterface === 'undefined') {
        console.log('Extension not ready');
        return;
    }

    state.isClosingPage = true;
    showLoading(true);
    updateCloseButtonsState();
    let closed = false;
    try {
        const csInterface = new CSInterface();
        const script = 'saveAndCloseMushafPage(' + JSON.stringify(fullPath) + ', ' + saveFirst + ')';
        const result = await new Promise(resolve => csInterface.evalScript(script, resolve));
        if (result !== 'closed') {
            console.log('Error closing document: ' + result);
            showToast(result || 'Illustrator could not close the page.', 'error');
            return;
        }
        closed = true;
        console.log('Closed page ' + page);
        if (saveFirst) rememberWorkedPage(riwayah, page, fullPath, 'saved');
    } catch (error) {
        console.error('Error closing document:', error);
        showToast(error.message, 'error');
    } finally {
        state.isClosingPage = false;
        showLoading(false);
        updateCloseButtonsState();
    }
    if (closed) resetStateAfterClose();
}

function resetStateAfterClose() {
    state.currentRiwayah = null;
    state.currentPage = null;
    state.currentJuz = null;
    state.projectTasks = [];
    state.pageTasks = [];
    state.pageProjectCompletions = [];
    state.completedJsonCreated = false;
    state.lastDocName = '';
    state.fileSource = null;
    updateNavButtonsState();
    refreshUI();
}
function updateCloseButtonsState() {
    const closeBtn = document.getElementById('closePageBtn');
    const saveCloseBtn = document.getElementById('saveClosePageBtn');

    const hasFileOpen = Boolean(state.currentPage && state.currentDocumentPath && !state.isClosingPage);

    if (closeBtn) closeBtn.disabled = !hasFileOpen;
    if (saveCloseBtn) saveCloseBtn.disabled = !hasFileOpen;
}
function createRiwayah(name, tasks, duplicateFrom = null, color = '#9b59b6') {
    try {
        showLoading(true);
    
        // Save riwayah info (new object format)
        state.riwayahColors[name] = { color: color, arabicName: '' };
        saveRiwayahColors();
        
        fs.mkdirSync(path.join(state.tasksFolder, 'riwayah-tasks', name), { recursive: true });
        fs.mkdirSync(path.join(state.tasksFolder, 'page-tasks', name), { recursive: true });
        fs.mkdirSync(path.join(state.tasksFolder, 'completed', name), { recursive: true });
        fs.mkdirSync(path.join(state.tasksFolder, 'pt-completed', name), { recursive: true });
        fs.mkdirSync(path.join(state.tasksFolder, 'review-queue', name), { recursive: true });
        
        let taskList = [];
        if (duplicateFrom) {
            taskList = loadRiwayahTasks(duplicateFrom);
        } else if (tasks && tasks.length > 0) {
            taskList = tasks.map((title, index) => ({
                id: generateId('task'),
                title: title,
                completed: false,
                assigned: '',
                description: ''
            }));
        }
        
        saveRiwayahTasks(name, taskList);
        
        if (state.projectFolder) {
            const riwayahProjectPath = path.join(state.projectFolder, name);
            
            const ajzaPath = path.join(riwayahProjectPath, 'Ajza');
            for (let i = 1; i <= 30; i++) {
                const folderName = i.toString().padStart(2, '0');
                fs.mkdirSync(path.join(ajzaPath, folderName), { recursive: true });
            }
            
            fs.mkdirSync(path.join(riwayahProjectPath, 'Review Task'), { recursive: true });
            
            const recheckAjzaPath = path.join(riwayahProjectPath, 'Recheck', 'Ajza');
            for (let i = 1; i <= 30; i++) {
                const folderName = i.toString().padStart(2, '0');
                fs.mkdirSync(path.join(recheckAjzaPath, folderName), { recursive: true });
            }
            
            const completedAjzaPath = path.join(riwayahProjectPath, 'Completed', 'Ajza');
            for (let i = 1; i <= 30; i++) {
                const folderName = i.toString().padStart(2, '0');
                fs.mkdirSync(path.join(completedAjzaPath, folderName), { recursive: true });
            }
        }
        
        console.log(`Successfully created riwayah "${name}"`);
        showLoading(false);
        return true;
    } catch (e) {
        console.error('Error creating riwayah:', e);
        console.log('Failed to create riwayah: ' + e.message);
        showLoading(false);
        return false;
    }
}
async function findAndOpenFile(riwayah, pageNum, onError = message => showToast(message, 'error'), exactPath) {
    const paddedPage = String(pageNum).padStart(3, '0');
    try {
        if (!state.projectFolder) {
            console.log('Project folder not configured');
            throw new Error('Set the Mushaf Files Folder in Settings first.');
        }
        const paths = pageCompletionPaths(riwayah, paddedPage);
        const candidates = exactPath ? [exactPath] : [paths.review, paths.inProgress, paths.recheck, paths.completed];
        const found = candidates.find(file => fs.existsSync(file));
        if (!found) {
            console.log('File for page ' + paddedPage + ' (' + riwayah + ') not found in any location');
            throw new Error(exactPath ? 'The original file for page ' + paddedPage + ' was moved or removed.' : 'Page ' + paddedPage + ' was not found for this riwayah.');
        }
        if (typeof CSInterface === 'undefined') {
            console.log('Extension not ready');
            throw new Error('Illustrator is not ready to open the page.');
        }

        console.log('Opening ' + path.basename(found) + '…');
        const csInterface = new CSInterface();
        const result = await new Promise(resolve => csInterface.evalScript('openDocument(' + JSON.stringify(found) + ')', resolve));
        if (result !== 'success') {
            console.log('Failed to open file:', result);
            throw new Error('Illustrator could not open page ' + paddedPage + '. Check the file and try again.');
        }

        console.log('Opened from ' + path.dirname(found));
        state.currentRiwayah = riwayah;
        state.currentPage = paddedPage;
        state.currentJuz = getJuzFromPage(pageNum);
        updateNavButtonsState();
        setTimeout(refreshCurrentFileUI, 250);
        return true;
    } catch (error) {
        onError(error.message);
        return false;
    }
}

function moveRiwayahToRecheck(riwayah) {
    try {
        if (!state.projectFolder) {
            showToast('Project folder not configured', 'error');
            return false;
        }
        const completedBase = path.join(state.projectFolder, riwayah, 'Completed', 'Ajza');
        const recheckBase = path.join(state.projectFolder, riwayah, 'Recheck', 'Ajza');
        
        if (!fs.existsSync(completedBase)) {
            showToast('No completed folder found for this riwayah', 'error');
            return false;
        }
        
        let movedCount = 0;
        for (let i = 1; i <= 30; i++) {
            const juzFolder = i.toString().padStart(2, '0');
            const completedJuz = path.join(completedBase, juzFolder);
            const recheckJuz = path.join(recheckBase, juzFolder);
            
            if (!fs.existsSync(completedJuz)) continue;
            if (!fs.existsSync(recheckJuz)) {
                fs.mkdirSync(recheckJuz, { recursive: true });
            }
            
            const files = fs.readdirSync(completedJuz).filter(f => f.endsWith('.ai'));
            for (const file of files) {
                const src = path.join(completedJuz, file);
                const dest = path.join(recheckJuz, file);
                if (!fs.existsSync(dest)) {
                    fs.renameSync(src, dest);
                    movedCount++;
                }
            }
        }
        
        // Remove completed markers so files show as needing work again
        const completedTasksDir = path.join(state.tasksFolder, 'completed', riwayah);
        if (fs.existsSync(completedTasksDir)) {
            const completedFiles = fs.readdirSync(completedTasksDir).filter(f => f.endsWith('-completed.json'));
            for (const cf of completedFiles) {
                try { fs.unlinkSync(path.join(completedTasksDir, cf)); } catch (e) {}
            }
        }
        
        setRiwayahStatus(riwayah, 'recheck');
        invalidateQueueCache();
        showToast(`Moved ${movedCount} page(s) to Recheck for ${riwayah}`, 'success');
        return true;
    } catch (e) {
        console.error('Error moving riwayah to recheck:', e);
        showToast('Failed to move riwayah to recheck: ' + e.message, 'error');
        return false;
    }
}
