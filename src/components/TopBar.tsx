import { useEffect,useState } from 'react';
import { FolderOpen,FilePlus2,Redo2,Save,Undo2,Upload,RefreshCw,CheckCircle2,Download,AlertCircle,X,Loader2 } from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';
import type { UpdateStatus } from '../types/ipc';

function UpdateNotice(){
 const [status,setStatus]=useState<UpdateStatus>({state:'idle'});
 const [dismissed,setDismissed]=useState(false);
 useEffect(()=>{
  const api=window.breathecut?.updates;if(!api)return;
  let active=true;
  void api.getStatus().then(s=>{if(active)setStatus(s);});
  const off=api.onStatus(s=>{if(active){setStatus(s);setDismissed(false);}});
  return()=>{active=false;off();};
 },[]);
 if(dismissed||['idle','development'].includes(status.state))return null;
 if(status.state==='current'&&Date.now()-(status.checkedAt??0)>8000)return null;
 const install=async()=>{const r=await window.breathecut?.updates.install();if(r&&!r.ok)setStatus({state:'error',message:r.message});};
 const title:Record<UpdateStatus['state'],string>={idle:'Actualizaciones',checking:'Buscando actualizaciones…',available:'Nueva versión disponible',downloading:'Descargando actualización',downloaded:'Actualización lista',current:'BreatheCut está actualizado',error:'Error de actualización',development:'Modo desarrollo',installing:'Instalando…'};
 return <div className="fixed bottom-4 right-4 z-[100] w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#343A46] bg-[#171A21] p-4 text-[#ECEDF0] shadow-2xl" role="status" aria-live="polite">
  <div className="flex items-start gap-3">
   <div className="mt-0.5 text-[#8FA8FF]">{status.state==='current'?<CheckCircle2 size={18}/>:status.state==='error'?<AlertCircle size={18}/>:['checking','downloading','installing'].includes(status.state)?<Loader2 size={18} className="animate-spin"/>:<Download size={18}/>}</div>
   <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{title[status.state]}</div><p className="mt-1 text-xs leading-relaxed text-[#A1A7B3]">{status.message||(status.version?`Versión ${status.version}`:'Estado del actualizador.')}</p>
    {status.state==='downloading'&&<div className="mt-3"><div className="h-1.5 overflow-hidden rounded-full bg-[#2A2F3A]"><div className="h-full rounded-full bg-[#7796F8]" style={{width:`${Math.max(0,Math.min(100,status.percent??0))}%`}}/></div><div className="mt-1 text-[11px] text-[#8E96A5]">{status.percent??0}%</div></div>}
    {status.state==='downloaded'&&<button onClick={()=>void install()} className="mt-3 rounded-md bg-[#5578E8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6687F3]">Instalar y reiniciar</button>}
    {status.state==='error'&&<button onClick={()=>void window.breathecut?.updates.check()} className="mt-3 flex items-center gap-1.5 rounded-md border border-[#3B4351] px-3 py-1.5 text-xs hover:bg-[#252A34]"><RefreshCw size={12}/>Reintentar</button>}
   </div>
   <button aria-label="Cerrar aviso" onClick={()=>setDismissed(true)} className="rounded p-1 text-[#7F8795] hover:bg-[#2A2F3A] hover:text-white"><X size={14}/></button>
  </div>
 </div>;
}

export function TopBar(){
 const projectName=useEditorStore(s=>s.project.metadata.name),projectFilePath=useEditorStore(s=>s.projectFilePath),isDirty=useEditorStore(s=>s.isDirty),isSaving=useEditorStore(s=>s.isSaving),canUndo=useEditorStore(s=>s.canUndo),canRedo=useEditorStore(s=>s.canRedo),undoLabel=useEditorStore(s=>s.undoLabel),redoLabel=useEditorStore(s=>s.redoLabel);
 const setNewProjectModalOpen=useEditorStore(s=>s.setNewProjectModalOpen),openProject=useEditorStore(s=>s.openProject),saveProject=useEditorStore(s=>s.saveProject),saveProjectAs=useEditorStore(s=>s.saveProjectAs),undo=useEditorStore(s=>s.undo),redo=useEditorStore(s=>s.redo),setSelection=useEditorStore(s=>s.setSelection);
 const saveStatusText=isSaving?'Saving':isDirty?'Unsaved changes':projectFilePath?'Saved':'Not saved';
 return <>
 <header className="h-11 shrink-0 flex items-center justify-between gap-4 px-3 bg-[#14161B] border-b border-[#252932] select-none">
  <div className="flex items-center gap-3 min-w-0"><div className="flex items-center gap-2 shrink-0 pr-2 border-r border-[#252932]">
   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="text-[#3B82F6]"><rect x="3" y="4" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.9"/><path d="M9.5 4V20M14.5 10L17.5 12L14.5 14V10Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>
   <span className="font-display font-semibold text-[13.5px] tracking-tight text-[#ECEDF0] whitespace-nowrap">BreatheCut</span><span className="text-[10px] text-[#727B8C]">by layCO</span>
  </div><nav className="flex items-center gap-1 shrink-0" aria-label="Project file actions">
   <button type="button" onClick={()=>setNewProjectModalOpen(true)} title="New project (Ctrl+N)" className="flex items-center gap-1.5 h-7 px-2 rounded text-[12px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730]"><FilePlus2 className="w-3.5 h-3.5"/>New</button>
   <button type="button" onClick={()=>void openProject()} title="Open .bcut project (Ctrl+O)" className="flex items-center gap-1.5 h-7 px-2 rounded text-[12px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730]"><FolderOpen className="w-3.5 h-3.5"/>Open</button>
   <button type="button" onClick={()=>void saveProjectAs()} title="Save project as…" className="h-7 px-2 rounded text-[12px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730]">Save As</button>
  </nav></div>
  <button type="button" onClick={()=>setSelection({kind:'project'})} title={projectFilePath?projectFilePath+' — Click to edit project settings':'Click to edit project settings'} className="hidden sm:flex items-center gap-2 min-w-0 max-w-md px-2 py-1 rounded hover:bg-[#1B1E25]"><span className="text-[12.5px] font-medium text-[#ECEDF0] truncate">{projectName}</span><span className="text-[#6E7585] text-xs">·</span><span className={`text-xs whitespace-nowrap ${isDirty?'text-[#E5B567]':'text-[#6E7585]'}`}>{saveStatusText}</span></button>
  <div className="flex items-center gap-1.5 shrink-0"><div className="flex items-center gap-0.5 pr-1.5 border-r border-[#252932]">
   <button type="button" onClick={undo} disabled={!canUndo} title={canUndo&&undoLabel?`Undo: ${undoLabel} (Ctrl+Z)`:'Nothing to undo'} aria-label="Undo" className="h-7 w-7 flex items-center justify-center rounded text-[#A1A7B3] hover:text-white hover:bg-[#232730] disabled:text-[#454B57]"><Undo2 className="w-3.5 h-3.5"/></button>
   <button type="button" onClick={redo} disabled={!canRedo} title={canRedo&&redoLabel?`Redo: ${redoLabel} (Ctrl+Shift+Z)`:'Nothing to redo'} aria-label="Redo" className="h-7 w-7 flex items-center justify-center rounded text-[#A1A7B3] hover:text-white hover:bg-[#232730] disabled:text-[#454B57]"><Redo2 className="w-3.5 h-3.5"/></button>
  </div><button type="button" onClick={()=>void window.breathecut?.updates.check()} title="Buscar actualizaciones" className="flex items-center gap-1.5 h-7 px-2 rounded text-xs font-medium text-[#A1A7B3] border border-[#2C313C] hover:text-white hover:bg-[#232730]"><RefreshCw className="w-3.5 h-3.5"/>Updates</button>
   <button type="button" onClick={()=>void saveProject()} disabled={isSaving} title="Save project (Ctrl+S)" className="flex items-center gap-1.5 h-7 px-2.5 rounded text-xs font-medium bg-[#1B1E25] text-[#ECEDF0] border border-[#2C313C] hover:bg-[#232730] disabled:opacity-60"><Save className="w-3.5 h-3.5"/>Save</button>
   <button type="button" disabled title="Export unavailable until the rendering engine is implemented" className="flex items-center gap-1.5 h-7 px-2.5 rounded text-xs font-medium bg-[#1B1E25]/60 text-[#6E7585] border border-[#252932]"><Upload className="w-3.5 h-3.5"/>Export</button>
  </div>
 </header><UpdateNotice/></>;
}