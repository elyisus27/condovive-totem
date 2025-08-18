import { Injectable, OnModuleInit } from '@nestjs/common';
import { spawn } from 'child_process';
import { countReset } from 'console';
import { Subject } from 'rxjs';

@Injectable()
export class AppService implements OnModuleInit {
  private signal$ = new Subject<'correcto' | 'idle'>();
  private readonly device = 'emulator-5554';
  private readonly triggerLog = 'disconnect: Disconnected client for camera'; // Texto del log que dispara el evento
  private lastCameraEvent = 0; // Timestamp del último evento
  //private readonly cameraCooldown = 10000; // 10 segundos
  private firstart = true
  //private closedCameraCounter = 0
  // Guardar el último par leído
  private ultimoPar: [string, string] | null = null;


  onModuleInit() {
    this.initApp()
      .then(async () => {
        //await this.delay(10000)
        this.lastCameraEvent = Date.now();
        this.listenCameraLog();
        this.runAutomationLoop();
      })
      .catch((err) => console.error('[INIT] Error inicializando:', err));
  }

  /**
   * Cierra la app, limpia logcat y la abre de nuevo
   */
  private async initApp() {
    console.log('[INIT] Cerrando app...');
    await this.runAdb(['shell', 'am', 'force-stop', 'com.condovive.guard']); // Cambia package
    await this.delay(1000);

    console.log('[INIT] Limpiando logcat...');
    await this.runAdb(['logcat', '-c']); // Limpia historial de logs
    await this.delay(1000);

    // console.log('[INIT] Abriendo app...');
    // await this.runAdb(['shell', 'monkey', '-p', 'com.condovive.guard', '-c', 'android.intent.category.LAUNCHER', '1']);
    // await this.delay(5000); // Dejar que cargue la UI
  }

  /**
   * Escucha logcat filtrado por CameraService y detecta el cierre de cámara
   */
  private listenCameraLog() {
    console.log('[LOG] Escuchando eventos de CameraService...');
    const logProcess = spawn('adb', ['-s', this.device, 'logcat', '-s', 'CameraService']);

    logProcess.stdout.on('data', async (chunk) => {
      const line = chunk.toString();
      if (line.includes(this.triggerLog)) {
        const now = Date.now();

        if (now - this.lastCameraEvent < 7000) {
          console.log('[LOG] 📷 Evento ignorado por startup');
          return;
        }
        //this.lastCameraEvent = now;

        console.log('[LOG] 📷 Evento de cierre de cámara detectado');

        const xml = await this.dumpUI();

        const matches = [...xml.matchAll(/<node[^>]*class="android\.widget\.TextView"[^>]*text="([^"]*)"/g)];
        const textos = matches.map(m => m[1]);

        if (textos.length >= 2) {
          const parActual: [string, string] = [textos[0], textos[1]];

          if (this.ultimoPar && this.ultimoPar[0] === parActual[0] && this.ultimoPar[1] === parActual[1]) {
            console.log('[LOG] 📷 Dump repetido, ignorando...');
            return;
          }

          this.ultimoPar = parActual;
        }

        if (xml.includes('This Invite Has Expired')) {
          console.log('[LOG] ⚠️ QR expirado');
          this.delay(1000)
          this.signal$.next('idle'); // No hacer nada
        } else {
          console.log('[LOG] ✅ QR válido');
          this.delay(1000)
          this.signal$.next('correcto'); // Continuar con el flujo
        }

      }
    });

    logProcess.stderr.on('data', (err) => {
      console.error('[LOG] Error en logcat:', err.toString());
    });

    logProcess.on('close', (code) => {
      console.log(`[LOG] Proceso logcat finalizado con código ${code}`);
    });
  }

  /**
   * Obtiene el XML de la interfaz actual
   */
  private dumpUI(): Promise<string> {
    return new Promise((resolve, reject) => {
      const proc = spawn('adb', ['-s', this.device, 'exec-out', 'uiautomator', 'dump', '/dev/tty']);
      let output = '';

      proc.stdout.on('data', (data) => {
        output += data.toString();
      });

      proc.stderr.on('data', (err) => {
        console.error('[DUMP] Error obteniendo UI:', err.toString());
      });

      proc.on('close', () => {
        resolve(output);
      });

      proc.on('error', reject);
    });
  }

  /**
   * Bucle principal de automatización
   */
  private async runAutomationLoop() {
    while (true) {
      if (this.firstart) {
        console.log('[INIT] Abriendo app...');
        await this.runAdb(['shell', 'monkey', '-p', 'com.condovive.guard', '-c', 'android.intent.category.LAUNCHER', '1']);
        await this.delay(5000);
        console.log('[LOOP] Estado inicial: ir a menú y escanear QR');
        await this.tap(20, 80);   // Menú
        await this.delay(2000);
        await this.tap(20, 450);  // Visitas
        await this.delay(2000);
        await this.tap(100, 200); // Escáner QR
        await this.delay(2000);
        this.firstart = false
      }

      console.log('[LOOP] Estado idle, esperando evento...');
      const estado = await this.waitForSignal();

      if (estado === 'correcto') {
        console.log('[LOOP] Secuencia Aceptar Visita');
        await this.swipe(300, 650, 300, 0, 100); // Scroll
        await this.delay(1000);
        await this.tap(340, 680); // Aceptar visita
        await this.delay(3000);
        await this.tap(320, 470); // Otro OK
        await this.delay(1000);
        //await this.tap(120, 250); // Volver a escanear QR
      } else {
        console.log('[LOOP] Secuencia Denegar Visita.');
        await this.tap(250, 400); // Aceptar visita
        await this.delay(1000);
        await this.swipe(300, 650, 300, 0, 100); // Scroll
        await this.delay(1000);
        await this.tap(50, 650); // Denegar Entrada
        await this.delay(1000);
        await this.tap(410, 450); // rechazar
        await this.delay(3000);
        await this.tap(320, 470); // ok al rechazo
        await this.delay(1000);

      }

      //await this.runAdb(['shell', 'am', 'force-stop', 'com.condovive.guard']);
      // await this.delay(4000);
      // await this.runAdb(['shell', 'monkey', '-p', 'com.condovive.guard', '-c', 'android.intent.category.LAUNCHER', '1']);
      // await this.delay(4000);
      //this.closedCameraCounter = 0
      // if (Date.now() - this.lastCameraEvent > 60000) {
      //   console.log("Resetear camara")
      //   await this.tap(100, 200); 
      //   await this.delay(10000);
      //   await this.tap(100, 200); 

      // }

      await this.tap(100, 200); // Escáner QR

    }
  }

  /**
   * Espera a que llegue una señal del log
   */
  private waitForSignal(): Promise<'correcto' | 'idle'> {
    return new Promise((resolve) => {
      const sub = this.signal$.subscribe((sig) => {
        sub.unsubscribe();
        resolve(sig);
      });
    });
  }

  /**
   * Ejecuta un tap en coordenadas de la pantalla
   */
  private async tap(x: number, y: number) {
    return this.runAdb(['shell', 'input', 'tap', x.toString(), y.toString()]);
  }

  /**
   * Ejecuta un swipe en la pantalla
   */
  private async swipe(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    duration: number
  ) {
    return this.runAdb([
      'shell',
      'input',
      'swipe',
      x1.toString(),
      y1.toString(),
      x2.toString(),
      y2.toString(),
      duration.toString(),
    ]);
  }

  /**
   * Ejecuta comando adb
   */
  private runAdb(args: string[]) {
    return new Promise<void>((resolve, reject) => {
      const proc = spawn('adb', ['-s', this.device, ...args]);
      proc.on('close', () => resolve());
      proc.on('error', reject);
    });
  }

  /**
   * Espera en milisegundos
   */
  private async delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
