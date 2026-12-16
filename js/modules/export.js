function populateExportRiwayahDropdown() {
    const select = document.getElementById('exportRiwayahSelect');
    if (!select || !state.tasksFolder) return;
    
    while (select.options.length > 1) {
        select.remove(1);
    }
    
    try {
        const riwayahTasksPath = path.join(state.tasksFolder, 'riwayah-tasks');
        if (!fs.existsSync(riwayahTasksPath)) return;
        
        const riwayahs = fs.readdirSync(riwayahTasksPath, { withFileTypes: true })
            .filter(dirent => dirent.isDirectory())
            .map(dirent => dirent.name);
        
        riwayahs.forEach(riwayah => {
            const option = document.createElement('option');
            option.value = riwayah;
            option.textContent = getRiwayahDisplayName(riwayah);
            select.appendChild(option);
        });
    } catch (e) {
        console.error('Error loading riwayahs for export:', e);
    }
}
function updateExportOptions() {
    const pdf = document.getElementById('exportFormat').value === 'pdf';
    document.getElementById('exportOrnamentsOption').classList.toggle('hidden', !pdf);
    document.getElementById('exportCombineOption').classList.toggle('hidden', !pdf);
    const help = document.getElementById('exportPdfHelp');
    help.classList.toggle('hidden', !pdf);
    help.textContent = document.getElementById('exportCombinePdf').checked
        ? 'Combines available pages in page order into one PDF.'
        : 'Creates one PDF per page from the saved Illustrator files.';
}

function showBatchExport(currentPageOnly) {
    if (state.isExporting) return;
    populateExportRiwayahDropdown();
    const page = currentPageOnly ? state.currentPage : '';
    document.getElementById('exportRiwayahSelect').value = state.currentRiwayah || state.lastSelectedRiwayah || '';
    document.getElementById('exportStartPage').value = page || '';
    document.getElementById('exportEndPage').value = page || '';
    document.getElementById('exportOnlyCompleted').checked = false;
    const modal = document.getElementById('batchExportModal');
    modal.dataset.currentDocument = page && state.currentDocumentPath ? state.currentDocumentPath : '';
    document.getElementById('exportProgress').classList.add('hidden');
    document.getElementById('cancelExportBtn').textContent = 'Cancel';
    updateExportOptions();
    modal.classList.remove('hidden');
}

function closeOrStopExport() {
    if (state.isExporting) {
        state.cancelExportRequested = true;
        document.getElementById('cancelExportBtn').textContent = 'Stopping…';
        return;
    }
    document.getElementById('batchExportModal').classList.add('hidden');
}

function formatExportPageRanges(pages) {
    const ranges = [];
    for (let index = 0; index < pages.length; index++) {
        const start = pages[index];
        while (pages[index + 1] === pages[index] + 1) index++;
        const first = String(start).padStart(3, '0');
        const last = String(pages[index]).padStart(3, '0');
        ranges.push(first === last ? first : first + '–' + last);
    }
    return ranges.join(', ');
}

function getExportPDFDocument() {
    const extensionFolder = path.dirname(require('url').fileURLToPath(window.location.href));
    return require(path.join(extensionFolder, 'js', 'vendor', 'pdf-lib.cjs')).PDFDocument;
}

async function startBatchExport() {
    if (state.isExporting || state.isCompletingPage) return;
    const modal = document.getElementById('batchExportModal');
    const riwayah = document.getElementById('exportRiwayahSelect').value;
    const startPage = Number(document.getElementById('exportStartPage').value);
    const endPage = Number(document.getElementById('exportEndPage').value);
    const format = document.getElementById('exportFormat').value;
    const includeOrnaments = document.getElementById('exportIncludeOrnaments').checked;
    const combinePdf = format === 'pdf' && document.getElementById('exportCombinePdf').checked;
    const exportLocation = document.getElementById('exportLocation').value;
    const onlyCompleted = document.getElementById('exportOnlyCompleted').checked;

    if (!riwayah || !exportLocation || !state.projectFolder || typeof CSInterface === 'undefined') {
        showToast('Select a riwayah and output folder with Illustrator connected.', 'error');
        return;
    }
    if (!Number.isInteger(startPage) || !Number.isInteger(endPage) || startPage < 1 || endPage < startPage || endPage > 604) {
        showToast('Enter a page range between 1 and 604.', 'error');
        return;
    }

    state.isExporting = true;
    state.cancelExportRequested = false;
    const fields = Array.from(modal.querySelectorAll('input, select, #startExportBtn, #exportBrowseBtn'));
    fields.forEach(field => { field.disabled = true; });
    const cancel = document.getElementById('cancelExportBtn');
    cancel.textContent = 'Stop after this page';
    const progressBar = document.getElementById('exportProgressFill');
    const progressText = document.getElementById('exportProgressText');
    const details = document.getElementById('exportResultDetails');
    document.getElementById('exportProgress').classList.remove('hidden');
    details.classList.add('hidden');
    details.textContent = '';
    progressBar.style.width = '0%';
    progressText.textContent = 'Preparing…';

    const total = endPage - startPage + 1;
    const current = modal.dataset.currentDocument;
    const ornamentSuffix = format === 'pdf' && !includeOrnaments ? '-no-ornaments' : '';
    const missing = [];
    const filtered = [];
    const failures = [];
    let processed = 0;
    let exported = 0;
    let combinedPath;
    let temporaryFolder;
    let stagedPdf;
    let stagedOutput;

    try {
        const csInterface = new CSInterface();
        const PDFDocument = combinePdf ? getExportPDFDocument() : null;
        const combined = PDFDocument ? await PDFDocument.create() : null;
        if (combined) {
            temporaryFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'mushaf-pdf-'));
            stagedPdf = path.join(temporaryFolder, 'page.pdf');
        }

        for (let pageNum = startPage; pageNum <= endPage && !state.cancelExportRequested; pageNum++) {
            const page = String(pageNum).padStart(3, '0');
            const paths = pageCompletionPaths(riwayah, page);
            const candidates = [paths.completed, paths.review, paths.recheck, paths.inProgress].filter(candidate => fs.existsSync(candidate));
            const preferred = current && candidates.find(candidate => sameMushafPath(candidate, current));
            const sourcePath = onlyCompleted ? candidates.find(candidate => candidate === paths.completed) : preferred || candidates[0];

            if (!candidates.length) {
                missing.push(pageNum);
            } else if (!sourcePath) {
                filtered.push(pageNum);
            } else {
                const outputPath = stagedPdf || path.join(exportLocation, page + '-' + riwayah + ornamentSuffix + '.' + format);
                try {
                    const args = [sourcePath, outputPath, format, includeOrnaments].map(value => JSON.stringify(value)).join(', ');
                    const result = await new Promise(resolve => csInterface.evalScript('exportMushafFile(' + args + ')', resolve));
                    if (result !== 'true') {
                        throw new Error(result === 'false' ? 'Illustrator could not export this page.' : result || 'No response from Illustrator.');
                    }
                    if (combined) {
                        const pagePdf = await PDFDocument.load(await fs.promises.readFile(stagedPdf));
                        const pages = await combined.copyPages(pagePdf, pagePdf.getPageIndices());
                        pages.forEach(pdfPage => combined.addPage(pdfPage));
                    }
                    exported++;
                } catch (error) {
                    failures.push(page + ' — ' + error.message);
                } finally {
                    if (stagedPdf && fs.existsSync(stagedPdf)) fs.unlinkSync(stagedPdf);
                }
            }
            processed++;
            progressBar.style.width = Math.round(processed / total * 100) + '%';
            progressText.textContent = processed + '/' + total + ' checked';
        }

        if (combined && exported > 0) {
            progressText.textContent = 'Saving combined PDF…';
            cancel.disabled = true;
            const filename = riwayah + '-' + String(startPage).padStart(3, '0') + '-' + String(endPage).padStart(3, '0') + '-combined' + ornamentSuffix + '.pdf';
            const destination = path.join(exportLocation, filename);
            stagedOutput = path.join(exportLocation, '.' + path.basename(temporaryFolder) + '.tmp');
            await fs.promises.writeFile(stagedOutput, await combined.save(), { flag: 'wx' });
            await fs.promises.rename(stagedOutput, destination);
            combinedPath = destination;
        }
    } catch (error) {
        if (combinePdf && !combinedPath) exported = 0;
        failures.push(error.message);
    } finally {
        if (stagedOutput && fs.existsSync(stagedOutput)) {
            try { fs.unlinkSync(stagedOutput); } catch (cleanupError) {
                console.error('Error removing the temporary combined PDF:', cleanupError);
            }
        }
        if (temporaryFolder) {
            try {
                if (fs.existsSync(stagedPdf)) fs.unlinkSync(stagedPdf);
                fs.rmdirSync(temporaryFolder);
            } catch (cleanupError) {
                console.error('Error removing temporary PDF export files:', cleanupError);
            }
        }
        fields.forEach(field => { field.disabled = false; });
        cancel.disabled = false;
        cancel.textContent = 'Close';
        const status = state.cancelExportRequested ? 'Stopped' : 'Finished';
        const summary = [status, exported + ' exported', missing.length + ' missing'];
        if (filtered.length) summary.push(filtered.length + ' skipped by filter');
        if (failures.length) summary.push(failures.length + ' errors');
        const report = [];
        if (combinedPath) report.push(path.basename(combinedPath));
        if (missing.length) report.push('Pages not found: ' + formatExportPageRanges(missing));
        if (filtered.length) report.push('Skipped by Completed filter: ' + formatExportPageRanges(filtered));
        if (failures.length) report.push(...failures);
        details.textContent = report.join('\n');
        details.classList.toggle('hidden', report.length === 0);
        progressText.textContent = summary.join(' · ');
        if (failures.length) console.error('PDF/PNG export errors:', failures);
        state.isExporting = false;
        state.cancelExportRequested = false;
        showToast(summary.join(' · '), failures.length || !exported ? 'error' : missing.length ? 'info' : 'success');
        refreshCurrentFileUI();
    }
}
