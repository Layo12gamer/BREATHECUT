import type { } from 'react';
export type AppMenuAction='new-project'|'open-project'|'save-project'|'save-project-as'|'import-media'|'undo'|'redo'|'toggle-playback'|'go-start'|'go-end';
export type UpdateState='idle'|'checking'|'available'|'downloading'|'downloaded'|'current'|'error'|'development'|'installing';
export interface UpdateStatus { readonly state:UpdateState; readonly version?:string; readonly percent?:number; readonly transferred?:number; readonly total?:number; readonly bytesPerSecond?:number; readonly message?:string; readonly checkedAt?:number; }
export interface AppRuntimeInfo { readonly name:string; readonly version:string; readonly platform:string; readonly arch:string; readonly electronVersion?:string; readonly chromeVersion?:string; }
export interface PickedMediaFile { readonly path:string; readonly name:string; readonly sizeBytes:number; readonly lastModifiedMs:number; readonly readable:boolean; readonly previewUrl:string|null; readonly fileObject?:File; }
export interface PathCheckResult { readonly path:string; readonly exists:boolean; readonly readable:boolean; readonly sizeBytes:number; readonly lastModifiedMs:number; readonly previewUrl:string|null; readonly errorCode?:string; }
export interface FFmpegBackendInfo { readonly available:boolean; readonly executablePath:string|null; readonly version:string|null; readonly licensingNote:string; readonly exportImplemented:boolean; }
export interface BreatheCutDesktopAPI {
 readonly runtime:'electron'|'browser';
 readonly app:{getInfo():Promise<AppRuntimeInfo>;onMenuAction(listener:(action:AppMenuAction)=>void):()=>void};
 readonly project:{
  openDialog():Promise<{readonly canceled:true}|{readonly canceled:false;readonly filePath:string;readonly content:string}>;
  readFile(filePath:string):Promise<{readonly filePath:string;readonly content:string}>;
  save(filePath:string,content:string):Promise<{readonly filePath:string;readonly savedAt:string}>;
  saveAsDialog(suggestedName:string,content:string):Promise<{readonly canceled:true}|{readonly canceled:false;readonly filePath:string;readonly savedAt:string}>;
  writeRecovery(content:string,sourcePath:string|null):Promise<{readonly ok:true}>;
  readRecovery():Promise<{readonly exists:false}|{readonly exists:true;readonly content:string;readonly sourcePath:string|null;readonly savedAt:string}>;
  clearRecovery():Promise<{readonly ok:true}>;
 };
 readonly media:{
  pickFiles():Promise<{readonly canceled:boolean;readonly files:ReadonlyArray<PickedMediaFile>}>;
  relinkDialog(hintName:string):Promise<{readonly canceled:true}|(PickedMediaFile&{readonly canceled:false})>;
  checkPaths(paths:string[]):Promise<ReadonlyArray<PathCheckResult>>;
  statFile(filePath:string):Promise<Omit<PathCheckResult,'previewUrl'>>;
  registerPreviewPath(filePath:string):Promise<{readonly readable:boolean;readonly previewUrl:string|null}>;
 };
 readonly render:{getBackendStatus():Promise<FFmpegBackendInfo>};
 readonly updates:{
  getStatus():Promise<UpdateStatus>;check():Promise<UpdateStatus>;download():Promise<UpdateStatus>;
  install():Promise<{readonly ok:boolean;readonly message?:string}>;
  onStatus(listener:(status:UpdateStatus)=>void):()=>void;
 };
}
declare global { interface Window { readonly breathecut?:BreatheCutDesktopAPI; } }