import { Injectable, OnModuleInit } from '@nestjs/common';
import { spawn } from 'child_process';
import { EventEmitter } from 'events';

type CameraState = 'expired' | 'valid' | 'unknown';

@Injectable()
export class CondoviveService {

  private readonly device = 'R9PTA0D99SN';
  private readonly triggerLog = 'disconnect: Disconnected client for camera 1';
  private firstStart = true;
  public running = false;

  private cameraEvent = new EventEmitter();
  private logProcess: any; // Mantenemos una referencia al proceso logcat



  /** Ejecuta la automatización */
  public async run() {

    await this.initApp();

  }

  /** Detiene la automatización */
  public async stop() {
    await this.runAdb(['shell', 'am', 'force-stop', 'com.condovive.guard']);
    console.log('[STOP] 🔴 Condovive detenido');
  }

  /** Estado idle (ejemplo: reiniciar app a pantalla QR) */
  public async idle() {
    console.log('[IDLE] Navegando a QR...');
    await this.goToCamera();
  }

  /** Inicializa: cierra app y limpia logs */
  public async initApp() {
    //console.log('[INIT] Cerrando app...');
    await this.runAdb(['shell', 'am', 'force-stop', 'com.condovive.guard']);
    await this.delay(1000);

    //console.log('[INIT] Limpiando logcat...');
    await this.runAdb(['logcat', '-c']);
    await this.delay(1000);
    await this.runAdb(['shell', 'monkey', '-p', 'com.condovive.guard', '-c', 'android.intent.category.LAUNCHER', '1']);
    await this.delay(10000)
    console.log('[INIT] 🟢 Condovive iniciado');

  }


  public async runAutomationLoop() {
    // Inicia el listener de ADB una sola vez al principio del bucle
    await this.setupLogcatListener();

    while (this.running) {
      if (this.firstStart) {
       
        await this.goToCamera();
        this.firstStart = false;
      }

      console.log('[LOOP] Estado idle, esperando evento de cámara...');

      // La promesa espera hasta que se emita el evento 'cameraClosed'
      const estado = await new Promise<string>((resolve) => {
        // Si el listener fue desactivado, lo reactivamos aquí antes de esperar el evento
        if (this.logProcess && !this.logProcess.stdout.listeners('data').includes(this.logcatDataHandler)) {
          this.logProcess.stdout.on('data', this.logcatDataHandler);
        }

        this.cameraEvent.once('cameraClosed', (state) => {
          resolve(state);
        });
      });

      if (!this.running) break;

      // Aquí ya tienes el estado ('valid', 'expired', 'unknown')
      if (estado === 'valid') {
        console.log('[LOOP] ✅ Secuencia Aceptar Visita');
        await this.aceptarVisita();
        await this.delay(2000);
        await this.tap(200, 350); // Escáner QR shortpath
        await this.delay(2000);
        await this.tap(360, 290); // Frontal cam
      } else if (estado === 'expired') {
        console.log('[LOOP] ⚠️ Secuencia Denegar (QR caducado)');
        await this.denegarVisita();
        await this.delay(2000);
        await this.tap(200, 350); // Escáner QR shortpath
        await this.delay(2000);
        await this.tap(360, 290); // Frontal cam
      } else {
        console.log('[LOOP] 🤷 Screen desconocida');
        //Aqui puede que solamente le hizo falta tiempo a la pantalla de mostrar el qr escaneado, pues consulta en web, y trae resultados.
        //puedo intentar meter un contador de reintentos, pero pues aplica tanto para vista aceptar como vista denegar. y aunque para todas las vistas solamente les doy los delay.


        //await this.startupAndroid();
      }

      // Regresar al lector QR
      await this.tap(100, 200);
    }
  }

  private setupLogcatListener(): void {
    if (this.logProcess) {
      console.log('[LOGCAT] Listener ya activo.');
      return;
    }

    this.logProcess = spawn('adb', ['-s', this.device, 'logcat', '-s', 'CameraService']);
    console.log('[LOGCAT] Iniciando escucha de eventos de cámara...');

    // Asignamos el manejador de eventos que definimos en el paso 1
    this.logProcess.stdout.on('data', this.logcatDataHandler);

    // Tu manejo de errores (stderr)
    this.logProcess.stderr.on('data', (err) => {
      console.error('[LOGCAT] Error en logcat:', err.toString());
    });

    // Manejar el cierre del proceso
    this.logProcess.on('close', (code) => {
      console.log(`[LOGCAT] Proceso de logcat finalizado con código ${code}`);
      this.logProcess = null;
    });
  }
  

  private async goToCamera() {

    await this.tap(60, 110);   // Menú
    await this.delay(3000);
    await this.tap(110, 940);  // Visitas
    await this.delay(3000);
    await this.tap(200, 350); // Escáner QR
    await this.delay(3000);
    await this.tap(360, 290); // Frontal cam  
  }

  /** Acciones */
  private async aceptarVisita() {
    await this.swipe(300, 650, 300, 0, 100);
    await this.delay(1000);
    await this.tap(530, 1430);
    await this.delay(3000);
    await this.tap(375, 1015);
  }

  private async denegarVisita() {
    await this.tap(360, 825);
    await this.delay(1000);
    await this.swipe(300, 650, 300, 0, 100);
    await this.delay(1000);
    await this.tap(190, 1430);
    await this.delay(1000);
    await this.tap(520, 1025);
    await this.delay(3000);
    await this.tap(350, 1020);
  }

  async manualDumpUi() {
    const xml = await this.dumpUI();
    return xml
  }

  /** Utilidades */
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

  private tap(x: number, y: number) {
    return this.runAdb(['shell', 'input', 'tap', x.toString(), y.toString()]);
  }

  private swipe(x1: number, y1: number, x2: number, y2: number, duration: number) {
    return this.runAdb([
      'shell', 'input', 'swipe',
      x1.toString(), y1.toString(),
      x2.toString(), y2.toString(),
      duration.toString(),
    ]);
  }

  private runAdb(args: string[]) {
    return new Promise<void>((resolve, reject) => {
      const proc = spawn('adb', ['-s', this.device, ...args]);
      proc.on('close', () => resolve());
      proc.on('error', reject);
    });
  }

  public delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }


  // En tu clase, junto a otras propiedades y métodos
  // En tu clase, junto a otras propiedades y métodos
  private logcatDataHandler = async (chunk: Buffer) => {
    const line = chunk.toString();
    if (line.includes(this.triggerLog)) {
      console.log('[EVENT] 📷 Evento de cierre de cámara detectado. Evaluando...');

      // Desactivamos el listener para evitar duplicados mientras procesamos
      this.logProcess.stdout.off('data', this.logcatDataHandler);

      let xml = '';
      let found = false;
      let attempts = 0;
      const maxAttempts = 5; // Puedes ajustar este número

      // Bucle de reintento
      while (!found && attempts < maxAttempts) {
        console.log(`[EVAL] Intento ${attempts + 1} de ${maxAttempts} para detectar la UI...`);
        xml = await this.dumpUI();

        if (xml.includes('Esta invitación ha expirado') || xml.includes('Anfitrión')) {
          found = true;
        } else {
          attempts++;
          await this.delay(1500); // Pausa breve entre reintentos
        }
      }

      // Emitimos el evento en base al último dump
      if (xml.includes('Esta invitación ha expirado')) {
        console.log("[EVAL] Resultado: cupón expirado");
        this.cameraEvent.emit('cameraClosed', 'expired');
      } else if (xml.includes('Anfitrión')) {
        console.log("[EVAL] Resultado: cupón vigente");
        this.cameraEvent.emit('cameraClosed', 'valid');
      } else {
        console.log("[EVAL] Resultado: desconocido después de todos los reintentos.");
        this.cameraEvent.emit('cameraClosed', 'unknown');
      }
    }
  };
}
