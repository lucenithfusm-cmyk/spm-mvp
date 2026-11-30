// Generate SQL for the authorized isolated environment only. No default or active plan changes.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),window={};
vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/agenda-balanced-20261128.js'),'utf8'),{window});
const {build,sessions}=require('../../premium-v2/agenda-pelvic8-20261129.js');
const {manifest}=build(window.SPM_BALANCED_AGENDA_MANIFEST,sessions);
const fields=['id','kind','optional','condition','interaction','confidenceDay','connectionDay','erectionLesson','scenario','videoKey','practiceId','pelvicIntent','pelvicSession','tipId','wellnessId','wellnessCategory','contentId','assignmentId','contentVersion','sourceDay','scheduledDay','reminder'];
const compact=a=>a&&Object.fromEntries(fields.filter(k=>a[k]!==undefined).map(k=>[k,a[k]]));
const group=routes=>Object.fromEntries(Object.entries(routes).map(([r,days])=>[r,Object.fromEntries(Object.entries(days).map(([d,x])=>[d,{primary:compact(x.primary),support:compact(x.support),resources:x.resources.map(compact)}]))]));
const payload=JSON.stringify({version:manifest.version,routes:group(manifest.routes),variants:group(manifest.variants)});
process.stdout.write("BEGIN;\ninsert into public.spm_agenda_versions(version,manifest) values('"+manifest.version+"',$spm_manifest$"+payload+"$spm_manifest$::jsonb) on conflict(version) do nothing;\nCOMMIT;\n");
