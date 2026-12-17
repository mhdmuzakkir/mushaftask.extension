(function(){
 var box=document.querySelector('#navigatePopup .popup-content');
 if(!box)return;
 var jobs=[
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/ashabu hamzah/003-ashabu hamzah-pilot.ai",
    "edition": "ashabu hamzah",
    "number": "003",
    "profiles": [
      "khalaf_an_hamza",
      "khallad",
      "abu_al_harith",
      "duri_kisai",
      "ishaq",
      "idris"
    ],
    "roles": {}
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/ashabu hamzah/010-ashabu hamzah-pilot.ai",
    "edition": "ashabu hamzah",
    "number": "010",
    "profiles": [
      "khalaf_an_hamza",
      "khallad",
      "abu_al_harith",
      "duri_kisai",
      "ishaq",
      "idris"
    ],
    "roles": {}
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/ashabu hamzah/019-ashabu hamzah-pilot.ai",
    "edition": "ashabu hamzah",
    "number": "019",
    "profiles": [
      "khalaf_an_hamza",
      "khallad",
      "abu_al_harith",
      "duri_kisai",
      "ishaq",
      "idris"
    ],
    "roles": {}
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/ashabusilah/003-ashabusilah-pilot.ai",
    "edition": "ashabusilah",
    "number": "003",
    "profiles": [
      "qalun",
      "bazzi",
      "qunbul",
      "ibn_wardan",
      "ibn_jammaz"
    ],
    "roles": {
      "Ayah Numbering/Madani Awwal": [
        "ibn_wardan",
        "ibn_jammaz"
      ],
      "Ayah Numbering/Makki": [
        "bazzi",
        "qunbul"
      ],
      "Ayah Numbering/Madani Akheer": [
        "qalun"
      ],
      "Common Usul/Sila Meem": [
        "qalun",
        "bazzi",
        "qunbul",
        "ibn_wardan",
        "ibn_jammaz"
      ]
    }
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/ashabusilah/007-ashabusilah-pilot.ai",
    "edition": "ashabusilah",
    "number": "007",
    "profiles": [
      "qalun",
      "bazzi",
      "qunbul",
      "ibn_wardan",
      "ibn_jammaz"
    ],
    "roles": {
      "Ayah Numbering/Madani Awwal": [
        "ibn_wardan",
        "ibn_jammaz"
      ],
      "Ayah Numbering/Makki": [
        "bazzi",
        "qunbul"
      ],
      "Ayah Numbering/Madani Akheer": [
        "qalun"
      ],
      "Common Usul/Sila Meem": [
        "qalun",
        "bazzi",
        "qunbul",
        "ibn_wardan",
        "ibn_jammaz"
      ],
      "Ibn Kathir/Common Usul/Sila Haa": [
        "bazzi",
        "qunbul"
      ]
    }
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/ashabusilah/017-ashabusilah-pilot.ai",
    "edition": "ashabusilah",
    "number": "017",
    "profiles": [
      "qalun",
      "bazzi",
      "qunbul",
      "ibn_wardan",
      "ibn_jammaz"
    ],
    "roles": {
      "Ayah Numbering/Madani Awwal": [
        "ibn_wardan",
        "ibn_jammaz"
      ],
      "Ayah Numbering/Makki": [
        "bazzi",
        "qunbul"
      ],
      "Ayah Numbering/Madani Akheer": [
        "qalun"
      ],
      "Common Usul/Sila Meem": [
        "qalun",
        "bazzi",
        "qunbul",
        "ibn_wardan",
        "ibn_jammaz"
      ],
      "Ibn Kathir/Common Usul/Sila Haa": [
        "bazzi",
        "qunbul"
      ]
    }
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/basri/003-basri-pilot.ai",
    "edition": "basri",
    "number": "003",
    "profiles": [
      "duri_abu_amr",
      "susi",
      "ruways",
      "rawh"
    ],
    "roles": {}
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/basri/013-basri-pilot.ai",
    "edition": "basri",
    "number": "013",
    "profiles": [
      "duri_abu_amr",
      "susi",
      "ruways",
      "rawh"
    ],
    "roles": {}
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/basri/019-basri-pilot.ai",
    "edition": "basri",
    "number": "019",
    "profiles": [
      "duri_abu_amr",
      "susi",
      "ruways",
      "rawh"
    ],
    "roles": {}
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/shaami/003-shaami-pilot.ai",
    "edition": "shaami",
    "number": "003",
    "profiles": [
      "hisham",
      "ibn_dhakwan"
    ],
    "roles": {
      "Shaami - Ornament Color": [
        "hisham",
        "ibn_dhakwan"
      ],
      "Dimashqi": [
        "hisham",
        "ibn_dhakwan"
      ]
    }
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/shaami/013-shaami-pilot.ai",
    "edition": "shaami",
    "number": "013",
    "profiles": [
      "hisham",
      "ibn_dhakwan"
    ],
    "roles": {
      "Shaami - Ornament Color": [
        "hisham",
        "ibn_dhakwan"
      ]
    }
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/shaami/019-shaami-pilot.ai",
    "edition": "shaami",
    "number": "019",
    "profiles": [
      "hisham",
      "ibn_dhakwan"
    ],
    "roles": {
      "Shaami - Ornament Color": [
        "hisham",
        "ibn_dhakwan"
      ]
    }
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/Shuba-New/008-shuba-pilot.ai",
    "edition": "Shuba-New",
    "number": "008",
    "profiles": [
      "shuba"
    ],
    "roles": {}
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/Shuba-New/010-shuba-pilot.ai",
    "edition": "Shuba-New",
    "number": "010",
    "profiles": [
      "shuba"
    ],
    "roles": {}
  },
  {
    "file": "G:/My Drive/mushafproject/mushaffiles/Latest Staging/Whole-word pilots/Shuba-New/013-shuba-pilot.ai",
    "edition": "Shuba-New",
    "number": "013",
    "profiles": [
      "shuba"
    ],
    "roles": {}
  }
];
 // Runs in Illustrator. Home must never open another document.
 function switchPilot(job,reader,activeOnly){
 try{
 var f=File(job.file);
 if(activeOnly && !app.documents.length)return 'No pilot is open.';
 if(!activeOnly && !f.exists)return 'Pilot file unavailable';
 var d=activeOnly ? app.activeDocument : app.open(f);
 if(d.fullName.fsName.toLowerCase()!=f.fsName.toLowerCase())return 'Open the matching staging pilot before switching.';
 var rules={};
 for(var path in job.roles)if(job.roles.hasOwnProperty(path)){
   rules[path]=false;
   for(var i=0;i<job.roles[path].length;i++)if(job.roles[path][i]===reader)rules[path]=true;
 }
 var result=switchMushafWords(d,job.number,reader,rules,true,true);
 if(result!=='OK')return result;
 return 'Showing '+reader.replace(/_/g,' ');
 }catch(e){return 'ERROR: '+e}
}
 function run(job,id,activeOnly,done){
   if(job.profiles.indexOf(id)<0)return done('Unknown pilot reading.');
   var args=[job,id,activeOnly].map(function(value){return JSON.stringify(value)});
   try{
     new CSInterface().evalScript('('+switchPilot.toString()+')('+args.join(',')+')',done);
   }catch(e){done(e.message)}
 }
 window.wholeWordPilots={
   find:function(file){
     return jobs.find(function(j){return j.file.split('/').pop().toLowerCase()===file.toLowerCase()});
   },
   switchActive:function(job,id,done){
     run(job,id,true,function(msg){
       var ok=msg && msg.indexOf('Showing ')===0;
       if(ok && jobs[page.value]===job){
         reader.value=id;
         el.lastChild.textContent=msg;
       }
       done(ok?'OK':msg);
     });
   }
 };

 var el=document.createElement('details');
 el.id='wholeWordPilotGuide';
 el.style.cssText='padding:6px;line-height:1.4;flex-shrink:0';
 el.innerHTML='<summary style="cursor:pointer;font-weight:bold">Whole-word pilots · 15 pages</summary><p>Choose the edition and page, then the Riwayah. Use the button below each time you switch.</p><select aria-label="Pilot page" style="width:100%"></select><select aria-label="Pilot Riwayah" style="width:100%"></select><button type="button" class="btn-primary">Open / switch Riwayah</button><p>Check the tab ends in -pilot.ai. Use Show khilaaf only on Home to inspect complete words while switching.</p><div role="status"></div>';
 box.insertBefore(el,box.querySelector('.goto-group-container'));
  var menus=el.querySelectorAll('select'),page=menus[0],reader=menus[1],btn=el.querySelector('button');
 jobs.forEach(function(j,i){page.add(new Option(j.edition+' '+j.number,i))});
 page.onchange=function(){
   reader.options.length=0;
   jobs[page.value].profiles.forEach(function(s){reader.add(new Option(s.replace(/_/g,' '),s))});
 };
 page.onchange();
 btn.onclick=function(){
  var job=jobs[page.value],r=reader.value;
  btn.disabled=true;
  run(job,r,false,function(msg){
    if(msg && msg.indexOf('Showing ')===0) window.refreshReaderView(job.number,job.file.split('/').pop().slice(4,-3),r);
    btn.disabled=false;el.lastChild.textContent=msg;
  });
 };
})();
