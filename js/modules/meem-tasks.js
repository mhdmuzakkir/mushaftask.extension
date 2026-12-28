(function () {
    function copyMeemArtwork(input,output,target,keys) {
        var src=null,dst=null,active=app.documents.length?app.activeDocument:null;
        var old=app.userInteractionLevel;
        function collect(doc,shared){
            var master=doc.layers.getByName("Meem"),w=master.layers.getByName("Warsh Included"),m=w.layers.getByName("Madd");
            var map={},groups=[],i,k;
            if(master.layers.length!==(shared?2:1)||w.layers.length!==1||m.layers.length||master.pageItems.length)throw Error("Unexpected Meem layers");
            if(shared)master.layers.getByName("Rest");
            for(i=0;i<keys.length;i++){
                var suffix=keys[i].replace(/:/g,"-");
                for(k=0;k<2;k++){
                    var layer=k?m:w,found=null;
                    for(var j=0;j<layer.pageItems.length;j++){
                        var g=layer.pageItems[j],name=g.name;
                        if(g.typename==="GroupItem"&&(k?name==="Madd-"+suffix||name==="madd-"+suffix:name==="kum-"+suffix||name==="Word-"+suffix||name==="Check-"+suffix)){
                            if(found)throw Error("Duplicate "+suffix);
                            found=g;
                        }
                    }
                    if(!found||!found.pageItems.length||found.hidden||found.locked)throw Error("Check word or madd "+suffix);
                    groups.push(found);
                }
            }
            if(w.pageItems.length!==keys.length||m.pageItems.length!==keys.length)throw Error("Unexpected loose or missing items");
            return groups;
        }
        function signature(o){
            var a=[o.name,o.typename],b=o.geometricBounds;
            for(var k=0;k<4;k++)a.push(Math.round(b[k]*100));
            if(o.typename==='GroupItem')a.push(o.pageItems.length);
            return a.join('|');
        }
        function other(doc){
            var r=doc.layers.getByName("Meem").layers.getByName("Rest"),b=doc.layers.getByName("Border"),out=[b.pageItems.length,b.locked,b.visible];
            for(var i=0;i<r.pageItems.length;i++)out.push(signature(r.pageItems[i]));
            return out.join('#');
        }
        try{
            for(var i=0;i<app.documents.length;i++){
                var fn="";
                try{fn=app.documents[i].fullName.fsName.toLowerCase();}catch(ignore){}
                if(fn===File(target).fsName.toLowerCase())throw Error("Close the shared page first");
            }
            app.userInteractionLevel=UserInteractionLevel.DONTDISPLAYALERTS;
            src=app.open(File(input));dst=app.open(File(output));
            if(src.artboards[0].artboardRect.join()!=dst.artboards[0].artboardRect.join())throw Error("Artboards differ");
            var a=collect(src,false),b=collect(dst,true),keep=other(dst),count=0,expected=[];
            for(i=0;i<a.length;i++){
                if(a[i].name!==b[i].name)throw Error("Different group name");
                expected.push(signature(a[i]));

                var g=a[i].duplicate(b[i].layer,ElementPlacement.PLACEATEND);
                if(signature(g)!==expected[i])throw Error("Copied geometry differs "+a[i].name);
                b[i].remove();count++;
            }
            if(!count)return "OK 0";
            dst.save();dst.close(SaveOptions.DONOTSAVECHANGES);dst=null;
            dst=app.open(File(output));b=collect(dst,true);
            if(other(dst)!==keep)throw Error("Rest or border changed");
            for(i=0;i<b.length;i++)if(signature(b[i])!==expected[i])throw Error("Saved geometry differs "+b[i].name);
            return "OK "+count;
        }catch(err){return "Hold: "+err.message+" (line "+err.line+")";}
        finally{
            if(dst)dst.close(SaveOptions.DONOTSAVECHANGES);
            if(src)src.close(SaveOptions.DONOTSAVECHANGES);
            app.userInteractionLevel=old;
            if(active)active.activate();
        }
    }
    async function syncWarshPage(root,name,host,copyMeemArtwork){
        const fs=require('fs'),io=fs.promises,path=require('path'),crypto=require('crypto');
        if(!/^\d{3}\.ai$/i.test(name)||path.basename(root)!=='AI-pages'||path.basename(path.dirname(root))!=='Meem')throw Error('Select the main Meem AI-pages folder');
        const parent=path.dirname(root),id=name.slice(0,3);
        const base=warshRoot(root);
        const record=path.join(parent,'Sync history',id);
        const registry=path.join(path.dirname(parent),'reports','pc1','Meem Warsh','Verified pages.csv');
        const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
        const read=async file=>JSON.parse(await io.readFile(file,'utf8'));
        const exists=async file=>{try{await io.stat(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
        const pendingSource=path.join(base,name),finishedSource=path.join(base,'Completed',name);
        if(await exists(pendingSource)===await exists(finishedSource))throw Error('Missing or duplicate Warsh page');
        const source=await exists(pendingSource)?pendingSource:finishedSource;
        const row=(await io.readFile(registry,'utf8')).split(/\r?\n/).find(s=>s.startsWith('"'+id+'",'));
        if(!row)throw Error('Unverified Warsh page');
        const fields=row.replace(/"/g,'').split(',');
        const keys=(await read(path.join(root,'Meem-index.json')))[id].filter(x=>x[3]).map(x=>x[1]);
        if(fields[2]!=='verified'||!keys.length||keys.slice().sort().join(' ')!==fields[3].split(' ').sort().join(' '))throw Error('Word IDs differ');
        const journal=path.join(record,'current.json');
        const baseline=await exists(journal)?await read(journal):{warsh:fields[5].toLowerCase(),shared:fields[4].toLowerCase()};
        const data=await io.readFile(source),hash=digest(data);
        if(hash===baseline.warsh)return 'Already synced';
        const pending=path.join(root,name),complete=path.join(root,'Completed',name);
        if(await exists(pending)===await exists(complete))throw Error('Missing or duplicate shared page');
        const target=await exists(pending)?pending:complete;
        const previous=await io.readFile(target);
        if(digest(previous)!==baseline.shared)throw Error('Shared page edited separately. Compare both versions.');
        await io.mkdir(record,{recursive:true});
        const lock=path.join(record,'busy');
        await io.mkdir(lock);
        const stamp=Date.now()+'-'+crypto.randomBytes(4).toString('hex');
        const tmp=await io.mkdtemp(path.join(require('os').tmpdir(),'MeemProof-'));
        const input=path.join(tmp,'input.ai'),output=path.join(tmp,'output.ai');
        try{
            await io.writeFile(input,data);await io.writeFile(output,previous);
            const result=await host('('+copyMeemArtwork.toString()+').apply(null,'+JSON.stringify([input,output,target,keys])+')');
            if(result!=='OK '+keys.length*2)throw Error(result||'Illustrator did not verify the copy');
            const ready=await io.readFile(output);
            const receipt={warsh:hash,shared:digest(ready),previous:baseline.shared,keys,stamp};
            const proof=path.join(record,stamp+'.ai'),temp=path.join(record,stamp+'.json');
            await io.writeFile(path.join(record,stamp+'-before.ai'),previous,{flag:'wx'});
            await io.writeFile(proof,ready,{flag:'wx'});
            await io.writeFile(temp,JSON.stringify(receipt),{flag:'wx'});
            if(digest(await io.readFile(source))!==hash||digest(await io.readFile(target))!==baseline.shared||digest(await io.readFile(proof))!==receipt.shared)throw Error('Page changed during sync. Retry.');
            await io.rename(proof,target);
            if(digest(await io.readFile(target))!==receipt.shared)throw Error('Check sync history before continuing');
            await io.rename(temp,journal);
            return 'Synced '+keys.length+' shared Meems';
        }finally{
            await io.rmdir(lock);
            for(const f of [input,output])await io.unlink(f).catch(()=>{});
            await io.rmdir(tmp).catch(()=>{});
        }
    }
    const popup = document.getElementById('navigatePopup');
    const box = popup.querySelector('.popup-content');
    const panel = document.createElement('details');
    panel.id = 'meemTasks';
    panel.style.cssText = 'padding:7px;flex-shrink:0;line-height:1.5';
    panel.innerHTML = `
      <summary style="cursor:pointer;font-weight:bold;color:#52c9be">Meem</summary>
      <select aria-label="Meem set" style="width:100%;margin-top:5px">
        <option value="shared">Shared Meem</option>
        <option value="warsh">Warsh Meem</option>
      </select>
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
    const [editionSelect,stage,page] = panel.querySelectorAll('select');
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
    function warshRoot(base){return path.join(path.dirname(base),'Warsh','Meem','AI-pages');}
    let sharedRoot=root, warsh=false, done=path.join(root,'Completed');
    const editionKey='meem.selectedSet';
    function selectSet(value){
        warsh=value==='warsh';
        editionSelect.value=warsh?'warsh':'shared';
        root=warsh?warshRoot(sharedRoot):sharedRoot;
        done=path.join(root,'Completed');
        focused='';
        stage.selectedIndex=0;
        page.options.length=0;
        info.textContent=totalLine.textContent='';
        complete.disabled=open.disabled=true;
        try{localStorage.setItem(editionKey,editionSelect.value);}catch(e){}
    }
    function readCatalog(){
        const index=JSON.parse(fs.readFileSync(path.join(sharedRoot,'Meem-index.json'),'utf8'));
        if(!warsh)return index;
        const subset={};
        for(const id of Object.keys(index)){
            const words=index[id].filter(row=>row[3]);
            if(words.length)subset[id]=words;
        }
        return subset;
    }
    const host = code => new Promise(resolve => new CSInterface().evalScript(code,resolve));
    const valid = name => /^\d{3}\.ai$/i.test(name) && +name.slice(0,3)>0 && +name.slice(0,3)<=604;
    const list = dir => fs.readdirSync(dir).filter(valid).sort();
    let busy=false, revision=0, activePath='', checking=false;
    let checksRoot='',checks=null;
    function review(name,meem){
        const edition=/^(\d{3})-(warsh|ashabusilah)\.ai$/i.exec(name);
        if(!meem&&!edition)return;
        try {
            if(checksRoot!==sharedRoot||!checks){
                const source=path.join(sharedRoot,'Meem-checks.json');
                if(!fs.existsSync(source)){
                    if(meem)info.appendChild(document.createTextNode('Farsh index unavailable. Check Drive before transfer.'));
                    return;
                }
                checks=JSON.parse(fs.readFileSync(source,'utf8'));
                checksRoot=sharedRoot;
            }
            const folder=path.join(root,'Farsh-checks');
            for(const t of checks[name.slice(0,3)]||[]){
                if(meem&&warsh&&t.edition.toLowerCase()!=='warsh')continue;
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
            catalog=readCatalog();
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
            const index=dir===indexRoot&&catalog?catalog:readCatalog();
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
            const count=finished?all.length:all.length-left.length;
            const line=document.createElement('div');
            line.className='meem-count';
            line.textContent=count+' / '+all.length+' reviewed';
            const percent=document.createElement('span');
            percent.textContent=Math.floor(count*100/all.length)+'%';
            line.appendChild(percent);
            info.appendChild(line);
            const bar=document.createElement('progress');
            bar.className=!finished&&left.length?'meem-progress':'meem-progress is-complete';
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
        label.textContent=editionSelect.options[editionSelect.selectedIndex].text+' · Page '+name.slice(0,3)+' · Juz '+getJuzFromPage(Number(name.slice(0,3)));
        info.appendChild(label);
        const note=document.createElement('div');
        note.textContent=(finished?'Completed':'In progress')+' · '+name;
        info.appendChild(note);
        info.title=activePath;showSteps(name,matched,finished);review(name,true);
    }
    // Warsh-only AI pages feed the shared review pages. Never target production Ajza.
    const syncNotice=document.createElement('div');
    syncNotice.setAttribute('role','status');
    syncNotice.style.cssText='font-size:11px;line-height:1.4;overflow-wrap:anywhere';
    const retrySync=document.createElement('button');
    retrySync.type='button';retrySync.textContent='Retry Warsh sync';retrySync.hidden=true;
    panel.appendChild(syncNotice);panel.appendChild(retrySync);
    let watching='',lastSeen='',retryFile='',syncRunning=false;
    function warshPage(file){
        return inSet(file,warshRoot(sharedRoot));
    }
    function inSet(file,base){
        if(!file||!valid(path.basename(file)))return false;
        const dir=path.dirname(file);
        return sameMushafPath(dir,base)||sameMushafPath(dir,path.join(base,'Completed'));
    }
    async function checkWarsh(file,forced){
        if(!warshPage(file)||syncRunning||busy||stepping)return;
        let owns=false;
        const name=path.basename(file),selectedRoot=sharedRoot;
        try{
            const stat=await fs.promises.stat(file);
            const signature=file+'|'+stat.size+'|'+stat.mtimeMs;
            if((!forced&&signature===lastSeen)||syncRunning||busy||stepping||sharedRoot!==selectedRoot)return;
            if(!forced&&Date.now()-stat.mtimeMs<1200)return;
            lastSeen=signature;
            owns=true;syncRunning=true;busy=true;retrySync.hidden=true;
            syncNotice.textContent='Checking Warsh '+name+'…';
            const result=await syncWarshPage(selectedRoot,name,host,copyMeemArtwork);
            syncNotice.textContent='Warsh '+name+' · '+result;
            retryFile='';
        } catch(error){
            retryFile=file;retrySync.hidden=false;
            syncNotice.textContent='Warsh '+name+' · '+error.message;
        } finally{
            if(owns){busy=false;syncRunning=false;details();}
        }
    }
    retrySync.onclick=()=>checkWarsh(retryFile,true);

    async function sync(force){
        if(busy||stepping||checking) return;
        checking=true;
        const id=revision;
        try{
            const file=await host('getActiveDocumentPath()');
            if(busy||id!==revision)return;
            const prior=watching;
            watching=warshPage(file)?file:'';
            if(prior&&prior!==watching)await checkWarsh(prior,true);
            if(watching){
                if(prior!==watching)panel.open=true;
                await checkWarsh(watching,false);
            }
            if(busy||id!==revision||(!force&&activePath===file))return;
            if(file!==activePath)focused='';activePath=file;
            const name=path.basename(file||'');
            if(valid(name)){
                if(warshPage(file)&&!warsh)selectSet('warsh');
                else if(inSet(file,sharedRoot)&&warsh)selectSet('shared');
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
            panel.querySelector('summary').textContent=editionSelect.options[editionSelect.selectedIndex].text+' · '+pending.length+' pending · '+finished.length+' completed';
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
            if(active)sync(!activePath);
        } catch(e) {
            page.options.length=0;
            panel.querySelector('summary').textContent=editionSelect.options[editionSelect.selectedIndex].text;
            status.textContent=(warsh?'Check Warsh/Meem/AI-pages. ':'Choose the shared Meem/AI-pages folder. ')+e.message;
            open.disabled=complete.disabled=true;
        }
    }
    async function run(move) {
        const name=page.value;
        if(busy||stepping||!valid(name)||(move&&stage.selectedIndex)) return;
        // Flush saved Warsh edits before switching to another file, particularly
        // the shared copy, which Illustrator cannot safely replace once open.
        if(!move && warshPage(activePath) && !sameMushafPath(activePath,path.join(stage.selectedIndex?done:root,name))){
            const prior=activePath,rev=revision;
            await checkWarsh(prior,true);
            if(revision!==rev||busy||stepping||page.value!==name)return;
            if(watching===prior)watching='';
        }
        const source=path.join(stage.selectedIndex?done:root,name), target=path.join(done,name);
        focused='';busy=true;revision++;
        editionSelect.disabled=stage.disabled=page.disabled=open.disabled=complete.disabled=true;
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
                if(warsh){
                    status.textContent='Syncing Warsh changes before completing…';
                    syncNotice.textContent=await syncWarshPage(sharedRoot,name,host,copyMeemArtwork);
                    retryFile='';retrySync.hidden=true;
                }
                moveFileWithoutReplacing(source,target);
                if(warsh&&watching&&sameMushafPath(watching,source))watching='';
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
            busy=false;editionSelect.disabled=stage.disabled=page.disabled=false;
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
        if(!selected||selected==='null'||busy||stepping) return;
        try {
            const candidate=path.normalize(selected);
            if(path.basename(path.dirname(path.dirname(candidate))).toLowerCase()==='warsh'||warshPage(path.join(candidate,'003.ai')))throw Error('Select the shared Meem/AI-pages folder. Warsh sync uses its sibling folder.');
            const completed=path.join(candidate,'Completed');
            if(path.basename(candidate).toLowerCase()!=='ai-pages' ||
               (!list(candidate).length && !(fs.existsSync(completed)&&list(completed).length))) {
                throw Error('Choose the AI-pages folder inside Meem.');
            }
            localStorage.setItem(storageKey,candidate);
            sharedRoot=candidate;
            watching=retryFile=lastSeen='';
            retrySync.hidden=true;syncNotice.textContent='';
            selectSet(editionSelect.value);
            stage.selectedIndex=0;
            refresh(true);
        } catch(e) { status.textContent=e.message; }
    };
    let initial='shared';
    try{initial=localStorage.getItem(editionKey);}catch(e){}
    selectSet(initial);
    editionSelect.onchange=()=>{
        if(busy||stepping){editionSelect.value=warsh?'warsh':'shared';return;}
        selectSet(editionSelect.value);
        refresh(false);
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
