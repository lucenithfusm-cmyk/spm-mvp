// Live may restore directly to Today, while an explicit welcome entry shows the map.
// Follow the visible navigation; never mutate the restored day or its saved history.
async function openRestoredToday(page){
 await page.waitForFunction(()=>window.SPM_RESTORE_COMPLETE===true&&window.SPM_RESOURCE_CONTEXT?.()&&(document.querySelector('#map.on')||document.querySelector('#plan.on')));
 if(await page.locator('#map.on').isVisible())await page.locator('#goPlan').click();
 const entry=page.locator('#plan.on #spmGoToday');
 if(await entry.isVisible())await entry.click();
 await page.locator('#spmDailySession').waitFor({state:'visible'});
 await page.waitForFunction(()=>{
  const status=document.querySelector('#spmDailyStatus');
  return status&&!/Recuperando tus actividades guardadas/.test(status.textContent);
 });
}
module.exports={openRestoredToday};
