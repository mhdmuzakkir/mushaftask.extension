function moveToCompleted() {
    if (!state.currentRiwayah || !state.currentPage) {
        console.log('No file open');
        return;
    }
    
    if (isPageCompleted(state.currentRiwayah, state.currentPage)) {
        console.log('Page is already completed - closing file');
        closePage(true);
        return;
    }
    
    if (!state.projectFolder) {
        console.log('Project folder not configured');
        return;
    }
    
    showLoading(true);
    
    if (typeof CSInterface !== 'undefined') {
        var csInterface = new CSInterface();
        
        csInterface.evalScript('saveActiveDocument()', function(saveResult) {
            console.log('Save result:', saveResult);
            
            if (saveResult === 'saved' || saveResult === 'null') {
                proceedWithMove();
            } else {
                console.log('Error saving document: ' + saveResult);
                showLoading(false);
            }
        });
    } else {
        proceedWithMove();
    }
    
    function proceedWithMove() {
        // FIX: Always create pt-completed.json before moving so file clears from review queue
        if (!isPageTasksCompleted(state.currentRiwayah, state.currentPage)) {
            createPageTasksCompletedJson(state.currentRiwayah, state.currentPage);
        }
        
        try {
            const juz = state.currentJuz.toString().padStart(2, '0');
            const riwayah = state.currentRiwayah;
            const page = state.currentPage;
            
            const ajzaSourceFile = path.join(state.projectFolder, riwayah, 'Ajza', juz, `${page}-${riwayah}.ai`);
            const reviewSourceFile = path.join(state.projectFolder, riwayah, 'Review Task', `${page}-${riwayah}.ai`);
            const recheckSourceFile = path.join(state.projectFolder, riwayah, 'Recheck', 'Ajza', juz, `${page}-${riwayah}.ai`);
            const completedSourceFile = path.join(state.projectFolder, riwayah, 'Completed', 'Ajza', juz, `${page}-${riwayah}.ai`);
            
            const destFolder = path.join(state.projectFolder, riwayah, 'Completed', 'Ajza', juz);
            const destFile = path.join(destFolder, `${page}-${riwayah}.ai`);
            
            let sourceFile = null;
            let sourceLocation = '';
            
            if (fs.existsSync(ajzaSourceFile)) {
                sourceFile = ajzaSourceFile;
                sourceLocation = 'Ajza';
            } else if (fs.existsSync(reviewSourceFile)) {
                sourceFile = reviewSourceFile;
                sourceLocation = 'Review Task';
            } else if (fs.existsSync(recheckSourceFile)) {
                sourceFile = recheckSourceFile;
                sourceLocation = 'Recheck';
            } else if (fs.existsSync(completedSourceFile)) {
                console.log('File already in Completed folder - closing');
                closeDocumentAndReset('Completed');
                return;
            }
            
            // FIX: File existence validation
            if (!sourceFile || !fs.existsSync(sourceFile)) {
                console.error('Source file not found:', sourceFile);
                refreshUI();
                showLoading(false);
                return;
            }
            
            if (!fs.existsSync(destFolder)) {
                fs.mkdirSync(destFolder, { recursive: true });
            }
            
            if (fs.existsSync(destFile)) {
                console.log('File already exists in Completed - closing');
                closeDocumentAndReset('Completed');
                return;
            }
            
            fs.renameSync(sourceFile, destFile);
            closeDocumentAndReset(sourceLocation);
            
        } catch (e) {
            console.error('Error moving file:', e);
            console.log('Failed to move file: ' + e.message);
            showLoading(false);
        }
    }
    
    function closeDocumentAndReset(sourceLocation) {
        if (typeof CSInterface !== 'undefined') {
            var csInterface = new CSInterface();
            csInterface.evalScript('closeActiveDocumentNoSave()', function(result) {
                if (sourceLocation) {
                    console.log(`Closed page ${state.currentPage} (${sourceLocation})`);
                }
                resetState();
            });
        } else {
            if (sourceLocation) {
                console.log(`Closed page ${state.currentPage}`);
            }
            resetState();
        }
    }
    
    function resetState() {
        const source = state.fileSource;
        const movedPage = state.currentPage;
        const movedRiwayah = state.currentRiwayah;
        state.currentRiwayah = null;
        state.currentPage = null;
        window.refreshReaderView(null, null);
        state.currentJuz = null;
        state.projectTasks = [];
        state.pageTasks = [];
        state.pageProjectCompletions = [];
        state.completedJsonCreated = false;
        state.fileSource = null;
        updateNavButtonsState();
        invalidateQueueCache();
        // Log activity for completed page
        if (movedPage && movedRiwayah && authState.currentUser) {
            logActivity('move_to_completed', {
                file: `${movedPage}-${movedRiwayah}.ai`,
                riwayah: movedRiwayah,
                pageNumber: parseInt(movedPage, 10)
            });
        }
        refreshUI();
        showLoading(false);
        
        // Auto-open next file from queue if setting is enabled
        if (state.autoOpenNextPage && source) {
            setTimeout(() => maybeAutoOpenNextFile(source, movedPage), 500);
        }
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
function closePage(saveFirst = false) {
    if (!state.currentRiwayah || !state.currentPage) {
        console.log('No file is currently open');
        return;
    }

    if (typeof CSInterface === 'undefined') {
        console.log('Extension not ready');
        return;
    }

    const csInterface = new CSInterface();

    if (saveFirst) {
        showLoading(true);
        csInterface.evalScript('saveActiveDocument()', function(saveResult) {
            showLoading(false);
            if (saveResult === 'saved' || saveResult === 'null') {
                proceedToClose();
            } else {
                console.log('Error saving document: ' + saveResult);
            }
        });
    } else {
        proceedToClose();
    }

    function proceedToClose() {
        csInterface.evalScript('closeActiveDocumentNoSave()', function(result) {
            if (result === 'success' || result === 'null') {
                console.log(`Closed page ${state.currentPage}`);
                resetStateAfterClose();
            } else {
                console.log('Error closing document: ' + result);
            }
        });
    }
}
function resetStateAfterClose() {
    state.currentRiwayah = null;
    state.currentPage = null;
    window.refreshReaderView(null, null);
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

    const hasFileOpen = !!state.currentPage;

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
function findAndOpenFile(riwayah, pageNum) {
    if (!state.projectFolder) {
        console.log('Project folder not configured');
        return;
    }
    
    const juz = getJuzFromPage(pageNum);
    const paddedPage = pageNum.toString().padStart(3, '0');
    const fileName = `${paddedPage}-${riwayah}.ai`;
    const juzFolder = juz.toString().padStart(2, '0');
    
    const locations = [
        {
            path: path.join(state.projectFolder, riwayah, 'Review Task', fileName),
            label: 'Review Task',
            status: 'review',
            display: 'Review Task'
        },
        {
            path: path.join(state.projectFolder, riwayah, 'Ajza', juzFolder, fileName),
            label: `Ajza/${juzFolder}`,
            status: 'in-progress',
            display: `Ajza/${juzFolder}`
        },
        {
            path: path.join(state.projectFolder, riwayah, 'Recheck', 'Ajza', juzFolder, fileName),
            label: `Recheck/Ajza/${juzFolder}`,
            status: 'recheck',
            display: `Recheck/Ajza/${juzFolder}`
        },
        {
            path: path.join(state.projectFolder, riwayah, 'Completed', 'Ajza', juzFolder, fileName),
            label: `Completed/Ajza/${juzFolder}`,
            status: 'completed',
            display: `Completed/Ajza/${juzFolder}`
        }
    ];
    
    const found = locations.find(loc => fs.existsSync(loc.path));
    
    if (!found) {
        console.log(`File ${fileName} not found in any location`);
        return;
    }
    
    state.currentRiwayah = riwayah;
    state.currentPage = paddedPage;
    window.refreshReaderView(paddedPage, riwayah);
    state.currentJuz = juz;
    
    updateLocationDisplay(found.label, found.status, found.display);
    
    if (typeof CSInterface !== 'undefined') {
        console.log(`Opening ${fileName}...`);
        const csInterface = new CSInterface();
        const escapedPath = found.path.replace(/\\/g, '\\\\');
        
        csInterface.evalScript('openDocument("' + escapedPath + '")', function(result) {
            if (result === 'success') {
                console.log(`Opened from ${found.label}`);
                updateNavButtonsState();
                setTimeout(() => {
                    loadPageTasksForCurrent();
                    refreshCurrentFileUI();
                }, 1000);
            } else {
                console.log('Failed to open file');
                showToast('Failed to open file', 'error');
            }
        });
    } else {
        console.log('Extension not ready');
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
