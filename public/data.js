export const reviewed = '2026-12-17';
const dm = id => `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${id}`;
export const sources = {
 warfarin: {title:'DailyMed · Warfarin sodium',url:dm('541c9a70-adaf-4ef3-94ba-ad4e70dfa057'),section:'Indications; Drug interactions §7'},
 simvastatin: {title:'DailyMed · Simvastatin',url:dm('db0f4c5a-e8e4-3ab1-e053-2995a90a1f9a'),section:'Indications; Contraindications; Drug interactions'},
 aspirin: {title:'DailyMed · Aspirin 325 mg',url:dm('a1c73edf-861d-478b-9d3c-0eddcc6879cc'),section:'Drug facts · Uses'},
 ibuprofen: {title:'DailyMed · Ibuprofen 200 mg',url:dm('1662a495-4f6a-4515-a405-557681e1a496'),section:'Drug facts · Uses; Warnings'},
 amiodarone: {title:'DailyMed · Amiodarone hydrochloride',url:dm('95cef33b-c0e6-b17c-7cbb-f5c066872705'),section:'Indications §1; Drug interactions'},
 clarithromycin: {title:'DailyMed · Clarithromycin',url:dm('de33ba3a-9df1-4076-8d5f-b603d2698096'),section:'Indications §1'},
 metformin: {title:'DailyMed · Metformin hydrochloride',url:dm('286d959a-51cb-4dbd-a3e8-1ea2f00b54c7'),section:'Indications §1'}
};
export const drugs = [
 {id:'warfarin',name:'Warfarin',zh:'華法林',aliases:['warfarin sodium','可邁丁','coumadin'],ingredient:'Warfarin sodium',category:'抗凝血劑',indication:'預防及治療靜脈血栓、肺栓塞，以及部分心房顫動相關的血栓栓塞。',mechanism:'抑制維生素 K 依賴性凝血因子的合成。',note:'需依 INR 監測與個別狀況調整治療。',color:'#55776a'},
 {id:'aspirin',name:'Aspirin',zh:'阿斯匹靈',aliases:['acetylsalicylic acid','乙醯水楊酸'],ingredient:'Aspirin（乙醯水楊酸）',category:'NSAID',indication:'此處引用的 325 mg 標籤：短暫緩解輕微疼痛與發燒。',mechanism:'具止痛、退燒與血小板抑制作用。',note:'適應症與劑型及劑量有關，請查看實際產品標籤。',color:'#bd8b64'},
 {id:'ibuprofen',name:'Ibuprofen',zh:'布洛芬',aliases:['advil','ibuprofen usp'],ingredient:'Ibuprofen',category:'NSAID',indication:'短暫緩解頭痛、牙痛、肌肉疼痛等輕微疼痛與發燒。',mechanism:'非類固醇消炎藥，具有止痛、退燒作用。',note:'標籤提醒胃腸出血風險；併用其他 NSAID 時須特別留意。',color:'#ba9860'},
 {id:'amiodarone',name:'Amiodarone',zh:'胺碘酮',aliases:['amiodarone hydrochloride','臟得樂'],ingredient:'Amiodarone hydrochloride',category:'抗心律不整藥',indication:'其他治療無效或不耐受時，治療危及生命的復發性心室顫動或血流動力學不穩定的心室頻脈。',mechanism:'抗心律不整藥；可能影響其他藥物的代謝。',note:'此口服標籤的適應症有限，治療需由專業人員監督。',color:'#7a83a1'},
 {id:'simvastatin',name:'Simvastatin',zh:'辛伐他汀',aliases:['zocor'],ingredient:'Simvastatin',category:'降血脂藥',indication:'配合飲食控制降低血脂；特定族群用於降低心血管事件風險。',mechanism:'HMG-CoA 還原酶抑制劑；受 CYP3A4 代謝相關交互作用影響。',note:'併用藥物可能增加肌病與橫紋肌溶解風險。',color:'#7d9d88'},
 {id:'clarithromycin',name:'Clarithromycin',zh:'克拉黴素',aliases:['klaricid','克拉霉素'],ingredient:'Clarithromycin',category:'抗生素',indication:'治療標籤所列的敏感細菌感染；部分幽門螺旋桿菌療程需合併其他藥物。',mechanism:'巨環類抗生素。',note:'不適用於病毒感染。',color:'#aa82a0'},
 {id:'metformin',name:'Metformin',zh:'二甲雙胍',aliases:['metformin hydrochloride','glucophage','庫魯化'],ingredient:'Metformin hydrochloride',category:'降血糖藥',indication:'配合飲食及運動，改善第二型糖尿病的血糖控制。',mechanism:'雙胍類降血糖藥。',note:'需評估腎功能；本示範尚未收錄此藥的交互作用。',color:'#7794a5'}
];
export const levels = {contraindicated:{label:'標籤禁忌併用',color:'#b74146'},major:{label:'需專業評估',color:'#bb7642'},monitor:{label:'需監測／劑量限制',color:'#8c782d'}};
export const interactions = [
 {id:'wa-as',a:'warfarin',b:'aspirin',level:'major',title:'出血風險增加',mechanism:'抗凝血與血小板抑制作用疊加，增加出血風險。',action:'請醫師或藥師評估併用必要性並監測出血徵象。',source:'warfarin'},
 {id:'wa-ib',a:'warfarin',b:'ibuprofen',level:'major',title:'出血風險增加',mechanism:'Warfarin 與 NSAID 併用可增加出血風險。',action:'請醫療專業人員評估並監測出血徵象。',source:'warfarin'},
 {id:'wa-am',a:'warfarin',b:'amiodarone',level:'monitor',title:'抗凝血效果可能增強',mechanism:'Amiodarone 抑制相關代謝酵素，可能提高 Warfarin 暴露量。',action:'新增、停用或調整併用藥時，由專業人員監測 INR 並評估療程。',source:'warfarin'},
 {id:'si-cl',a:'simvastatin',b:'clarithromycin',level:'contraindicated',title:'肌病與橫紋肌溶解風險',mechanism:'Clarithromycin 為強 CYP3A4 抑制劑，會提高 Simvastatin 暴露量。',action:'Simvastatin 標籤將此組合列為禁忌併用，需由醫師調整療程。',source:'simvastatin'},
 {id:'si-am',a:'simvastatin',b:'amiodarone',level:'monitor',title:'肌病風險與劑量限制',mechanism:'併用可增加 Simvastatin 相關肌病風險。',action:'標籤對此併用訂有劑量上限；請醫師或藥師查閱完整標籤與個別療程。',source:'simvastatin'},
 {id:'as-ib',a:'aspirin',b:'ibuprofen',level:'major',title:'出血風險與血小板作用干擾',mechanism:'併用 NSAID 增加胃出血風險；Ibuprofen 可能減弱 Aspirin 的心血管保護作用。',action:'請專業人員評估併用與替代方案。',source:'ibuprofen'}
];
