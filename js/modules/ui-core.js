function updateProgress() {
    const mergedProjectTasks = state.projectTasks.map(task => ({
        ...task,
        completed: state.pageProjectCompletions.includes(task.id)
    }));
    
    const allTasks = [...mergedProjectTasks, ...state.pageTasks];
    const total = allTasks.length;
    const completed = allTasks.filter(t => t.completed).length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    document.getElementById('progressFill').style.width = `${percentage}%`;
    document.getElementById('progressText').textContent = `${percentage}%`;
    
    updatePageTasksSubmitButton();
    updatePageCompletionControls();
}
function renderTaskList(containerId, tasks, isPageTask = false, showCompleteAll = false, isPlainList = false) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    
    const isFileDone = isPageCompleted(state.currentRiwayah, state.currentPage);
    
    if (showCompleteAll && tasks.length > 0 && !isPageTask && !isFileDone && !isPlainList) {
        const allCompleted = tasks.every(t => t.completed);
        const completeAllBtn = document.createElement('button');
        completeAllBtn.className = 'btn-complete-all';
        completeAllBtn.textContent = allCompleted ? 'Uncheck All' : 'Complete All';
        completeAllBtn.id = 'completeAllBtn';
        
        completeAllBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            e.preventDefault();
            toggleCompleteAll(false);
        });
        
        container.appendChild(completeAllBtn);
    }
    
    if (tasks.length === 0) {
        container.innerHTML += '<p class="empty-state">No tasks</p>';
        return;
    }
    
    tasks.forEach((task, index) => {
        const taskDiv = document.createElement('div');
        taskDiv.className = isPlainList ? 'task-item task-plain-item' : `task-item ${task.completed ? 'completed' : ''}`;
        taskDiv.dataset.index = index;
        taskDiv.dataset.ispage = isPageTask;
        taskDiv.dataset.taskid = task.id;
        
        const titleClass = containsArabic(task.title) ? 'task-title arabic-text' : 'task-title';
        const descClass = containsArabic(task.description) ? 'task-description arabic-text' : 'task-description';
        
        if (isPlainList) {
            // Plain list mode: no checkbox, no complete-all, just text
            taskDiv.innerHTML = `
                <div class="task-content">
                    <div class="${titleClass}">${escapeHtml(task.title)}</div>
                    ${task.description ? `<div class="${descClass}">${escapeHtml(task.description)}</div>` : ''}
                </div>
                ${task.description ? `<button class="task-toggle">&#9662;</button>` : ''}
            `;
            
            // Allow description toggle in plain mode
            const toggleBtn = taskDiv.querySelector('.task-toggle');
            if (toggleBtn) {
                toggleBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    taskDiv.classList.toggle('expanded');
                    this.innerHTML = taskDiv.classList.contains('expanded') ? '&#9652;' : '&#9662;';
                });
            }
        } else {
            taskDiv.innerHTML = `
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} ${isFileDone ? 'disabled' : ''}>
                <div class="task-content">
                    <div class="${titleClass}">${escapeHtml(task.title)}</div>
                    ${task.assigned ? `<div class="task-meta">Assigned: ${escapeHtml(task.assigned)}</div>` : ''}
                    ${task.description ? `<div class="${descClass}">${escapeHtml(task.description)}</div>` : ''}
                </div>
                ${task.description ? `<button class="task-toggle">&#9662;</button>` : ''}
            `;
            
            if (!isFileDone) {
                taskDiv.addEventListener('click', function(e) {
                    if (e.target.classList.contains('task-checkbox') || 
                        e.target.classList.contains('task-toggle')) {
                        return;
                    }
                    
                    const checkbox = this.querySelector('.task-checkbox');
                    checkbox.checked = !checkbox.checked;
                    handleTaskToggle(index, isPageTask, task.id, checkbox.checked, this);
                });
                
                const checkbox = taskDiv.querySelector('.task-checkbox');
                checkbox.addEventListener('change', function(e) {
                    e.stopPropagation();
                    handleTaskToggle(index, isPageTask, task.id, this.checked, taskDiv);
                });
                
                const toggleBtn = taskDiv.querySelector('.task-toggle');
                if (toggleBtn) {
                    toggleBtn.addEventListener('click', function(e) {
                        e.stopPropagation();
                        taskDiv.classList.toggle('expanded');
                        this.innerHTML = taskDiv.classList.contains('expanded') ? '&#9652;' : '&#9662;';
                    });
                }
            }
        }
        
        container.appendChild(taskDiv);
    });
}
function containsArabic(text) {
    if (!text) return false;
    return /[\u0600-\u06FF]/.test(text);
}
function populateRiwayahDropdown() {
    const selects = [document.getElementById('riwayahSelect'), document.getElementById('goToRiwayahSelect')];
    if (!state.tasksFolder) return;
    
    const currentSelection = selects[0] ? selects[0].value : '';
    
    selects.forEach(select => {
        if (!select) return;
        while (select.options.length > 1) {
            select.remove(1);
        }
    });
    
    try {
        if (fs.existsSync(state.tasksFolder)) {
           const riwayahTasksPath = path.join(state.tasksFolder, 'riwayah-tasks');
            if (!fs.existsSync(riwayahTasksPath)) return;
            const riwayahs = fs.readdirSync(riwayahTasksPath, { withFileTypes: true })
                .filter(dirent => dirent.isDirectory())
                .map(dirent => dirent.name)
            
            selects.forEach(select => {
                if (!select) return;
                riwayahs.forEach(riwayah => {
                    const option = document.createElement('option');
                    option.value = riwayah;
                    option.textContent = getRiwayahDisplayName(riwayah);
                    select.appendChild(option);
                });
            });
        }
    } catch (e) {
        console.error('Error loading riwayahs:', e);
    }
    
    if (state.lastSelectedRiwayah && !state.currentRiwayah) {
        selects.forEach(select => {
            if (select) select.value = state.lastSelectedRiwayah;
        });
        state.currentRiwayah = state.lastSelectedRiwayah;
    } else if (currentSelection) {
        selects.forEach(select => {
            if (select) select.value = currentSelection;
        });
    }
    
    updateRiwayahStatusBadge(state.currentRiwayah);
}
function handleRiwayahChange(e) {
    const selectedRiwayah = e.target.value;
    if (!selectedRiwayah) return;
    
    state.currentRiwayah = selectedRiwayah;
    state.lastSelectedRiwayah = selectedRiwayah;
    saveSettings();
    state.projectTasks = loadRiwayahTasks(selectedRiwayah);
    updateRiwayahStatusBadge(selectedRiwayah);
    
    console.log(`Selected ${selectedRiwayah}. Type a page number and click Go to open.`);
}

function updateRiwayahStatusBadge(riwayah) {
    const badge = document.getElementById('riwayahStatusBadge');
    if (!badge) return;
    if (!riwayah) {
        badge.classList.add('hidden');
        return;
    }
    const status = getRiwayahStatus(riwayah);
    badge.textContent = status;
    badge.className = 'riwayah-status-badge status-' + status;
    badge.classList.remove('hidden');
}
function showNavigateError(message = '', field) {
    const error = document.getElementById('navigatePageError');
    const popup = document.getElementById('navigatePopup');
    popup.querySelector('[aria-invalid="true"]')?.removeAttribute('aria-invalid');
    error.textContent = message;
    error.classList.toggle('hidden', !message);
    if (message && field && !popup.classList.contains('hidden')) {
        field.setAttribute('aria-invalid', 'true');
        field.focus({ preventScroll: true });
    }
}

async function handlePageSubmit() {
    const pageInput = document.getElementById('goToPageInput');
    const surahInput = document.getElementById('goToSurahInput');
    const ayahInput = document.getElementById('goToAyahInput');
    const ayahSelect = document.getElementById('goToAyahSelect');
    const riwayahSelect = document.getElementById('goToRiwayahSelect');
    const button = document.getElementById('goPageBtn');
    if (button.disabled) return;

    const riwayah = riwayahSelect.value;
    if (!riwayah) {
        showNavigateError('Choose a riwayah.', riwayahSelect);
        return;
    }

    const pageEntry = pageInput.value.trim();
    const surah = Number(surahInput.value);
    const ayah = Number(ayahInput.value || ayahSelect.value);
    let page;
    let field = pageInput;
    if (pageEntry) {
        page = Number(pageEntry);
        if (!/^[0-9]{1,3}$/.test(pageEntry) || page < 1 || page > 604) {
            showNavigateError('Enter a page number from 1 to 604.', pageInput);
            return;
        }
    } else if (surah || ayah) {
        field = ayahInput;
        if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
            showNavigateError('Enter a Surah number from 1 to 114.', surahInput);
            return;
        }
        if (!Number.isInteger(ayah) || ayah < 1) {
            showNavigateError('Enter an Ayah number.', ayahInput);
            return;
        }
        console.log('Looking up Surah ' + surah + ', Ayah ' + ayah + '…');
        page = findPageFromSurahAyah(surah, ayah);
        if (!page) {
            showNavigateError('This Surah and Ayah could not be located.', ayahInput);
            return;
        }
    } else {
        showNavigateError('Enter a page number or choose a Surah and Ayah.', pageInput);
        return;
    }

    showNavigateError();
    button.disabled = true;
    try {
        console.log('Opening page ' + page + ' for ' + riwayah);
        if (await findAndOpenFile(riwayah, page, message => showNavigateError(message, field))) {
            state.lastSelectedRiwayah = riwayah;
            state.lastSearchedSurah = pageEntry ? null : surah;
            state.lastSearchedAyah = pageEntry ? null : ayah;
            state.fileSource = 'direct';
            saveSettings();
            pageInput.value = '';
            switchTab('home');
        }
    } finally {
        button.disabled = false;
    }
}

function updateLocationDisplay(label, status, displayPath) {
    const fileLocation = document.getElementById('fileLocation');
    const fileStatus = document.getElementById('fileStatus');
    const juzInfo = document.getElementById('juzInfo');
    const currentPageDisplay = document.getElementById('currentPageDisplay');
    const currentRiwayahDisplay = document.getElementById('currentRiwayahDisplay');
    const pathBar = document.querySelector('.file-path-bar');
    
    if (currentPageDisplay) {
        currentPageDisplay.textContent = `${state.currentPage}`;
        currentPageDisplay.classList.add('active');
    }
    
    if (currentRiwayahDisplay && state.currentRiwayah) {
        currentRiwayahDisplay.textContent = getRiwayahDisplayName(state.currentRiwayah);
        currentRiwayahDisplay.classList.add('active');
        // Apply riwayah color
        const color = getRiwayahColor(state.currentRiwayah);
        currentRiwayahDisplay.style.background = `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)`;
        currentRiwayahDisplay.style.color = color;
        currentRiwayahDisplay.style.borderColor = color;
    } else if (currentRiwayahDisplay) {
        currentRiwayahDisplay.textContent = 'الرواية';
        currentRiwayahDisplay.classList.remove('active');
        currentRiwayahDisplay.style = '';
    }
    
    if (fileLocation) {
        fileLocation.textContent = displayPath || label;
        fileLocation.className = 'file-path ' + status;
    }
    
    if (fileStatus) {
        fileStatus.textContent = status.replace('-', ' ');
        fileStatus.className = 'status-indicator ' + status;
    }
    
    if (juzInfo) {
        juzInfo.textContent = 'Juz ' + state.currentJuz;
    }
    
    if (pathBar) {
        pathBar.classList.remove('has-review', 'has-progress', 'has-completed');
        pathBar.classList.add('has-' + status);
    }
}
function updatePageCompletionControls() {
    const button = document.getElementById('completePageBtn');
    const summary = document.getElementById('pageTaskSummary');
    const remaining = state.pageTasks.filter(task => !task.completed).length;
    const hasPage = Boolean(state.currentPage && state.currentRiwayah);
    const status = document.getElementById('fileStatus').classList;
    const completed = status.contains('completed');
    const outsideProject = status.contains('outside-project');
    window.refreshReaderView(state.currentPage, state.currentRiwayah);
    document.querySelector('#homeTab .workspace-card').classList.toggle('has-page', hasPage);
    document.querySelector('#homeTab .tasks-card').classList.toggle('hidden', !hasPage);
    summary.textContent = hasPage
        ? (completed ? 'Page completed' : outsideProject ? 'Open the page from the project folder to complete it'
            : remaining ? remaining + (remaining === 1 ? ' page task left' : ' page tasks left') : 'No open page tasks')
        : '';
    summary.classList.toggle('hidden', !hasPage);
    document.getElementById('pageWorkOverview').classList.toggle('hidden', hasPage);
    button.classList.toggle('hidden', !hasPage || completed || outsideProject);
    button.disabled = remaining > 0 || !!state.isCompletingPage;
    const completeLabel = state.isCompletingPage ? 'Completing…'
        : state.autoOpenNextPage && ['review', 'inProgress'].includes(state.fileSource) ? 'Save, complete & open next'
        : 'Save & complete';
    button.title = completeLabel;
    button.setAttribute('aria-label', completeLabel);
}

async function refreshCurrentFileUI(documentInfo) {
    if (state.isCompletingPage || state.isExporting || state.isClosingPage) return;
    console.log('Refreshing current file UI at', new Date().toLocaleTimeString());
    
    const docInfo = documentInfo === undefined ? await getActiveDocumentInfo() : documentInfo;
    if (docInfo === undefined || state.isCompletingPage || state.isExporting || state.isClosingPage) return;
    const previousPath = state.currentDocumentPath;
    state.currentDocumentPath = docInfo ? docInfo.fullPath : null;
    state.currentDocumentRiwayah = docInfo ? docInfo.riwayah : null;
    
    if (!docInfo && state.lastDocName) {
        console.log('Tab closed:', state.lastDocName);
        state.currentRiwayah = null;
        state.currentPage = null;
        state.currentJuz = null;
        state.lastDocName = '';
    }
    
    if (docInfo && state.lastDocName && docInfo.riwayah + '-' + docInfo.page !== state.lastDocName.replace('.ai', '')) {
        console.log('Tab changed from', state.lastDocName, 'to', docInfo.riwayah + '-' + docInfo.page);
    }
    
    if (docInfo && !state.lastDocName) {
        console.log('New file opened:', docInfo.riwayah + '-' + docInfo.page);
        // If file source wasn't set by queue click, mark as direct open
        if (!state.fileSource) {
            state.fileSource = 'direct';
        }
    }
    
    if (docInfo) {
        state.lastDocName = docInfo.page + '-' + docInfo.riwayah + '.ai';
    } else {
        state.lastDocName = '';
    }
    
    restoreCollapsedSections();
    
    if (!docInfo) state.currentDocumentWork = null;
    if (docInfo && state.tasksFolder) {
        state.currentRiwayah = docInfo.riwayah;
        state.currentPage = docInfo.page.toString().padStart(3, '0');
        state.currentJuz = getJuzFromPage(docInfo.page);
        state.completedJsonCreated = false;
        
        const riwayahSelect = document.getElementById('riwayahSelect');
        if (riwayahSelect) riwayahSelect.value = state.currentRiwayah;
        
        const juzFolder = String(state.currentJuz).padStart(2, '0');
        const stage = mushafPageStage(docInfo.riwayah, docInfo.page, docInfo.fullPath);
        const locations = {
            review: { label: 'Review Task', status: 'review' },
            recheck: { label: 'Recheck/Ajza/' + juzFolder, status: 'recheck' },
            completed: { label: 'Completed/Ajza/' + juzFolder, status: 'completed' },
            inProgress: { label: 'Ajza/' + juzFolder, status: 'in-progress' }
        };
        const location = locations[stage] || { label: 'Outside project', status: 'outside-project' };
        updateLocationDisplay(location.label, location.status, location.label);
        trackActiveMushafPage(docInfo, stage);
        if (stage && previousPath !== docInfo.fullPath && state.lastSelectedRiwayah !== docInfo.riwayah) {
            state.lastSelectedRiwayah = docInfo.riwayah;
            saveSettings();
        }
        
        state.projectTasks = loadRiwayahTasks(state.currentRiwayah);
        const pageData = loadPageData(state.currentRiwayah, state.currentPage);
        state.pageTasks = pageData.tasks;
        state.pageProjectCompletions = pageData.completedProjectTasks;
        
        if (pageData.isCompleted) {
            state.pageProjectCompletions = state.projectTasks.map(t => t.id);
        }
        
        document.getElementById('projectTasks').innerHTML = '';
        document.getElementById('pageTasks').innerHTML = '';
        
        const displayProjectTasks = state.projectTasks.map(task => ({
            ...task,
            completed: state.pageProjectCompletions.includes(task.id)
        }));
        
        renderTaskList('projectTasks', displayProjectTasks, false, true, true);
        renderTaskList('pageTasks', state.pageTasks, true, false);
        updateProgress();
        updatePageTasksSubmitButton();
        if (pageData.isCompleted) {
            console.log('This page is already completed');
        }
        
    } else {
        state.currentPage = null;
        state.currentJuz = null;
        state.pageTasks = [];
        const riwayahSelect = document.getElementById('riwayahSelect');
        const currentPageDisplay = document.getElementById('currentPageDisplay');
        const fileLocation = document.getElementById('fileLocation');
        const fileStatus = document.getElementById('fileStatus');
        const juzInfo = document.getElementById('juzInfo');
        const pathBar = document.querySelector('.file-path-bar');
        
        if (riwayahSelect && state.lastSelectedRiwayah) {
            riwayahSelect.value = state.lastSelectedRiwayah;
            state.currentRiwayah = state.lastSelectedRiwayah;
        } else if (riwayahSelect) {
            riwayahSelect.value = '';
        }
        
        if (currentPageDisplay) {
            currentPageDisplay.textContent = '-';
            currentPageDisplay.classList.remove('active');
        }
        if (fileLocation) {
            fileLocation.textContent = '-';
            fileLocation.className = 'file-path';
        }
        if (fileStatus) {
            fileStatus.textContent = '';
            fileStatus.className = 'status-indicator';
        }
        if (juzInfo) juzInfo.textContent = 'Juz -';
        if (pathBar) {
            pathBar.classList.remove('has-review', 'has-progress', 'has-completed');
        }
        
        document.getElementById('projectTasks').innerHTML = '<p class="empty-state">Open a Mushaf file to view tasks</p>';
        document.getElementById('pageTasks').innerHTML = '<p class="empty-state">No page-specific tasks</p>';
        document.getElementById('progressFill').style.width = '0%';
        document.getElementById('progressText').textContent = '0%';
        document.getElementById('submitPageTasksBtn')?.classList.add('hidden');
    }

    updateCloseButtonsState();
    updateNavButtonsState();
    
    updatePageCompletionControls();
    if (!state.currentPage) renderPageWorkOverview(Boolean(previousPath));
}
function recentMushafPagesKey() {
    if (!authState.currentUser || !state.projectFolder) return null;
    return 'mushafRecentPages:' + authState.currentUser.toLowerCase() + ':' + path.normalize(state.projectFolder).toLowerCase();
}

function recentMushafPages() {
    const key = recentMushafPagesKey();
    if (!key) return [];
    try {
        const stored = localStorage.getItem(key);
        if (stored !== null) {
            const pages = JSON.parse(stored);
            if (Array.isArray(pages)) return pages.filter(item => typeof item?.riwayah === 'string' && Number.isInteger(item.page));
        }
    } catch (error) { console.error('Could not read recent Mushaf pages:', error); }

    const recent = [];
    for (const entry of loadActivityLog().slice().reverse()) {
        const page = Number(entry.pageNumber);
        if (entry.action !== 'move_to_completed' || !entry.riwayah || !Number.isInteger(page) || page < 1 || page > 604) continue;
        const riwayah = entry.riwayah;
        const location = pageCompletionPaths(riwayah, String(page).padStart(3, '0'));
        if (!fs.existsSync(location.completed) || recent.some(item => item.riwayah.toLowerCase() === riwayah.toLowerCase() && item.page === page)) continue;
        recent.push({ riwayah, page, fullPath: location.completed, stage: 'completed', action: 'completed', timestamp: entry.timestamp });
        if (recent.length === 3) break;
    }
    storeRecentMushafPages(key, recent);
    return recent;
}

function storeRecentMushafPages(key, pages) {
    try {
        localStorage.setItem(key, JSON.stringify(pages.slice(0, 3)));
    } catch (error) {
        console.error('Could not save recent Mushaf pages:', error);
    }
}

function rememberWorkedPage(riwayah, pageNumber, fullPath, action, stage = mushafPageStage(riwayah, pageNumber, fullPath)) {
    const key = recentMushafPagesKey();
    const page = Number(pageNumber);
    if (!key || !stage || !Number.isInteger(page) || page < 1 || page > 604) return;
    const others = recentMushafPages().filter(item => item.fullPath
        ? !sameMushafPath(item.fullPath, fullPath)
        : item.riwayah.toLowerCase() !== riwayah.toLowerCase() || item.page !== page);
    storeRecentMushafPages(key, [{ riwayah, page, fullPath, stage, action, timestamp: Date.now() }, ...others]);
}

function markRecentPageCompleted(source, destination) {
    const key = recentMushafPagesKey();
    if (!key) return;
    const recent = recentMushafPages();
    const item = recent.find(page => page.fullPath && sameMushafPath(page.fullPath, source));
    if (!item) return;
    const others = recent.filter(page => page !== item && !(page.fullPath && sameMushafPath(page.fullPath, destination)));
    storeRecentMushafPages(key, [{ ...item, fullPath: destination, stage: 'completed', action: 'completed', timestamp: Date.now() }, ...others]);
}

function trackActiveMushafPage(info, stage) {
    const key = recentMushafPagesKey();
    if (!key || !stage) {
        state.currentDocumentWork = null;
        return;
    }

    const previous = state.currentDocumentWork;
    const sameDocument = previous?.key === key && sameMushafPath(previous.fullPath, info.fullPath);
    if (sameDocument && previous.saved === info.saved) return;

    let modified = null;
    try { modified = fs.statSync(info.fullPath).mtimeMs; } catch (error) { console.warn('Could not read Mushaf page save time:', error.message); }
    state.currentDocumentWork = { key, fullPath: info.fullPath, saved: info.saved, modified };
    if (!sameDocument) {
        rememberWorkedPage(info.riwayah, info.page, info.fullPath, 'opened', stage);
    } else if (previous.saved === false && info.saved === true && modified !== null && previous.modified !== null && modified > previous.modified) {
        rememberWorkedPage(info.riwayah, info.page, info.fullPath, 'saved', stage);
    }
}

function getNextWorkPages() {
    if (!state.tasksFolder || !state.projectFolder || !authState.currentUser) return [];

    const user = authState.currentUser.trim().toLowerCase();
    const pages = new Map();
    const taskFilesByRiwayah = new Map();
    const priorities = { review: 0, recheck: 1, inProgress: 2 };
    const candidates = [
        ...(state.cachedReviewFiles || []).map(file => ({ ...file, stage: 'review' })),
        ...(state.cachedInProgressFiles || []).map(file => ({ ...file, stage: file.isRecheck ? 'recheck' : 'inProgress' }))
    ];

    for (const file of candidates) {
        if (file.page < 1 || file.page > 604 || !Number.isInteger(file.page)) continue;
        const key = file.riwayah.toLowerCase() + ':' + file.page;
        if (pages.has(key)) continue;
        pages.set(key, null);

        if (!taskFilesByRiwayah.has(file.riwayah)) {
            const folder = path.join(state.tasksFolder, 'page-tasks', file.riwayah);
            taskFilesByRiwayah.set(file.riwayah, new Set(fs.existsSync(folder) ? fs.readdirSync(folder) : []));
        }
        const recorded = taskFilesByRiwayah.get(file.riwayah).has(file.pageFormatted + '-tasks.json');
        const tasks = recorded ? loadPageData(file.riwayah, file.pageFormatted, file.stage === 'review').tasks : [];
        const assignment = file.stage === 'review' ? getAssignedUserForPage(file.page, file.riwayah) : file.assignedUser;
        const owner = (assignment || '').trim().toLowerCase();
        const pending = tasks.filter(task => !task.completed);
        const assignedTo = task => String(task.assigned || '').trim().toLowerCase();
        const mine = pending.filter(task => assignedTo(task) === user);
        const available = pending.filter(task => !assignedTo(task));

        if (owner && owner !== user && !mine.length) continue;
        const actionable = owner && owner !== user ? mine : [...mine, ...available];
        if (pending.length && !actionable.length) continue;

        const titles = actionable.map(task => task.title || 'Untitled page task');
        const nextAction = file.stage === 'review' ? (tasks.length ? 'Submit reviewed tasks' : 'Review page')
            : file.stage === 'recheck' ? 'Recheck page'
            : tasks.length ? 'Ready to save and complete' : 'Continue page layout';
        pages.set(key, {
            ...file,
            priority: owner === user || mine.length ? 0 : 1,
            titles,
            nextAction
        });
    }

    const currentRiwayah = (state.lastSelectedRiwayah || '').toLowerCase();
    const riwayahPriority = file => file.riwayah.toLowerCase() === currentRiwayah ? 0 : 1;
    const actionable = Array.from(pages.values()).filter(Boolean);
    const priority = actionable.some(file => file.priority === 0) ? 0 : 1;
    return actionable.filter(file => file.priority === priority).sort((a, b) =>
        priorities[a.stage] - priorities[b.stage] ||
        riwayahPriority(a) - riwayahPriority(b) ||
        a.page - b.page ||
        a.riwayah.localeCompare(b.riwayah)
    ).slice(0, 3);
}

function recentActionLabel(item) {
    const action = { opened: 'Opened', saved: 'Saved', completed: 'Completed' }[item.action];
    if (!action) return 'File path not recorded';
    const when = new Date(item.timestamp);
    if (Number.isNaN(when.getTime())) return action;
    return action + (when.toDateString() === new Date().toDateString() ? ' today' : ' · ' + when.toLocaleDateString());
}

function renderWorkCards(list, items) {
    const cards = items.map(item => ({
        ...item,
        surahInfo: item.surahInfo || getSurahInfoFromPage(item.page),
        riwayahLabel: getRiwayahDisplayName(item.riwayah),
        color: getRiwayahColor(item.riwayah)
    }));
    const signature = JSON.stringify(cards);
    if (list.dataset.pages === signature) return;
    list.dataset.pages = signature;
    list.textContent = '';

    const appendSpan = (parent, className, text) => {
        const span = document.createElement('span');
        span.className = className;
        span.textContent = text;
        parent.appendChild(span);
        return span;
    };

    for (const item of cards) {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'work-row review-file-item';
        button.style.setProperty('--work-riwayah-color', item.color);
        appendSpan(button, 'ai-icon', 'Ai').setAttribute('aria-hidden', 'true');
        const content = appendSpan(button, 'file-info work-file-info', '');
        const surahs = appendSpan(content, 'work-surah-names', '');
        if (item.surahInfo?.primarySurah) {
            appendSpan(surahs, 'surah-name primary', item.surahInfo.primarySurah).setAttribute('aria-label', 'Surah ' + item.surahInfo.fromSurah);
            if (item.surahInfo.secondarySurah) {
                appendSpan(surahs, 'surah-name secondary', item.surahInfo.secondarySurah).setAttribute('aria-label', 'Surah ' + item.surahInfo.toSurah);
            }
        }
        const pageDetails = appendSpan(content, 'work-page-details', '');
        appendSpan(pageDetails, 'page-number-small', String(item.page).padStart(3, '0'));
        appendSpan(pageDetails, 'work-riwayah-name', item.riwayahLabel);

        if (item.isRecent) {
            const location = { review: 'Review', recheck: 'Recheck', inProgress: 'In progress', completed: 'Completed' }[item.stage];
            if (location && item.stage !== 'completed') appendSpan(pageDetails, 'work-riwayah-name', location);
            if (item.resume) appendSpan(pageDetails, 'work-resume-label', 'Resume');
            appendSpan(content, 'work-task', recentActionLabel(item));
            if (!item.fullPath) button.disabled = true;
            else button.title = item.fullPath;
        } else if (item.stage) {
            const badge = item.stage === 'review' ? ['review-badge-text', 'REVIEW']
                : item.stage === 'recheck' ? ['recheck-badge', 'RECHECK'] : ['progress-badge', 'IN PROGRESS'];
            appendSpan(pageDetails, badge[0], badge[1]);
            if (item.priority === 1) appendSpan(pageDetails, 'work-task', 'Unassigned');

            if (item.titles.length) {
                for (const title of item.titles.slice(0, 2)) {
                    const task = appendSpan(content, 'work-task' + (containsArabic(title) ? ' arabic-text' : ''), title);
                    task.dir = 'auto';
                }
                if (item.titles.length > 2) appendSpan(content, 'work-task', '+' + (item.titles.length - 2) + ' more tasks');
            } else {
                appendSpan(content, 'work-task', item.nextAction);
            }
        }
        button.addEventListener('click', async () => {
            button.disabled = true;
            try {
                if (await findAndOpenFile(item.riwayah, item.page, undefined, item.fullPath)) {
                    state.fileSource = item.stage === 'review' ? 'review' : ['recheck', 'inProgress'].includes(item.stage) ? 'inProgress' : 'direct';
                }
            } finally {
                button.disabled = false;
            }
        });
        li.appendChild(button);
        list.appendChild(li);
    }
}

function renderPageWorkOverview(refreshAttention = false) {
    const recent = recentMushafPages();
    const resume = recent.find(item => item.fullPath && item.stage !== 'completed');
    renderWorkCards(document.getElementById('recentPagesList'), recent.map(item => ({ ...item, isRecent: true, resume: item === resume })));
    document.getElementById('recentPagesEmpty').classList.toggle('hidden', recent.length > 0);

    if (!refreshAttention) return;
    const empty = document.getElementById('nextWorkEmpty');
    try {
        const next = getNextWorkPages();
        renderWorkCards(document.getElementById('nextWorkPagesList'), next);
        empty.textContent = state.projectFolder ? 'No pages assigned to you or available in the queue.' : 'Set the Mushaf Files Folder in Settings to see the queue.';
        empty.classList.toggle('hidden', next.length > 0);
    } catch (error) {
        console.error('Could not load the next Mushaf pages:', error);
        renderWorkCards(document.getElementById('nextWorkPagesList'), []);
        empty.textContent = 'The queue could not be read. Refresh to try again.';
        empty.classList.remove('hidden');
    }
}

async function refreshQueues(forceScan = false) {
    console.log('Refreshing queues, forceScan:', forceScan);
    loadReviewFiles(forceScan);
    loadInProgressFiles(forceScan);
    if (!state.currentPage) renderPageWorkOverview(true);
    restoreCollapsedSections();
}
async function refreshUI() {
    await refreshCurrentFileUI();
    await refreshQueues();
}
function setupCollapsibleSections() {
    document.querySelectorAll('.section-header').forEach(header => {
        header.addEventListener('click', (e) => {
            // Don't collapse if clicking on buttons
            if (e.target.tagName === 'BUTTON' || e.target.closest('button')) {
                return;
            }
            
            const section = header.dataset.section;
            const content = header.nextElementSibling;
            const icon = header.querySelector('.collapse-icon');
            
            header.classList.toggle('collapsed');
            content.classList.toggle('collapsed');
            
            // Save preference
            state.collapsedSections = state.collapsedSections || {};
            state.collapsedSections[section] = header.classList.contains('collapsed');
        });
    });
}
function restoreCollapsedSections() {
    if (!state.collapsedSections) return;
    
    Object.entries(state.collapsedSections).forEach(([section, isCollapsed]) => {
        const header = document.querySelector(`.section-header[data-section="${section}"]`);
        if (header && isCollapsed) {
            header.classList.add('collapsed');
            header.nextElementSibling.classList.add('collapsed');
        }
    });
}
function showLoading(show) {
    const loading = document.getElementById('loadingIndicator');
    if (loading) {
        loading.classList.toggle('hidden', !show);
    }
}
function loadRiwayahColors() {
    try {
        const colorsFile = path.join(state.tasksFolder, 'riwayah-colors.json');
        if (fs.existsSync(colorsFile)) {
            const raw = JSON.parse(fs.readFileSync(colorsFile, 'utf8'));
            // Backward compat: convert string values to object format
            state.riwayahColors = {};
            Object.entries(raw).forEach(([key, val]) => {
                if (typeof val === 'string') {
                    state.riwayahColors[key] = { color: val, arabicName: '' };
                } else if (val && typeof val === 'object') {
                    state.riwayahColors[key] = { color: val.color || '#9b59b6', arabicName: val.arabicName || '' };
                }
            });
        }
    } catch (e) {
        console.error('Error loading riwayah colors:', e);
    }
}
function saveRiwayahColors() {
    try {
        const colorsFile = path.join(state.tasksFolder, 'riwayah-colors.json');
        fs.writeFileSync(colorsFile, JSON.stringify(state.riwayahColors, null, 2));
    } catch (e) {
        console.error('Error saving riwayah colors:', e);
    }
}
function getRiwayahInfo(riwayah) {
    const info = state.riwayahColors[riwayah];
    if (info && typeof info === 'object') {
        return { color: info.color || '#9b59b6', arabicName: info.arabicName || '' };
    }
    // Backward compat for in-memory old format
    if (info && typeof info === 'string') {
        return { color: info, arabicName: '' };
    }
    return { color: '#9b59b6', arabicName: '' };
}
function getRiwayahColor(riwayah) {
    return getRiwayahInfo(riwayah).color;
}
function getRiwayahArabicName(riwayah) {
    return getRiwayahInfo(riwayah).arabicName;
}
function getRiwayahDisplayName(riwayah) {
    const arabic = getRiwayahArabicName(riwayah);
    return arabic || riwayah;
}
function updateRiwayahInfo(riwayah, info) {
    try {
        if (!state.riwayahColors[riwayah]) {
            state.riwayahColors[riwayah] = { color: '#9b59b6', arabicName: '' };
        }
        if (info.color !== undefined) {
            state.riwayahColors[riwayah].color = info.color;
        }
        if (info.arabicName !== undefined) {
            state.riwayahColors[riwayah].arabicName = info.arabicName;
        }
        saveRiwayahColors();
        return true;
    } catch (e) {
        console.error('Error updating riwayah info:', e);
        return false;
    }
}
function updateRiwayahBadgeColor() {
    const badge = document.getElementById('currentRiwayahDisplay');
    if (badge && state.currentRiwayah) {
        const color = getRiwayahColor(state.currentRiwayah);
        badge.style.background = `linear-gradient(135deg, ${color}20 0%, ${color}10 100%)`;
        badge.style.color = color;
        badge.style.borderColor = color;
    }
}
function goToNextPage() {
    if (!state.currentPage || !state.currentRiwayah) {
        console.log('No page currently open');
        showToast('Open a file first', 'error');
        return;
    }
    const currentPageNum = parseInt(state.currentPage, 10);
    if (currentPageNum >= 604) {
        console.log('Already at last page');
        showToast('Already at last page', 'info');
        return;
    }
    const nextPageNum = currentPageNum + 1;
    findAndOpenFile(state.currentRiwayah, nextPageNum);
}
function goToPreviousPage() {
    if (!state.currentPage || !state.currentRiwayah) {
        console.log('No page currently open');
        showToast('Open a file first', 'error');
        return;
    }
    const currentPageNum = parseInt(state.currentPage, 10);
    if (currentPageNum <= 1) {
        console.log('Already at first page');
        showToast('Already at first page', 'info');
        return;
    }
    const prevPageNum = currentPageNum - 1;
    findAndOpenFile(state.currentRiwayah, prevPageNum);
}
function updateNavButtonsState() {
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    
    if (!state.currentPage || !state.currentRiwayah) {
        if (prevBtn) {
            prevBtn.disabled = true;
            prevBtn.style.opacity = '0.3';
        }
        if (nextBtn) {
            nextBtn.disabled = true;
            nextBtn.style.opacity = '0.3';
        }
        return;
    }
    
    const currentPageNum = parseInt(state.currentPage, 10);
    
    if (prevBtn) {
        prevBtn.disabled = currentPageNum <= 1;
        prevBtn.style.opacity = currentPageNum <= 1 ? '0.3' : '1';
    }
    if (nextBtn) {
        nextBtn.disabled = currentPageNum >= 604;
        nextBtn.style.opacity = currentPageNum >= 604 ? '0.3' : '1';
    }
}
function showToast(message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}
function scrollToPageTasks() {
    const pageTaskSection = document.getElementById('pageTaskSection');
    
    if (!pageTaskSection) {
        console.error('pageTaskSection not found!');
        return;
    }
    
    try {
        pageTaskSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        
        setTimeout(() => {
            window.scrollBy(0, -80);
        }, 100);
        
    } catch (e) {
        const offsetTop = pageTaskSection.offsetTop - 100;
        document.documentElement.scrollTop = offsetTop;
        document.body.scrollTop = offsetTop;
    }
    
    pageTaskSection.style.transition = 'all 0.3s';
    pageTaskSection.style.boxShadow = 'inset 0 0 20px rgba(74, 158, 255, 0.3)';
    pageTaskSection.style.borderLeft = '3px solid var(--accent-blue)';
    
    setTimeout(() => {
        pageTaskSection.style.boxShadow = '';
        pageTaskSection.style.borderLeft = '';
    }, 2000);
}
function toggleRiwayahGroup(riwayah) {
    const group = document.getElementById(`riwayah-group-${riwayah}`);
    const header = document.querySelector(`[data-riwayah-header="${riwayah}"]`);
    
    if (!group || !header) return;
    
    const isCurrentlyCollapsed = group.hasAttribute('hidden') || group.style.display === 'none';
    const shouldCollapse = !isCurrentlyCollapsed;
    
    if (shouldCollapse) {
        group.setAttribute('hidden', '');
        header.classList.add('collapsed');
        header.querySelector('.riwayah-toggle-icon').textContent = '▶';
    } else {
        group.removeAttribute('hidden');
        header.classList.remove('collapsed');
        header.querySelector('.riwayah-toggle-icon').textContent = '▼';
    }
    
    state.collapsedRiwayahs = state.collapsedRiwayahs || {};
    state.collapsedRiwayahs[riwayah] = shouldCollapse;
    
    event?.stopPropagation();
}
function switchTab(tabName, queueView) {
    console.log('switchTab called:', tabName);
    document.querySelectorAll('.bottom-tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabName || (btn.dataset.tab === 'settings' && ['stats', 'chat'].includes(tabName));
        btn.classList.toggle('active', active);
        if (active) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
    });
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === tabName + 'Tab');
    });

    // Global header: visible on all tabs except settings
    const globalHeader = document.getElementById('globalUserHeader');
    const appContainer = document.getElementById('appContainer');
    if (globalHeader) {
        const hideHeader = tabName === 'settings';
        globalHeader.classList.toggle('hidden', hideHeader);
        if (appContainer) {
            appContainer.classList.toggle('no-header', hideHeader);
        }
    }
    if (tabName === 'stats') {
        refreshStats();
    }
    if (tabName === 'queue') selectQueueView(queueView || localStorage.getItem('mushafQueueView'));

    if (tabName === 'chat') {
        if (typeof startChatPolling === 'function') startChatPolling();
        if (typeof clearChatBadge === 'function') clearChatBadge();
    } else {
        if (typeof stopChatPolling === 'function') stopChatPolling();
    }
    document.getElementById('navigateFab').classList.toggle('hidden', tabName === 'chat');
    setNavigatePopup(false);
    window.scrollTo(0, 0);
    if (tabName === 'settings') {
        document.getElementById('settingsFolderPath').value = state.tasksFolder || '';
        document.getElementById('settingsProjectPath').value = state.projectFolder || '';
        const autoOpenCheckbox = document.getElementById('autoOpenNextPageCheckbox');
        if (autoOpenCheckbox) autoOpenCheckbox.checked = !!state.autoOpenNextPage;
    }
}
function selectQueueView(view) {
    const selected = view === 'review' ? 'review' : 'inProgress';
    localStorage.setItem('mushafQueueView', selected);
    document.querySelectorAll('[data-queue-view]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.queueView === selected));
    });
    document.getElementById('reviewTab').classList.toggle('hidden', selected !== 'review');
    document.getElementById('inProgressTab').classList.toggle('hidden', selected !== 'inProgress');
    if (selected === 'review') loadReviewFiles(true);
    else loadInProgressFiles(true);
}

function setupTabNavigation() {
    document.querySelectorAll('[data-queue-view]').forEach(button => {
        button.addEventListener('click', () => selectQueueView(button.dataset.queueView));
    });
    document.querySelectorAll('[data-secondary-tab]').forEach(button => {
        button.addEventListener('click', () => switchTab(button.dataset.secondaryTab));
    });
    document.querySelectorAll('.bottom-tab-btn[data-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            if (tab) switchTab(tab);
        });
    });
}
function setNavigatePopup(open) {
    const fab = document.getElementById('navigateFab');
    const popup = document.getElementById('navigatePopup');
    popup.classList.toggle('hidden', !open);
    fab.setAttribute('aria-expanded', String(open));
}

function setupNavigatePopup() {
    const fab = document.getElementById('navigateFab');
    const popup = document.getElementById('navigatePopup');
    const pageInput = document.getElementById('goToPageInput');
    const riwayahSelect = document.getElementById('goToRiwayahSelect');
    let hoverTimer;
    let selectionRevision = 0;

    function selectRiwayah(preferred) {
        const option = Array.from(riwayahSelect.options).find(item => item.value.toLowerCase() === preferred?.toLowerCase());
        riwayahSelect.value = option?.value || '';
    }

    function openPopup() {
        clearTimeout(hoverTimer);
        if (popup.classList.contains('hidden')) {
            const revision = ++selectionRevision;
            selectRiwayah(state.currentDocumentRiwayah || state.lastSelectedRiwayah);
            showNavigateError();
            setNavigatePopup(true);
            getActiveDocumentInfo().then(info => {
                if (revision === selectionRevision && !popup.classList.contains('hidden') && !document.getElementById('goPageBtn').disabled) {
                    selectRiwayah(info?.riwayah || state.lastSelectedRiwayah);
                }
            });
        }
        pageInput.focus({ preventScroll: true });
    }

    riwayahSelect.addEventListener('change', () => {
        selectionRevision++;
        if (riwayahSelect.value) {
            state.lastSelectedRiwayah = riwayahSelect.value;
            saveSettings();
        }
    });
    popup.addEventListener('input', () => showNavigateError());
    popup.addEventListener('change', () => showNavigateError());

    function closePopup() {
        setNavigatePopup(false);
        fab.focus({ preventScroll: true });
    }

    fab.addEventListener('mouseenter', () => {
        hoverTimer = setTimeout(openPopup, 350);
    });
    fab.addEventListener('mouseleave', () => clearTimeout(hoverTimer));
    fab.addEventListener('click', openPopup);
    document.getElementById('closeNavigatePopup').addEventListener('click', closePopup);
    popup.addEventListener('click', event => {
        if (event.target === popup) closePopup();
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !popup.classList.contains('hidden')) closePopup();
    });
    document.getElementById('completePageBtn').addEventListener('click', moveToCompleted);
}

window.refreshUI = refreshUI;
window.refreshCurrentFileUI = refreshCurrentFileUI;
window.refreshQueues = refreshQueues;
window.switchTab = switchTab;
