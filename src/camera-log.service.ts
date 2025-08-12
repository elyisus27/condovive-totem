// import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
// import { spawn, ChildProcessWithoutNullStreams } from 'child_process';

// @Injectable()
// export class CameraLogService implements OnModuleInit, OnModuleDestroy {
//   private logProcess: ChildProcessWithoutNullStreams | null = null;
//   private readonly deviceId = 'emulator-5554'; // Cambia por tu ID de dispositivo
//   private readonly searchPattern = 'finishCameraStreamingOps';

//   onModuleInit() {
//     this.startListening();
//   }

//   onModuleDestroy() {
//     this.stopListening();
//   }

//   private startListening() {
//     console.log('[CameraLogService] Iniciando escucha de logcat...');

//     // Comando que equivale a: adb -s <device> logcat -s CameraService | Select-String -Pattern "finishCameraStreamingOps"
//     const adbArgs = [
//       '-s',
//       this.deviceId,
//       'logcat',
//       '-s',
//       'CameraService',
//     ];

//     this.logProcess = spawn('adb', adbArgs, { shell: true });

//     this.logProcess.stdout.on('data', (data: Buffer) => {
//       const line = data.toString();
//       if (line.includes(this.searchPattern)) {
//         console.log('[CameraLogService] 📷 Evento encontrado:', line.trim());
//         // Aquí podrías emitir un evento, llamar otro servicio, etc.
//       }
//     });

//     this.logProcess.stderr.on('data', (err: Buffer) => {
//       console.error('[CameraLogService] Error:', err.toString());
//     });

//     this.logProcess.on('close', (code) => {
//       console.log(`[CameraLogService] Proceso logcat cerrado con código ${code}`);
//     });
//   }

//   private stopListening() {
//     if (this.logProcess) {
//       this.logProcess.kill();
//       console.log('[CameraLogService] Escucha detenida.');
//     }
//   }
// }
