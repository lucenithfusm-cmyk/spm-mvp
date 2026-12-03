/* Emits the canonical candidate catalog; does not connect to or mutate any database.
   Usage: node scripts/qa/export-focal-sequence-catalog.cjs > candidate.sql
   Register only after QA and separate release approval. Never reassign existing plans. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),window={};
vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/agenda-balanced-20261128.js'),'utf8'),{window});
const pf=require('../../premium-v2/agenda-pelvic8-20261129.js'),focal=require('../../premium-v2/agenda-focal-sequence-20261203.js');
const base=pf.build(window.SPM_BALANCED_AGENDA_MANIFEST,pf.sessions).manifest;
const {manifest}=focal.build(base);
const json=JSON.stringify(manifest);
if(json.includes('$spm_focal_catalog$'))throw Error('SQL delimiter collision');
process.stdout.write("BEGIN;\nINSERT INTO public.spm_agenda_versions(version,manifest) VALUES ('"+focal.VERSION+"',$spm_focal_catalog$"+json+"$spm_focal_catalog$::jsonb) ON CONFLICT (version) DO NOTHING;\nCOMMIT;\n");
