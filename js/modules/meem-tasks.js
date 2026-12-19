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
    const defaultRoot=path.join('G:/My Drive','mushafproject','mushaffiles','Meem','AI-pages');
    let root=defaultRoot;
    try {
        const saved=localStorage.getItem(storageKey);
        if(saved){
            const migrated=path.normalize(saved).replace(/([\\/]My Drive[\\/])mushaffiles([\\/]Meem[\\/]AI-pages[\\/]?)$/i,'$1mushafproject/mushaffiles$2');
            root=path.normalize(migrated);
            if(root!==saved)localStorage.setItem(storageKey,root);
        }
    } catch(e) {}
    let done = path.join(root,'Completed');
    const host = code => new Promise(resolve => new CSInterface().evalScript(code,resolve));
    const valid = name => /^\d{3}\.ai$/i.test(name) && +name.slice(0,3)>0 && +name.slice(0,3)<=604;
    const list = dir => fs.readdirSync(dir).filter(valid).sort();
    let busy=false, revision=0, activePath='', checking=false;
    let checksRoot='',checks=null;
    function review(name,meem){
        const edition=/^(\d{3})-(warsh|ashabusilah)\.ai$/i.exec(name);
        if(!meem&&!edition)return;
        try {
            if(checksRoot!==root||!checks){
                const source=path.join(root,'Meem-checks.json');
                if(!fs.existsSync(source)){
                    if(meem)info.appendChild(document.createTextNode('Farsh index unavailable. Check Drive before transfer.'));
                    return;
                }
                checks=JSON.parse(fs.readFileSync(source,'utf8'));
                checksRoot=root;
            }
            const folder=path.join(root,'Farsh-checks');
            for(const t of checks[name.slice(0,3)]||[]){
                if(edition&&edition[2].toLowerCase()!==t.edition.toLowerCase().replace(/ /g,''))continue;
                if(!/^[WS]-\d+-\d+-\d+$/.test(t.id))continue;
                const marker=path.join(folder,t.id+'.json');
                const card=document.createElement('div');
                card.className='meem-check';
                const title=document.createElement('strong');
                title.textContent='Check Farsh · '+t.edition+' · L'+t.line;
                card.appendChild(title);
                const text=document.createElement('div');
                text.textContent=t.address+' '+t.word+' → '+(t.reading?t.target+' '+t.reading:t.readers.join(', ').replace(/_/g,' '));
                card.appendChild(text);
                const note=document.createElement('div');
                note.textContent='Keep the reviewed reading and marks. Compare the final mim in context.';
                note.title=t.evidence.join(' / ');
                card.appendChild(note);
                const mark=document.createElement('button');
                function paint(){
                    const ok=fs.existsSync(marker);
                    mark.textContent=ok?'Checked in '+t.edition:'Confirm after transfer';
                    mark.disabled=ok||!edition;
                }
                if(edition||fs.existsSync(marker)){
                    paint();
                    mark.onclick=async()=>{
                        try{
                            const current=await host('getActiveDocumentPath()');
                            if(!current||!sameMushafPath(current,activePath)||path.basename(current)!==name)throw Error('Reopen the target page first.');
                            const saved=await host('(function(){return app.documents.length && app.activeDocument.saved ? "yes" : "no";})()');
                            if(saved!=='yes')throw Error('Save the reviewed page before confirming.');
                            fs.mkdirSync(folder,{recursive:true});
                            fs.writeFileSync(marker,JSON.stringify({id:t.id,page:name,checked:new Date().toISOString()}),{flag:'wx'});
                            paint();
                        }catch(e){status.textContent=e.message;}
                    };
                    card.appendChild(mark);
                }
                info.appendChild(card);
            }
        }catch(e){status.textContent='Farsh checks unavailable. '+e.message;}
    }
    // Runs in Illustrator's ExtendScript engine. Match the full file and named
    // owner, never an arbitrary path, standalone mark or neighbouring word.
    function focusMeem(file, previous, next) {
        try {
            if(!app.documents.length)return 'Open the Meem page first.';
            var doc=app.activeDocument;
            if(doc.fullName.fsName.toLowerCase()!==File(file).fsName.toLowerCase())return 'Active page changed.';
            var m=doc.layers.getByName('Meem');
            function find(key){
                var suffix=key.replace(/:/g,'-');
                for(var a=0;a<m.layers.length;a++){
                    var layer=m.layers[a];
                    for(var b=0;b<layer.groupItems.length;b++){
                        var g=layer.groupItems[b];
                        if(g.name==='Word-'+suffix||g.name==='Check-'+suffix||g.name==='kum-'+suffix)return g;
                    }
                }
                throw Error('Cannot find the word group for '+key+'. Check its name.');
            }
            if(previous){
                find(previous);
                if(!doc.saved)doc.save();
                if(!doc.saved)return 'Save failed.';
            }
            if(next){
                var group=find(next);
                if(group.locked||group.hidden||group.layer.locked||!group.layer.visible)return 'Unlock and show the word first.';
                var rect=group.visibleBounds,view=doc.views[0];
                doc.selection=null;
                group.selected=true;
                if(!group.selected)return 'Select the word layer first.';
                // The descending final mim is the leftmost tall outline after the small waw.
                var best=null;
                function scan(item){
                    if(item.typename==='GroupItem'){
                        for(var i=0;i<item.pageItems.length;i++)scan(item.pageItems[i]);
                    }else if(item.typename==='PathItem'||item.typename==='CompoundPathItem'){
                        var b=item.visibleBounds;
                        if(b[1]-b[3]>8 && b[0]<rect[0]+9 && (!best||b[0]<best[0]))best=b;
                    }
                }
                scan(group);
                if(best)rect=[best[0],best[1],Math.min(best[2],best[0]+8),best[3]];
                view.zoom=12;
                app.redraw();
                view.centerPoint=[(rect[0]+rect[2])/2,(rect[1]+rect[3])/2];
            } else {
                doc.selection=null;
                try{app.executeMenuCommand('fitin');}catch(ignore){}
            }
            app.redraw();
            return 'OK';
        }catch(e){return String(e);}
    }
    let indexRoot='',catalog,focused='',stepping=false;
    function progress(name){
        if(!catalog||root!==indexRoot){
            catalog=JSON.parse(fs.readFileSync(path.join(root,'Meem-index.json'),'utf8'));
            indexRoot=root;
        }
        const id=name.slice(0,3), all=catalog[id];
        if(!all||!all.length)throw Error('Missing Meem index for '+name);
        const dir=path.join(root,'Meem-progress'),file=path.join(dir,id+'.json');
        const checked=new Set(fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[]);
        return {all,checked,dir,file,left:all.filter(x=>!checked.has(x[1]))};
    }
    const totalLine=document.createElement('div');
    totalLine.style.cssText='font-size:11px;color:var(--text-secondary);margin:6px 0 3px;font-variant-numeric:tabular-nums';
    panel.insertBefore(totalLine,info);
    let tallyRun=0;
    async function updateTotal(){
        const run=++tallyRun,dir=root;
        try {
            const io=fs.promises;
            const index=dir===indexRoot&&catalog?catalog:JSON.parse(await io.readFile(path.join(dir,'Meem-index.json'),'utf8'));
            const finished=new Set((await io.readdir(path.join(dir,'Completed')).catch(e=>{
                if(e.code==='ENOENT')return [];
                throw e;
            })).filter(valid).map(n=>n.slice(0,3)));
            const folder=path.join(dir,'Meem-progress');
            const logs=await io.readdir(folder).catch(e=>{
                if(e.code==='ENOENT')return [];
                throw e;
            });
            let total=0,reviewed=0;
            for(const id of Object.keys(index)){
                total+=index[id].length;
                if(finished.has(id))reviewed+=index[id].length;
            }
            for(const file of logs){
                const id=file.slice(0,3);
                if(!/^\d{3}\.json$/.test(file)||!index[id]||finished.has(id))continue;
                const ids=new Set(JSON.parse(await io.readFile(path.join(folder,file),'utf8')));
                reviewed+=index[id].filter(entry=>ids.has(entry[1])).length;
            }
            if(run!==tallyRun||dir!==root)return;
            totalLine.textContent='Meems left · '+(total-reviewed).toLocaleString('en-US')+' / '+total.toLocaleString('en-US');
        } catch(e){
            if(run===tallyRun)totalLine.textContent='Meem total unavailable · Check Drive';
        }
    }
    setInterval(()=>{if(!document.hidden&&panel.open)updateTotal();},60000);
    function showSteps(name,matched,finished){
        complete.disabled=true;
        try{
            const {all,left,checked}=progress(name);
            const pos=all.findIndex(x=>x[1]===focused);
            const index=pos>=0?pos:Math.max(0,all.indexOf(left[0]));
            const [num,key,word]=all[index];
            complete.disabled=finished||!matched||busy||stepping||left.length>0;
            const count=all.length-left.length;
            const line=document.createElement('div');
            line.className='meem-count';
            line.textContent=count+' / '+all.length+' reviewed';
            const percent=document.createElement('span');
            percent.textContent=Math.floor(count*100/all.length)+'%';
            line.appendChild(percent);
            info.appendChild(line);
            const bar=document.createElement('progress');
            bar.className=left.length?'meem-progress':'meem-progress is-complete';
            bar.max=all.length;
            bar.value=count;
            bar.setAttribute('aria-label','Meems reviewed on this page');
            bar.setAttribute('aria-valuetext',line.firstChild.textContent);
            info.appendChild(bar);
            const label=document.createElement('div');
            label.textContent=(index+1)+' of '+all.length+' \u00b7 L'+num+' · '+key+'   '+word+(checked.has(key)?'  ✓':'');
            info.appendChild(label);
            const nav=document.createElement('div');
            nav.className='meem-nav';
            info.appendChild(nav);
            function button(parent,text,target,mark=false){
                const btn=document.createElement('button');
                btn.type='button';btn.textContent=text;
                btn.disabled=busy||stepping||!matched||(!mark&&!target);
                if(parent===info){btn.className='btn-primary';btn.style.width='100%';}
                btn.onclick=async()=>{
                    if(busy||stepping||btn.disabled||!matched)return;
                    stepping=true;revision++;complete.disabled=true;status.textContent='';
                    try{
                        if(mark&&(finished||focused!==key||progress(name).checked.has(key)))
                            throw Error('Progress changed. Select the Meem again.');
                        const args=[activePath,mark?key:'',target||''];
                        const result=await host('('+focusMeem.toString()+')('+args.map(v=>JSON.stringify(v)).join(',')+')');
                        if(result!=='OK')throw Error(result||'Could not select Meem.');
                        if(mark){
                            const updated=progress(name);
                            updated.checked.add(key);
                            fs.mkdirSync(updated.dir,{recursive:true});
                            const tmp=updated.file+'.'+Date.now()+'.tmp';
                            fs.writeFileSync(tmp,JSON.stringify(Array.from(updated.checked)),{flag:'wx'});
                            fs.renameSync(tmp,updated.file);
                            updateTotal();
                        }
                        focused=target||key;
                    }catch(e){focused='';status.textContent=e.message;}
                    finally{stepping=false;details();}
                };
                parent.appendChild(btn);
            }
            button(nav,'Previous',all[index-1]?.[1]);
            button(nav,'Center',key);
            button(nav,'Next',all[index+1]?.[1]);
            if(finished||!left.length)return;
            if(pos<0||checked.has(key)){
                button(info,'Go to next Meem',left[0][1]);
            }else{
                const remaining=left.filter(x=>x[1]!==key);
                const next=remaining.find(x=>all.indexOf(x)>index)||remaining[0];
                button(info,next?'Mark done & next':'Mark last Meem done',next?.[1],true);
            }
        }catch(e){status.textContent='Check Meem-index.json and page progress. '+e.message;}
    }

    function details(){
        const name=path.basename(activePath||'');
        const pending=valid(name)&&sameMushafPath(activePath,path.join(root,name));
        const finished=valid(name)&&sameMushafPath(activePath,path.join(done,name));
        const matched=(pending||finished)&&page.value===name&&!!stage.selectedIndex===finished;
        complete.disabled=busy||!matched||!pending;
        complete.hidden=!!stage.selectedIndex;
        info.textContent='';
        if(!pending&&!finished){review(name,false);return;}
        const label=document.createElement('strong');
        label.textContent='Meem · Page '+name.slice(0,3)+' · Juz '+getJuzFromPage(Number(name.slice(0,3)));
        info.appendChild(label);
        const note=document.createElement('div');
        note.textContent=(finished?'Completed':'In progress')+' · '+name;
        info.appendChild(note);
        info.title=activePath;showSteps(name,matched,finished);review(name,true);
    }
    async function sync(force){
        if(busy||stepping||checking) return;
        checking=true;
        const id=revision;
        try{
            const file=await host('getActiveDocumentPath()');
            if(busy||id!==revision||(!force&&activePath===file))return;
            if(file!==activePath)focused='';activePath=file;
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
            if(/^\d{3}-(warsh|ashabusilah)\.ai$/i.test(name))panel.open=true;
            details();
        } finally { checking=false; }
    }
    function refresh(active) {
        updateTotal();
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
        if(busy||stepping||!valid(name)||(move&&stage.selectedIndex)) return;
        const source=path.join(stage.selectedIndex?done:root,name), target=path.join(done,name);
        focused='';busy=true;revision++;
        stage.disabled=page.disabled=open.disabled=complete.disabled=true;
        let msg,closed=false;
        try {
            if(!fs.existsSync(source)) throw Error('Page unavailable. Check Drive.');
            if(move){
                const current=await host('getActiveDocumentPath()');
                if(!current||!sameMushafPath(current,source)) throw Error('Open '+name+' in Illustrator first.');
                if(progress(name).left.length)throw Error('Review all Meems first.');
                if(fs.existsSync(target)) throw Error('Already in Completed. Both copies kept.');
                fs.mkdirSync(done,{recursive:true});
                const result=await host('saveAndCloseMushafPage('+JSON.stringify(source)+')');
                if(result!=='closed') throw Error(result||'Could not save the page.');
                closed=true;
                moveFileWithoutReplacing(source,target);
                closed=false;
                activePath='';msg=name+' moved to Completed.';
                try {
                    const remaining=list(root).filter(n=>n!==name&&!fs.existsSync(path.join(done,n)));
                    const next=remaining.find(n=>n>name)||remaining[0];
                    if(next){
                        const nextPath=path.join(root,next);
                        const result=await host('openDocument('+JSON.stringify(nextPath)+')');
                        if(result==='success'){
                            activePath=nextPath;
                            msg+=' Opened '+next+'.';
                        } else msg+=' Retry opening '+next+'.';
                    }else msg+=' No pending pages left.';
                }catch(e){msg+=' Next page unavailable. '+e.message;}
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
            refresh(false);
            if(move&&activePath&&sameMushafPath(path.dirname(activePath),root)){
                page.value=path.basename(activePath);details();
            }
            status.textContent=msg;
        }
    }
    if(choose) choose.onclick=async()=>{
        if(busy||stepping) return;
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
