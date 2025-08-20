import { Injectable } from '@nestjs/common';
import { CondoviveService } from './condovive.service';
import { ResponseGeneric } from './globals/response.class';


@Injectable()
export class AppService {
  constructor(private condoviveService: CondoviveService) {}

  getHello() {
    return 'Hello Condovive-totem';
  }

  async runCondovive(): Promise<ResponseGeneric> {
    await this.condoviveService.run();
    const resp = new ResponseGeneric();
    resp.success = true;
    resp.message = 'Condovive iniciado';
    return resp;
  }

  async stopCondovive(): Promise<ResponseGeneric> {
    await this.condoviveService.stop();
    const resp = new ResponseGeneric();
    resp.success = true;
    resp.message = 'Condovive detenido';
    return resp;
  }

  async idleCondovive(): Promise<ResponseGeneric> {
    await this.condoviveService.idle();
    const resp = new ResponseGeneric();
    resp.success = true;
    resp.message = 'Condovive en idle';
    return resp;
  }

  async manualDumpUi(): Promise<ResponseGeneric> {
    let data = await this.condoviveService.manualDumpUi();
    const resp = new ResponseGeneric();
    resp.success = true;
    resp.data = data;
    //resp.message = 'Condovive en idle';


    return resp;
  }
}
