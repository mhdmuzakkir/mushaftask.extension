/**
 * Mushaf Task Manager - ExtendScript Host
 * Illustrator Communication Script
 */

// ==================== DOCUMENT FUNCTIONS ====================

/**
 * Get the name of the currently active document
 * @return {string} Document name or "null" if no document open
 */
function getActiveDocumentName() {
    try {
        if (app.documents.length > 0) {
            return app.activeDocument.name;
        }
    } catch (e) {
        $.writeln("Error getting active document: " + e);
    }
    return "null";
}

/**
 * Get full path of the active document
 * @return {string} Document path or "null" if no document open
 */
function getActiveDocumentPath() {
    try {
        if (app.documents.length > 0) {
            return app.activeDocument.fullName.fsName;
        }
    } catch (e) {
        $.writeln("Error getting document path: " + e);
    }
    return "null";
}

/**
 * Close the active document
 * @return {string} "closed" on success, "null" or error on failure
 */
function closeActiveDocument() {
    try {
        if (app.documents.length > 0) {
            app.activeDocument.close(SaveOptions.SAVECHANGES);
            return "closed";
        }
    } catch (e) {
        return "ERROR: " + e.toString();
    }
    return "null";
}
function closeActiveDocumentNoSave() {
    try {
        if (app.documents.length > 0) {
            app.activeDocument.close(SaveOptions.DONOTSAVECHANGES);
            return "closed";
        }
        return "no document";
    } catch (e) {
        return "ERROR: " + e.toString();
    }
}
/**
 * Save the active document
 * @return {string} "saved" on success, "null" or error on failure
 */
function saveActiveDocument() {
    try {
        if (app.documents.length > 0) {
            app.activeDocument.save();
            return "saved";
        }
    } catch (e) {
        return "ERROR: " + e.toString();
    }
    return "null";
}

function sameHostFile(first, second) {
    var a = first.fsName;
    var b = second.fsName;
    return /windows/i.test($.os) ? a.toLowerCase() === b.toLowerCase() : a === b;
}

function getOpenMushafPaths() {
    var paths = [];
    for (var i = 0; i < app.documents.length; i++) {
        try {
            paths.push(app.documents[i].fullName.fsName);
        } catch (e) {
            // Untitled documents have no project file to move.
        }
    }
    return "paths:" + paths.join("\n");
}

function saveAndCloseMushafPage(expectedPath, saveChanges) {
    try {
        if (!app.documents.length) return "No Illustrator page is open.";
        var doc = app.activeDocument;
        if (!sameHostFile(doc.fullName, new File(expectedPath))) {
            return "The active Illustrator document changed. Select the Mushaf page and try again.";
        }
        if (saveChanges !== false) doc.save();
        doc.close(SaveOptions.DONOTSAVECHANGES);
        return "closed";
    } catch (e) {
        return (saveChanges === false ? "Could not close the page. " : "Could not save and close the page. ") + e;
    }
}

function getActiveMushafDocumentState() {
    try {
        if (app.documents.length > 0) {
            var doc = app.activeDocument;
            return (doc.saved ? "saved" : "unsaved") + "\n" + doc.fullName.fsName;
        }
    } catch (e) {
        $.writeln("Error getting active document state: " + e);
    }
    return "null";
}

// ==================== FILE OPERATIONS ====================

/**
 * Check if a file exists
 * @param {string} filePath - Full path to file
 * @return {boolean} File exists
 */
function fileExists(filePath) {
    try {
        var file = new File(filePath);
        return file.exists;
    } catch (e) {
        $.writeln("Error checking file: " + e);
    }
    return false;
}

/**
 * Move/rename a file
 * @param {string} sourcePath - Source file path
 * @param {string} destPath - Destination file path
 * @return {boolean} Success status
 */
function moveFile(sourcePath, destPath) {
    try {
        var sourceFile = new File(sourcePath);
        if (sourceFile.exists) {
            return sourceFile.rename(destPath);
        }
    } catch (e) {
        $.writeln("Error moving file: " + e);
    }
    return false;
}

/**
 * Create a folder if it doesn't exist
 * @param {string} folderPath - Folder path to create
 * @return {boolean} Success status
 */
function createFolder(folderPath) {
    try {
        var folder = new Folder(folderPath);
        if (!folder.exists) {
            return folder.create();
        }
        return true;
    } catch (e) {
        $.writeln("Error creating folder: " + e);
    }
    return false;
}
/**
 * Open a document in Illustrator
 * @param {string} filePath - Full path to the .ai file
 * @return {string} "success" on success, error message on failure
 */
function openDocument(filePath) {
    try {
        var file = new File(filePath);
        
        if (!file.exists) {
            return "ERROR: File does not exist: " + filePath;
        }
        
        // Check if it's an Illustrator file
        if (!file.name.match(/\.ai$/i)) {
            return "ERROR: Not an Illustrator file";
        }
        
        // Open the document
        var doc = app.open(file);
        
        if (doc != null) {
            if (!sameHostFile(doc.fullName, file)) return 'ERROR: Illustrator opened a different file';
            doc.activate();
            // Fit artboard to window (Ctrl+0)
            try {
                app.executeMenuCommand('fitin');
            } catch (e) {}
            return "success";
        } else {
            return "ERROR: Could not open document";
        }
    } catch (e) {
        return "ERROR: " + e.toString();
    }
}

// ==================== DOCUMENT INFO ====================

/**
 * Get document metadata
 * @return {string} JSON string with document info
 */
function getDocumentInfo() {
    try {
        if (app.documents.length > 0) {
            var doc = app.activeDocument;
            var info = {
                name: doc.name,
                path: doc.fullName.fsName,
                width: doc.width,
                height: doc.height,
                colorMode: doc.documentColorSpace.toString(),
                layers: doc.layers.length,
                artboards: doc.artboards.length
            };
            return JSON.stringify(info);
        }
    } catch (e) {
        $.writeln("Error getting document info: " + e);
    }
    return "null";
}

/**
 * Parse filename for mushaf format: {page}-{riwayah}.ai
 * @param {string} filename - Filename to parse
 * @return {string} JSON string with page and riwayah or "null"
 */
function parseMushafFilename(filename) {
    try {
        // Remove extension
        var nameWithoutExt = filename.replace(/\.ai$/i, '');
        
        // Match pattern: number followed by dash followed by text
        var match = nameWithoutExt.match(/^(\d+)-(.+)$/);
        
        if (match) {
            var result = {
                page: match[1],
                riwayah: match[2]
            };
            return JSON.stringify(result);
        }
    } catch (e) {
        $.writeln("Error parsing filename: " + e);
    }
    return "null";
}

// ==================== LAYER OPERATIONS ====================

/**
 * Get all layer names in the document
 * @return {string} JSON array of layer names
 */
function getLayerNames() {
    try {
        if (app.documents.length > 0) {
            var doc = app.activeDocument;
            var layers = [];
            for (var i = 0; i < doc.layers.length; i++) {
                layers.push(doc.layers[i].name);
            }
            return JSON.stringify(layers);
        }
    } catch (e) {
        $.writeln("Error getting layers: " + e);
    }
    return "[]";
}

/**
 * Show/hide a layer
 * @param {string} layerName - Name of layer
 * @param {boolean} visible - Visibility state
 * @return {boolean} Success status
 */
function setLayerVisibility(layerName, visible) {
    try {
        if (app.documents.length > 0) {
            var doc = app.activeDocument;
            var layer = doc.layers.getByName(layerName);
            if (layer) {
                layer.visible = visible;
                return true;
            }
        }
    } catch (e) {
        $.writeln("Error setting layer visibility: " + e);
    }
    return false;
}

// ==================== EXPORT FUNCTIONS ====================

/**
 * Export document as PDF
 * @param {string} outputPath - Output file path
 * @return {boolean} Success status
 */
function hideOrnamentLayers(layers, changedLayers) {
    for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];
        var name = layer.name.toLowerCase().replace(/[\s_.-]/g, "");
        if (!layer.visible) continue;
        if (/^(ornaments?|decorations?|zakhrafah?|زخرفة|الزخرفة|زخارف|الزخارف)$/.test(name)) {
            changedLayers.push({ layer: layer, visible: layer.visible, locked: layer.locked });
            if (layer.locked) layer.locked = false;
            layer.visible = false;
        } else {
            hideOrnamentLayers(layer.layers, changedLayers);
        }
    }
}

function exportAsPDF(outputPath, includeOrnaments) {
    if (!app.documents.length) return "No Illustrator page is open.";
    var doc = app.activeDocument;
    var changedLayers = [];
    var failure = "";
    try {
        if (includeOrnaments === false) hideOrnamentLayers(doc.layers, changedLayers);

        var pdfOptions = new PDFSaveOptions();
        pdfOptions.compatibility = PDFCompatibility.ACROBAT5;
        pdfOptions.generateThumbnails = true;
        pdfOptions.preserveEditability = false;

        doc.saveAs(new File(outputPath), pdfOptions);
    } catch (e) {
        $.writeln("Error exporting PDF: " + e);
        failure = String(e);
    } finally {
        for (var i = changedLayers.length - 1; i >= 0; i--) {
            var item = changedLayers[i];
            try {
                item.layer.visible = item.visible;
            } catch (visibilityError) {
                failure += " Could not restore ornament visibility. " + visibilityError;
            }
            try {
                item.layer.locked = item.locked;
            } catch (lockError) {
                failure += " Could not restore the ornament layer lock. " + lockError;
            }
        }
    }
    return failure || true;
}

function exportMushafFile(sourcePath, outputPath, format, includeOrnaments) {
    var source = new File(sourcePath);
    var doc;
    var temporaryFile;
    var previous = app.documents.length ? app.activeDocument : null;
    var result;
    try {
        if (!source.exists) return "Source file is missing.";
        for (var i = 0; i < app.documents.length; i++) {
            var openFile;
            try { openFile = app.documents[i].fullName; } catch (e) { continue; }
            if (sameHostFile(source, openFile)) {
                // Keep relative links valid and leave the user's working document open.
                temporaryFile = new File(source.parent.fsName + "/.mushaf-export-" + new Date().getTime() + "-" + Math.floor(Math.random() * 1000000) + ".ai");
                if (!source.copy(temporaryFile.fsName)) return "Could not copy the saved Illustrator file for export.";
                source = temporaryFile;
                break;
            }
        }
        doc = app.open(source);
        if (!doc) return "Illustrator could not open this page.";
        doc.activate();
        result = format === "pdf" ? exportAsPDF(outputPath, includeOrnaments) : exportAsPNG(outputPath, 1);
    } catch (e) {
        result = String(e);
    } finally {
        if (doc) {
            try { doc.close(SaveOptions.DONOTSAVECHANGES); } catch (closeError) {
                result = "Illustrator could not close the export document. " + closeError;
            }
        }
        if (temporaryFile && temporaryFile.exists && !temporaryFile.remove()) {
            $.writeln("Could not remove temporary export file: " + temporaryFile.fsName);
        }
        if (previous) {
            try { previous.activate(); } catch (activationError) {
                $.writeln("Could not reactivate previous document: " + activationError);
            }
        }
    }
    return result;
}

/**
 * Export document as PNG
 * @param {string} outputPath - Output file path
 * @param {number} scale - Scale factor (default: 1)
 * @return {boolean} Success status
 */
function exportAsPNG(outputPath, scale) {
    if (scale === undefined) scale = 1;
    
    try {
        if (app.documents.length > 0) {
            var doc = app.activeDocument;
            var file = new File(outputPath);
            
            var pngOptions = new ExportOptionsPNG24();
            pngOptions.antiAliasing = true;
            pngOptions.transparency = true;
            pngOptions.artBoardClipping = true;
            pngOptions.horizontalScale = scale * 100;
            pngOptions.verticalScale = scale * 100;
            pngOptions.resolution = 360;
            
            doc.exportFile(file, ExportType.PNG24, pngOptions);
            return true;
        }
    } catch (e) {
        $.writeln("Error exporting PNG: " + e);
    }
    return false;
}

// ==================== APPLICATION INFO ====================

/**
 * Get Illustrator version info
 * @return {string} JSON with version information
 */
function getIllustratorInfo() {
    try {
        var info = {
            version: app.version,
            build: app.buildNumber,
            locale: app.locale,
            scriptingVersion: app.scriptingVersion
        };
        return JSON.stringify(info);
    } catch (e) {
        $.writeln("Error getting Illustrator info: " + e);
    }
    return "null";
}

/**
 * Check if a document is currently open
 * @return {boolean} Document is open
 */
function isDocumentOpen() {
    return app.documents.length > 0;
}

// ==================== EVENT LISTENERS ====================

/**
 * Add event listener for document open/close
 * Note: This requires persistent scripting context
 */
function setupDocumentListeners() {
    // This is a placeholder - actual event listening
    // would require persistent scripting which has limitations in CEP
    $.writeln("Document listeners setup (placeholder)");
}

// ==================== FOLDER DIALOG ====================

/**
 * Show folder selection dialog
 * @return {string} Selected folder path or "null" if cancelled
 */
function selectFolderDialog() {
    try {
        var folder = Folder.selectDialog("Select Mushaf Tasks Folder");
        if (folder != null) {
            return folder.fsName;
        }
        return "null";
    } catch (e) {
        return "ERROR:" + e.toString();
    }
}

// Log that script loaded
$.writeln("Mushaf Task Manager ExtendScript loaded successfully");

// Query or change only the top-level shared text layer on the active page.
function mushafTextVisibility(file, hidden) {
    if (!app.documents.length || app.activeDocument.name.toLowerCase() !== file.toLowerCase())
        return "The active page changed. Refresh and try again.";
    var layer;
    try { layer = app.activeDocument.layers.getByName("Quran Text"); }
    catch (e) { return "Quran Text layer unavailable."; }
    var before = layer.visible, locked = layer.locked;
    if (typeof hidden === "boolean" && before === hidden) {
        try {
            if (locked) layer.locked = false;
            layer.visible = !hidden;
            if (layer.visible === hidden) throw Error("Visibility did not change");
            app.redraw();
        } catch (err) {
            layer.visible = before;
            return "ERROR: " + err;
        } finally { if (locked) layer.locked = true; }
    }
    return layer.visible ? "visible" : "hidden";
}

// Font-Qiraat V12. Plan the whole tree before changing any visibility.
function applyReaderView(file, rules, labels, reader, id) {
    function key(s) { return s.toLowerCase().replace(/[ _-]/g, ""); }
    if (!app.documents.length || key(app.activeDocument.name) !== key(file))
        return "The active page changed. Refresh and try again.";
    var doc = app.activeDocument, changes = [], matches = 0;
    var roles = {};
    for (var path in rules) if (rules.hasOwnProperty(path) && /Numbering|Ornament|^(Dimashqi|Madani Akheer|Madani Awwal|Makki|Sila Meem|Common Usul\/Sila Meem)$/.test(path)) roles[path] = rules[path];
    var result = switchMushafWords(doc, file.substr(0,3), id || reader, roles, false, true);
    if (result !== null) return result;
    function owner(path, name) {
        if (rules.hasOwnProperty(path)) return rules[path];
        // Additional verified operations can be added after the original migration.
        if (/^Shared (Farsh|Usul|Imala)\//.test(path) && name.indexOf(" + ") >= 0) {
            var names = name.split(" + "), include = false;
            for (var i = 0; i < names.length; i++) {
                var known = false;
                for (var j = 0; j < labels.length; j++) if (names[i] === labels[j]) known = true;
                if (!known) throw Error("Unknown reader in " + path);
                if (names[i] === reader) include = true;
            }
            return include;
        }
        if (/^Common Usul\/(Tasheel|Idkhaal|Ibdal|Isqat)$/.test(path)) return true;
        if (/^(Ibn Kathir|Abu Jafar)\/Common Usul\/(Tasheel|Idkhaal|Ibdal|Isqat)$/.test(path))
            return path.indexOf("Ibn Kathir/") === 0 ? /^(Bazzi|Qunbul)$/.test(reader) : /^Ibn (Wardan|Jammaz)$/.test(reader);
        if (/^(Qalun|Ibn Kathir\/(Bazzi|Qunbul)|Abu Jafar\/Ibn (Wardan|Jammaz))\/(Tasheel|Idkhaal|Ibdal|Isqat)$/.test(path))
            return path.split("/").slice(-2)[0] === reader;
        return null;
    }
    function plan(layer, path) {
        var on = owner(path, layer.name), children = [];
        if (on !== null) matches++;
        else {
            for (var i = 0; i < layer.layers.length; i++) {
                var sub = layer.layers[i], item = plan(sub, path + "/" + sub.name);
                if (item) {
                    children.push(item);
                    on = !!on || item.on;
                }
            }
        }
        return on === null ? null : {layer:layer, on:on, before:layer.visible, children:children};
    }
    function apply(item, restore) {
        var l = item.layer, locked = l.locked, target = restore ? item.before : item.on;
        try {
            if (locked) l.locked = false;
            if (!l.visible && (target || item.children.length)) l.visible = true;
            for (var i = 0; i < item.children.length; i++) apply(item.children[i], restore);
            if (l.visible !== target) l.visible = target;
        } finally { if (locked) l.locked = true; }
    }
    var index = -1;
    try {
        for (var i = 0; i < doc.layers.length; i++) {
            var layer = doc.layers[i], entry = plan(layer, layer.name);
            if (entry) changes.push(entry);
        }
        if (!matches) return "No matching reader layers on this page.";
        for (index = 0; index < changes.length; index++) apply(changes[index], false);
        app.redraw();
        return "OK";
    } catch (e) {
        var failed = false;
        for (var j = Math.min(index, changes.length - 1); j >= 0; j--) {
            try { apply(changes[j], true); } catch (err) { failed = true; }
        }
        return "ERROR: " + e + (failed ? " Check layer visibility." : "");
    }
}

// Whole-word pages store ownership on GroupItems, including hidden originals.
function mushafWordIndex(doc, page) {
    var groups = doc.groupItems, words = {}, ids = {}, count = 0;
    for (var i = 0, n = groups.length; i < n; i++) {
        var g = groups[i], fields = g.name.split(" | ");
        if (!/^\d{3}$/.test(fields[0]) || fields.length < 2) continue;
        var address = fields[1];
        if (fields.length !== 4 || fields[0] !== page || !address || !fields[2] || !fields[3])
            throw Error(page + " | " + address + " invalid group name");
        var owners = fields[3].split(" + ");
        for (var j = 0; j < owners.length; j++) ids[owners[j]] = true;
        var key = "#" + address;
        if (!words[key]) { words[key] = []; count++; }
        words[key].push({group:g, owners:owners});
    }
    return {words:words, ids:ids, count:count};
}

function mushafReaderIds(file) {
    if (!app.documents.length || app.activeDocument.name.toLowerCase() !== file.toLowerCase()) return "";
    var ids = mushafWordIndex(app.activeDocument, file.substr(0,3)).ids, result = [];
    for (var id in ids) if (ids.hasOwnProperty(id) && /^[a-z0-9_]+$/i.test(id)) result.push(id);
    return result.join(",");
}

function switchMushafWords(doc, page, reader, rules, force, keepTextState) {
    var undo = [], locks = [], address = "layers", selected = [], alternatives = [];
    function set(obj, prop, value, history) {
        if (obj[prop] === value) return;
        history.push({obj:obj, prop:prop, old:obj[prop]});
        obj[prop] = value;
    }
    function restore(history) {
        var failed = false;
        for (var i = history.length - 1; i >= 0; i--) {
            var h = history[i];
            try { h.obj[h.prop] = h.old; } catch (e) { failed = true; }
        }
        return failed;
    }
    function expose(obj, show) {
        if (obj.typename === "Document") return;
        expose(obj.parent, show);
        set(obj, "locked", false, locks);
        if (show) {
            if (obj.typename === "Layer") set(obj, "visible", true, undo);
            else set(obj, "hidden", false, undo);
        }
    }
    function visible(obj) {
        while (obj.typename !== "Document") {
            if (obj.typename === "Layer" ? !obj.visible : obj.hidden) return false;
            obj = obj.parent;
        }
        return true;
    }
    function layer(path) {
        var parts = path.split("/"), node = doc;
        for (var i = 0; i < parts.length; i++) {
            try { node = node.layers.getByName(parts[i]); } catch (e) { return null; }
        }
        return node;
    }
    try {
        var index = mushafWordIndex(doc, page), words = index.words;
        var original = layer("Original words"), text = layer("Quran Text");
        if (!index.count && !original && !force) return null;
        if (!index.count && force) throw Error("No named word groups on pilot page");
        if (!text) throw Error("Missing Quran Text");
        reader = reader.toLowerCase().replace(/[ -]/g,"_");
        if (reader === "ibn_zakwan") reader = "ibn_dhakwan";
        var k, i, j, variants, v;
        for (k in words) if (words.hasOwnProperty(k)) {
            address = k.substr(1);
            variants = words[k];
            var matches = 0;
            for (i = 0; i < variants.length; i++) {
                v = variants[i];
                v.on = false;
                for (j = 0; j < v.owners.length; j++) if (v.owners[j] === reader) v.on = true;
                if (v.on) matches++;
                v.address = address;
                (v.on ? selected : alternatives).push(v);
            }
            if (matches !== 1) throw Error(matches + " matches for " + reader);
        }
        // Hide alternatives before exposing their parents. Keep the lock journal separate.
        for (i = 0; i < alternatives.length; i++) {
            v = alternatives[i]; address = v.address;
            expose(v.group, false);
            set(v.group, "hidden", true, undo);
        }
        address = "layers";
        for (k in rules) if (rules.hasOwnProperty(k)) {
            var l = layer(k);
            if (!l) continue;
            expose(l, rules[k]);
            set(l, "visible", rules[k], undo);
        }
        var showText = !keepTextState || text.visible;
        if (showText) expose(text, true);
        if (original) expose(original, true);
        for (i = 0; i < selected.length; i++) {
            address = selected[i].address;
            expose(selected[i].group, true);
        }
        for (k in words) if (words.hasOwnProperty(k)) {
            address = k.substr(1);
            variants = words[k];
            for (i = 0; i < variants.length; i++) {
                v = variants[i];
                if (v.group.hidden === v.on || visible(v.group) !== v.on) throw Error("Visibility mismatch");
            }
        }
        if (visible(text) !== showText || (original && !visible(original))) throw Error("Shared layers hidden");
        if (restore(locks)) throw Error("Lock restoration failed");
        app.redraw();
        return "OK";
    } catch (e) {
        // A failed lock restoration or redraw can leave ancestors locked again.
        for (var u = 0; u < locks.length; u++) {
            try { locks[u].obj.locked = false; } catch (ignored) {}
        }
        var failed = restore(undo);
        if (restore(locks)) failed = true;
        return "ERROR: " + page + " | " + address + " " + e + (failed ? " Check rollback." : "");
    }
}
