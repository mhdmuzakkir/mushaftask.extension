(function () {
    const popup = document.getElementById('navigatePopup');
    const box = popup.querySelector('.popup-content');
    const panel = document.createElement('details');
    panel.id = 'meemTasks';
    panel.style.cssText = 'padding:7px;flex-shrink:0;line-height:1.5';
    panel.innerHTML = `
      <summary style="cursor:pointer;font-weight:bold;color:#52c9be">Meem</summary>
      <div style="display:flex;gap:6px;margin:7px 0">
        <select aria-label="Meem status" style="flex:1;min-width:0"><option>Pending</option><option>Completed</option></select>
        <select aria-label="Meem page" style="flex:1;min-width:0"></select>
        <button type="button" class="btn-primary">Open</button>
      </div>
      <button type="button" style="width:100%" class="btn-primary">Move to Completed</button>
      <button type="button" style="width:100%;margin-top:4px" title="Select the shared Meem/AI-pages folder">Choose Meem folder</button>
      <div role="status" style="overflow-wrap:anywhere;font-size:11px;margin-top:4px"></div>`;
    const home=document.getElementById('mainPanel');
    const overview=document.getElementById('pageWorkOverview');
    home.insertBefore(panel,overview);
    panel.classList.add('app-card');
    panel.open=true;
    const info=document.createElement('div');
    info.className='meem-info';
    panel.insertBefore(info,panel.querySelector('button').parentElement.nextSibling);
    const [stage,page] = panel.querySelectorAll('select');
    const [open,complete,choose] = panel.querySelectorAll('button');
    const status = panel.querySelector('[role=status]');
    const storageKey='meem.pagesFolder';
    let root = path.join('G:/My Drive','mushaffiles','Meem','AI-pages');
    try { root=localStorage.getItem(storageKey)||root; } catch(e) {}
    let done = path.join(root,'Completed');
    const host = code => new Promise(resolve => new CSInterface().evalScript(code,resolve));
    const valid = name => /^\d{3}\.ai$/i.test(name) && +name.slice(0,3)>0 && +name.slice(0,3)<=604;
    const list = dir => fs.readdirSync(dir).filter(valid).sort();
    let busy=false, revision=0, activePath='', checking=false;
    function details(){
        const name=path.basename(activePath||'');
        const pending=valid(name)&&sameMushafPath(activePath,path.join(root,name));
        const finished=valid(name)&&sameMushafPath(activePath,path.join(done,name));
        const matched=(pending||finished)&&page.value===name&&!!stage.selectedIndex===finished;
        complete.disabled=busy||!matched||!pending;
        complete.hidden=!!stage.selectedIndex;
        info.textContent='';
        if(!pending&&!finished) return;
        const label=document.createElement('strong');
        label.textContent='Meem · Page '+name.slice(0,3)+' · Juz '+getJuzFromPage(Number(name.slice(0,3)));
        info.appendChild(label);
        const note=document.createElement('div');
        note.textContent=(finished?'Completed':'In progress')+' · '+name;
        info.appendChild(note);
        info.title=activePath;
    }
    async function sync(force){
        if(busy||checking) return;
        checking=true;
        const id=revision;
        try{
            const file=await host('getActiveDocumentPath()');
            if(busy||id!==revision||(!force&&activePath===file))return;
            activePath=file;
            const name=path.basename(file||'');
            if(valid(name)){
                const finished=sameMushafPath(file,path.join(done,name));
                if(finished||sameMushafPath(file,path.join(root,name))){
                    stage.selectedIndex=finished?1:0;
                    refresh(false);
                    if(Array.from(page.options).some(o=>o.value===name))page.value=name;
                    panel.open=true;
                }
            }
            details();
        } finally { checking=false; }
    }
    function refresh(active) {
        if (busy) return;
        const id=++revision;
        try {
            const pending=list(root), finished=fs.existsSync(done)?list(done):[];
            panel.querySelector('summary').textContent='Meem · '+pending.length+' pending · '+finished.length+' completed';
            const selected=page.value;
            const names=stage.selectedIndex?finished:pending;
            page.options.length=0;
            names.forEach(name=>page.add(new Option('Page '+name.slice(0,3),name)));
            page.value=names.includes(selected)?selected:(names.find(n=>n>selected)||names[0]||'');
            open.disabled=!page.value;
            complete.hidden=!!stage.selectedIndex;
            complete.disabled=!page.value;
            status.textContent=page.value?'':'No pages here.';
            details();
            if(active)sync(true);
        } catch(e) { status.textContent='Choose the shared Meem/AI-pages folder. '+e.message;open.disabled=complete.disabled=true; }
    }
    async function run(move) {
        const name=page.value;
        if(busy||!valid(name)||(move&&stage.selectedIndex)) return;
        const source=path.join(stage.selectedIndex?done:root,name), target=path.join(done,name);
        busy=true;revision++;
        stage.disabled=page.disabled=open.disabled=complete.disabled=true;
        let msg,closed=false;
        try {
            if(!fs.existsSync(source)) throw Error('Page unavailable. Check Drive.');
            if(move){
                const current=await host('getActiveDocumentPath()');
                if(!current||!sameMushafPath(current,source)) throw Error('Open '+name+' in Illustrator first.');
                if(fs.existsSync(target)) throw Error('Already in Completed. Both copies kept.');
                fs.mkdirSync(done,{recursive:true});
                const result=await host('saveAndCloseMushafPage('+JSON.stringify(source)+')');
                if(result!=='closed') throw Error(result||'Could not save the page.');
                closed=true;
                moveFileWithoutReplacing(source,target);
                closed=false;
                activePath='';msg=name+' moved to Completed.';
            } else {
                const result=await host('openDocument('+JSON.stringify(source)+')');
                if(result!=='success') throw Error(result||'Could not open page.');
                activePath=source;msg=name+' opened.';
            }
        } catch(e) {
            msg=e.message;
            if(closed&&fs.existsSync(source)) await host('openDocument('+JSON.stringify(source)+')');
        } finally {
            busy=false;stage.disabled=page.disabled=false;
            refresh(false);status.textContent=msg;
        }
    }
    if(choose) choose.onclick=async()=>{
        if(busy) return;
        const selected=await host('selectFolderDialog()');
        if(!selected||selected==='null'||busy) return;
        try {
            const candidate=path.normalize(selected);
            const completed=path.join(candidate,'Completed');
            if(path.basename(candidate).toLowerCase()!=='ai-pages' ||
               (!list(candidate).length && !(fs.existsSync(completed)&&list(completed).length))) {
                throw Error('Choose the AI-pages folder inside Meem.');
            }
            localStorage.setItem(storageKey,candidate);
            root=candidate;
            done=completed;
            stage.selectedIndex=0;
            refresh(true);
        } catch(e) { status.textContent=e.message; }
    };
    open.onclick=()=>run(false);
    complete.onclick=()=>run(true);
    stage.onchange=()=>refresh(false);
    page.onchange=()=>{revision++;status.textContent='';details();};
    panel.ontoggle=()=>{if(panel.open)refresh(true);};
    new MutationObserver(()=>{
        if(!popup.classList.contains('hidden')){
            box.insertBefore(panel,box.querySelector('.goto-group-container'));
        }else{
            home.insertBefore(panel,overview);
        }
        refresh(true);
    }).observe(popup,{attributes:true,attributeFilter:['class']});
    refresh(true);
    setInterval(()=>{if(!document.hidden)sync(false);},3000);
})();
