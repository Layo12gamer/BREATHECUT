import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, ipcMain, net, protocol } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdateStatus } from '../../src/types/ipc';
import { IPC_CHANNELS } from '../ipc/channels';
import { isAuthorizedMediaPath, registerMediaHandlers } from '../ipc/mediaHandlers';
import { registerProjectHandlers } from '../ipc/projectHandlers';
import { probeFFmpegBackend } from '../native/ffmpegBackend';
import { installApplicationMenu } from './menu';
import { createMainWindow } from './window';

protocol.registerSchemesAsPrivileged([{scheme:'breathecut-media',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,bypassCSP:false}}]);
let mainWindow:BrowserWindow|null=null;
let updateTimer:NodeJS.Timeout|null=null;
let updateStatus:UpdateStatus={state:'idle'};

function getMainWindow():BrowserWindow|null{return mainWindow&&!mainWindow.isDestroyed()?mainWindow:null;}
function publishUpdateStatus(status:UpdateStatus):void{updateStatus=status;getMainWindow()?.webContents.send(IPC_CHANNELS.UPDATES_STATUS,status);}

function configureAutoUpdater():void{
 autoUpdater.autoDownload=true;
 autoUpdater.autoInstallOnAppQuit=true;
 autoUpdater.allowDowngrade=false;
 autoUpdater.allowPrerelease=false;
 autoUpdater.disableDifferentialDownload=false;
 autoUpdater.on('checking-for-update',()=>publishUpdateStatus({state:'checking',checkedAt:Date.now()}));
 autoUpdater.on('update-available',info=>publishUpdateStatus({state:'available',version:info.version,checkedAt:Date.now(),message:'Nueva versión disponible. La descarga comenzará automáticamente.'}));
 autoUpdater.on('update-not-available',info=>publishUpdateStatus({state:'current',version:info.version,checkedAt:Date.now(),message:'BreatheCut está actualizado.'}));
 autoUpdater.on('download-progress',p=>publishUpdateStatus({state:'downloading',percent:Math.round(p.percent),transferred:p.transferred,total:p.total,bytesPerSecond:p.bytesPerSecond}));
 autoUpdater.on('update-downloaded',info=>publishUpdateStatus({state:'downloaded',version:info.version,message:'La actualización está lista. Puedes instalarla y reiniciar BreatheCut.'}));
 autoUpdater.on('error',error=>publishUpdateStatus({state:'error',message:error.message||'No se pudo comprobar o descargar la actualización.'}));
 if(app.isPackaged&&process.platform==='win32'){
  const check=()=>{void autoUpdater.checkForUpdates().catch((error:Error)=>publishUpdateStatus({state:'error',message:error.message}));};
  setTimeout(check,8000);
  updateTimer=setInterval(check,6*60*60*1000);
 }else publishUpdateStatus({state:'development',message:'El actualizador se activa en la versión instalada de Windows.'});
}

function registerCoreHandlers():void{
 ipcMain.handle(IPC_CHANNELS.APP_GET_INFO,()=>({name:'BreatheCut',version:app.getVersion(),platform:process.platform,arch:process.arch,electronVersion:process.versions.electron,chromeVersion:process.versions.chrome}));
 ipcMain.handle(IPC_CHANNELS.RENDER_GET_BACKEND_STATUS,()=>probeFFmpegBackend());
 ipcMain.handle(IPC_CHANNELS.UPDATES_GET_STATUS,()=>updateStatus);
 ipcMain.handle(IPC_CHANNELS.UPDATES_CHECK,async()=>{
  if(!app.isPackaged||process.platform!=='win32')return {state:'development',message:'Instala BreatheCut desde el instalador oficial para buscar actualizaciones.'};
  try{publishUpdateStatus({state:'checking',checkedAt:Date.now()});const result=await autoUpdater.checkForUpdates();return updateStatus.state==='checking'?{state:result?.isUpdateAvailable?'available':'checking',version:result?.updateInfo?.version}:updateStatus;}
  catch(error){const status:UpdateStatus={state:'error',message:error instanceof Error?error.message:'Error al buscar actualizaciones.'};publishUpdateStatus(status);return status;}
 });
 ipcMain.handle(IPC_CHANNELS.UPDATES_DOWNLOAD,async()=>{
  if(!app.isPackaged||process.platform!=='win32')return {state:'development',message:'Disponible en la aplicación instalada.'};
  try{publishUpdateStatus({state:'downloading',percent:0});await autoUpdater.downloadUpdate();return updateStatus;}
  catch(error){const status:UpdateStatus={state:'error',message:error instanceof Error?error.message:'No se pudo descargar la actualización.'};publishUpdateStatus(status);return status;}
 });
 ipcMain.handle(IPC_CHANNELS.UPDATES_INSTALL,()=>{
  if(!app.isPackaged||updateStatus.state!=='downloaded')return {ok:false,message:'No hay una actualización descargada para instalar.'};
  publishUpdateStatus({state:'installing',version:updateStatus.version,message:'Reiniciando para instalar la actualización…'});
  setTimeout(()=>autoUpdater.quitAndInstall(false,true),250);
  return {ok:true};
 });
}

function registerMediaProtocol():void{
 protocol.handle('breathecut-media',request=>{
  const parsed=new URL(request.url);
  const encoded=parsed.pathname.startsWith('/')?parsed.pathname.slice(1):parsed.pathname;
  const targetPath=path.resolve(decodeURIComponent(encoded));
  if(!isAuthorizedMediaPath(targetPath))return new Response('Forbidden: media path not authorized in session.',{status:403});
  return net.fetch(pathToFileURL(targetPath).toString(),{headers:request.headers});
 });
}

app.whenReady().then(()=>{
 if(process.platform==='win32')app.setAppUserModelId('com.layco.breathecut');
 registerMediaProtocol();registerCoreHandlers();registerProjectHandlers(getMainWindow);registerMediaHandlers(getMainWindow);
 installApplicationMenu(getMainWindow);mainWindow=createMainWindow();configureAutoUpdater();
 app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)mainWindow=createMainWindow();});
});
app.on('before-quit',()=>{if(updateTimer)clearInterval(updateTimer);});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
