const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../jsx/hostscript.jsx', 'utf8');
let redraws = 0;
const ctx = {app:{redraw(){redraws++;}}};
vm.runInNewContext(src.slice(src.indexOf('// Query or change only')),ctx);
const doc = {typename:'Document',layers:[],groupItems:[]};
doc.layers.getByName = function(name){return this.find(l=>l.name===name)};
function layer(name){
    const l={typename:'Layer',parent:doc,name,visible:false,locked:true};
    doc.layers.push(l);
    return l;
}
const text=layer('Quran Text'), original=layer('Original words'), variant=layer('Hisham');
function word(parent,address,ids){
    const item={parent,typename:'GroupItem',hidden:true,locked:true,
        name:['009',address,parent.name,ids].join(' | ')};
    doc.groupItems.push(item);
    return item;
}
const plain=word(original,'2:59:7','ibn_dhakwan');
const marked=word(variant,'2:59:7','hisham');
const shared=word(variant,'2:58:16','hisham + ibn_dhakwan');
const paired=word(original,'2:58:16 + 2:58:17','hisham + ibn_dhakwan');
const run=id=>ctx.switchMushafWords(doc,'009',id,{},false);
const snapshot=()=>[...doc.layers,...doc.groupItems].map(o=>[o.locked,o.visible,o.hidden]);
for(const id of ['hisham','ibn zakwan','hisham','ibn_dhakwan','hisham']){
    assert.equal(run(id),'OK');
    assert(text.visible && original.visible && variant.visible);
    assert.equal(plain.hidden,id==='hisham');
    assert.equal(marked.hidden,!plain.hidden);
    assert(!shared.hidden && !paired.hidden && snapshot().every(row=>row[0]));
}
const before=snapshot();
let fail=true;
Object.defineProperty(plain,'hidden',{get(){return this.value??true},set(value){
    if(fail){fail=false;throw Error('injected failure')}
    this.value=value;
}});
assert.match(run('ibn_dhakwan'),/009 .*2:59:7.*injected failure/);
assert.deepStrictEqual(snapshot(),before);
plain.name=plain.name.replace('ibn_dhakwan','hisham');
assert.match(run('hisham'),/2:59:7.*2 matches/);
assert.match(run('ibn_dhakwan'),/2:59:7.*0 matches/);
assert.deepStrictEqual(snapshot(),before);
assert.equal(redraws,5);
console.log('Repeated switching, aliases, paired addresses, shared groups, locks, rollback and conflicts passed.');

doc.name = '009-shaami.ai';
ctx.app.documents = [doc];
ctx.app.activeDocument = doc;
plain.name = plain.name.replace('hisham', 'ibn_dhakwan');
for (const hide of [true, false]) {
    assert.equal(ctx.mushafTextVisibility(doc.name, hide), hide ? 'hidden' : 'visible');
    for (const reader of ['ibn_dhakwan', 'hisham']) {
        assert.equal(ctx.applyReaderView(doc.name, {}, [], reader, reader), 'OK');
        assert.equal(text.visible, !hide);
        assert(text.locked && original.visible && !shared.hidden);
        assert.equal(plain.hidden, reader === 'hisham');
        assert.equal(marked.hidden, !plain.hidden);
    }
}
console.log('Khilaaf toggle and reader switches passed.');
